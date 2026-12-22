-- Passo 77: o sorteio entre as interessadas, quem desiste, quem entra depois e o segundo sorteio.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- C1 com 5 membros (d1..d5) e uma observadora (d6); a1 é a mesa, a2 delegado de d1.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'Comitê 1', 'Comitê 1');
insert into public.delegacao (id, comite_id, nome, nome_oficial, situacao)
select ('00000000-0000-0000-0000-0000000000d' || n)::uuid, '00000000-0000-0000-0000-0000000000c1', 'D' || n, 'D' || n,
	case when n = 6 then 'observadora' else 'membro' end::public.situacao_delegacao
from generate_series(1, 6) as n;
insert into auth.users (id, email, raw_user_meta_data) values
	('00000000-0000-0000-0000-0000000000a1', 'mesa@exemplo.test', '{"nome": "Mesa"}'),
	('00000000-0000-0000-0000-0000000000a2', 'd1@exemplo.test', '{"nome": "D1"}');
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id) values
	('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1', null),
	('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000e1', 'delegado',
		'00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1');

create function pg_temp.entrar(n int) returns void language plpgsql as $$
begin
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
end $$;
create function pg_temp.c() returns uuid language sql as $$ select '00000000-0000-0000-0000-0000000000c1'::uuid $$;
create function pg_temp.d(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000d' || n)::uuid $$;
create function pg_temp.lista() returns uuid[] language sql as $$
	select coalesce(array_agg(delegacao_id order by ordem), '{}') from public.rodizio_presidencia where comite_id = pg_temp.c() and participa;
$$;
create temp table antes (lista uuid[]);
grant all on antes to authenticated;

select pg_temp.entrar(2);
select throws_ok($$select public.sortear_presidencia(pg_temp.c(), array[pg_temp.d(1)])$$, '42501', null, 'delegado não sorteia');
select throws_ok($$select public.participar_do_rodizio(pg_temp.c(), pg_temp.d(1), false)$$, '42501', null, 'delegado não mexe na lista');

select pg_temp.entrar(1);
select throws_ok($$select public.sortear_presidencia(pg_temp.c(), '{}')$$, '22023', null, 'sem nenhuma interessada, não há sorteio');
select throws_ok($$select public.sortear_presidencia(pg_temp.c(), array[pg_temp.d(6)])$$, '22023', null, 'observadora não preside');
select lives_ok($$select public.sortear_presidencia(pg_temp.c(), array[pg_temp.d(1), pg_temp.d(2), pg_temp.d(3)])$$, 'a mesa sorteia entre as interessadas');
select ok(pg_temp.lista() @> array[pg_temp.d(1), pg_temp.d(2), pg_temp.d(3)] and cardinality(pg_temp.lista()) = 3, 'só as três interessadas na lista');

-- Quem desiste sai, e as outras mantêm a ordem; quem entra depois vai para o fim.
insert into antes select pg_temp.lista();
select public.participar_do_rodizio(pg_temp.c(), (select lista[2] from antes), false);
select is(pg_temp.lista(), (select array[lista[1], lista[3]] from antes), 'quem desiste sai sem mudar a ordem');
select public.participar_do_rodizio(pg_temp.c(), pg_temp.d(4), true);
select is(pg_temp.lista(), (select array[lista[1], lista[3], pg_temp.d(4)] from antes), 'quem entra depois vai para o fim');
select public.participar_do_rodizio(pg_temp.c(), (select lista[2] from antes), true);
select is(pg_temp.lista(), (select array[lista[1], lista[3], pg_temp.d(4), lista[2]] from antes), 'quem muda de ideia volta no fim');
select public.participar_do_rodizio(pg_temp.c(), (select lista[3] from antes), true);
select is(pg_temp.lista(), (select array[lista[1], pg_temp.d(4), lista[2], lista[3]] from antes), 'a mesa põe no fim quem já está na lista');
select public.participar_do_rodizio(pg_temp.c(), (select lista[2] from antes), true);
select is((pg_temp.lista())[4], (select lista[2] from antes), 'e a última posição é de quem foi por último');
select public.participar_do_rodizio(pg_temp.c(), pg_temp.d(4), false);

-- A lista anda na ordem do sorteio até o fim (a função interna roda como o dono).
reset role;
select is(public.tomar_proxima_presidencia(pg_temp.c()), (select lista[1] from antes), 'preside a primeira');
select is(public.tomar_proxima_presidencia(pg_temp.c()), (select lista[3] from antes), 'depois, a seguinte');
select is(public.tomar_proxima_presidencia(pg_temp.c()), (select lista[2] from antes), 'e a que voltou, por último');
select is((select count(*)::int from public.rodizio_presidencia where participa and presidiu_em is null), 0, 'a lista chegou ao fim');
select is(public.tomar_proxima_presidencia(pg_temp.c()), (select lista[1] from antes), 'sem outro sorteio, recomeça por quem presidiu há mais tempo');
update public.rodizio_presidencia set vezes = 1 where vezes = 2;

-- O segundo sorteio: outras interessadas, sem zerar quem já presidiu.
select pg_temp.entrar(1);
select public.sortear_presidencia(pg_temp.c(), array[pg_temp.d(1), pg_temp.d(5)]);
select is((select vezes from public.rodizio_presidencia where delegacao_id = pg_temp.d(1)), 1, 'o segundo sorteio não zera as vezes');
select is((select vezes from public.rodizio_presidencia where delegacao_id = pg_temp.d(2)), 1, 'nem as de quem ficou de fora');
reset role;
select is(public.tomar_proxima_presidencia(pg_temp.c()), (pg_temp.lista())[1], 'vale a ordem do novo sorteio, mesmo se a primeira já presidiu');
update public.rodizio_presidencia set vezes = 5;
select isnt(public.tomar_proxima_presidencia(pg_temp.c()), null, 'não há limite de sessões por delegação');

insert into public.sessao (comite_id, numero) values (pg_temp.c(), 1);
select set_eq($$select distinct payload ->> 'tabela' from realtime.messages where topic = 'comite:' || pg_temp.c() and payload ->> 'tabela' in ('sessao', 'rodizio_presidencia')$$,
	array['sessao', 'rodizio_presidencia'], 'a troca de presidência e a lista avisam o comitê ao vivo');

select * from finish();
rollback;
