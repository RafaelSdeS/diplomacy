-- Passo 100: a secretaria entra na mesa de um comitê e a deixa sem perder a sessão.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- Cenário: E1 com C1/D1. a1 é da secretaria; a2 é a mesa do C1; a3 é delegado de D1.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'Comitê 1', 'O Comitê 1');
insert into public.delegacao (id, comite_id, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'D1', 'Delegação 1');
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'pessoa' || n || '@exemplo.test', '{"nome": "Pessoa"}'
from generate_series(1, 3) as n;
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id) values
	('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 'secretaria', null, null),
	('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1', null),
	('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1');
insert into auth.sessions (id, user_id)
select ('00000000-0000-0000-0000-0000000005e' || n)::uuid, ('00000000-0000-0000-0000-0000000000a' || n)::uuid from generate_series(1, 3) as n;

create function pg_temp.entrar(n int, p_aal text default 'aal2') returns void language plpgsql as $$
begin
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'role', 'authenticated', 'aal', p_aal)::text, true);
end $$;
create function pg_temp.sessoes(n int) returns int language sql security definer as $$
	select count(*)::int from auth.sessions where user_id = ('00000000-0000-0000-0000-0000000000a' || n)::uuid
$$;
-- A própria pessoa entra na mesa do C1, como o botão "Atuar como mesa".
create function pg_temp.atuar(n int) returns void language sql as $$
	insert into public.participacao (pessoa_id, evento_id, papel, comite_id)
	values (('00000000-0000-0000-0000-0000000000a' || n)::uuid, '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1')
$$;

select pg_temp.entrar(3);
select throws_ok('select pg_temp.atuar(3)', '42501', null, 'quem não é secretaria não entra na mesa');
select pg_temp.entrar(1, 'aal1');
select throws_ok('select pg_temp.atuar(1)', '42501', null, 'sem a segunda etapa do login, a secretaria não entra na mesa');

select pg_temp.entrar(1);
select throws_ok($$select public.abrir_sessao('00000000-0000-0000-0000-0000000000c1')$$, '42501', null, 'acompanhando, a secretaria não abre a sessão');
select lives_ok('select pg_temp.atuar(1)', 'a secretaria entra na mesa');
select lives_ok($$select public.abrir_sessao('00000000-0000-0000-0000-0000000000c1')$$, 'e abre a sessão, como a mesa');
select public.representar('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1');

delete from public.participacao where pessoa_id = '00000000-0000-0000-0000-0000000000a1' and papel = 'mesa';
reset role;
select is(pg_temp.sessoes(1), 1, 'ao deixar a mesa, ela continua com a sessão');
select is((select count(*)::int from public.representacao where pessoa_id = '00000000-0000-0000-0000-0000000000a1'), 0, 'e sai do lugar da delegação que representava');
select is(
	(select array_agg(acao || ' ' || detalhe order by acao) from public.registro where alvo = '00000000-0000-0000-0000-0000000000a1' and pessoa_id = '00000000-0000-0000-0000-0000000000a1'),
	array['papel_concedido mesa · C1', 'papel_removido mesa · C1'],
	'a entrada e a saída ficam no registro do evento'
);

-- A mesa removida por outra pessoa perde a sessão, como antes.
select pg_temp.entrar(1);
delete from public.participacao where pessoa_id = '00000000-0000-0000-0000-0000000000a2';
reset role;
select is(pg_temp.sessoes(2), 0, 'a mesa removida pela secretaria perde a sessão');

select * from finish();
rollback;
