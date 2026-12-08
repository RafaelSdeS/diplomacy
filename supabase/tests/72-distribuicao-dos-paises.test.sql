-- Passo 72: as vagas livres de cada país, para a distribuição e o "Novo convite".
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

-- Cenário: E1 com C1; Brasil em dupla (d1), Chile (d2), Peru (d3). a1 é a secretaria.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'C1', 'O Comitê 1');
insert into public.delegacao (id, comite_id, nome, nome_oficial, vagas) values
	('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'Brasil', 'Federative Republic of Brazil', 2),
	('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'Chile', 'Republic of Chile', 1),
	('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c1', 'Peru', 'Republic of Peru', 1);
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'pessoa' || n || '@exemplo.test', '{"nome": "Pessoa"}'
from generate_series(1, 3) as n;
insert into public.participacao (pessoa_id, evento_id, papel) values
	('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 'secretaria');

-- No Brasil: a2 entrou pelo convite (convite e participação, uma pessoa só) e há um convite sem
-- conta. No Chile: a3 participa sem convite e há mais um convite (passou do limite).
insert into public.convite (email, evento_id, papel, comite_id, delegacao_id) values
	('pessoa2@exemplo.test', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1'),
	('nova@exemplo.test', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1'),
	('outra@exemplo.test', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d2');
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id) values
	('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d2')
on conflict do nothing;

create function pg_temp.entrar(n int) returns void language plpgsql as $$
begin
	perform set_config('role', 'authenticated', true);
	perform set_config(
		'request.jwt.claims',
		json_build_object('sub', ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'role', 'authenticated', 'aal', 'aal2')::text,
		true
	);
end $$;

select is((select count(*) from public.participacao where delegacao_id = '00000000-0000-0000-0000-0000000000d1'), 1::bigint,
	'o convite de quem já tem conta virou participação');

select pg_temp.entrar(1);
select results_eq(
	$$select nome, vagas, livres from public.vagas_das_delegacoes('00000000-0000-0000-0000-0000000000e1')$$,
	$$values ('Brasil', 2::smallint, 0), ('Chile', 1::smallint, 0), ('Peru', 1::smallint, 1)$$,
	'conta cada pessoa uma vez, e o país que passou do limite fica com zero');

select pg_temp.entrar(3);
select is((select count(*) from public.vagas_das_delegacoes('00000000-0000-0000-0000-0000000000e1')), 0::bigint,
	'o delegado não lê as vagas');

reset role;
delete from public.convite where email = 'nova@exemplo.test';
select pg_temp.entrar(1);
select is((select livres from public.vagas_das_delegacoes('00000000-0000-0000-0000-0000000000e1') where nome = 'Brasil'), 1,
	'sem o convite pendente, a dupla tem uma vaga livre');

reset role;
select * from finish();
rollback;
