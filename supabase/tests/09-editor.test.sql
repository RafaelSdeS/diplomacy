-- Passo 09: editor de resoluções. Desde o passo 69, nenhum documento é do bloco: o working paper,
-- o projeto e a resposta à crise são da sala (63-working-paper-da-sala e 69-crise-da-sala). Ficam
-- aqui o bloco (redator e membros) e os documentos antigos dos blocos, só para leitura.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- Cenário: C1 com 6 membros (d1..d6) e uma observadora (d7). a1..a7 são os
-- delegados de d1..d7; a8 é da mesa. O bloco tem d1 (redator) a d5.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial, topicos) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'C1', 'O Comitê 1', array['T1', 'T2']);
insert into public.delegacao (id, comite_id, nome, nome_oficial, situacao)
select ('00000000-0000-0000-0000-0000000000d' || n)::uuid, '00000000-0000-0000-0000-0000000000c1', 'D' || n, 'Delegação ' || n,
	(case when n = 7 then 'observadora' else 'membro' end)::public.situacao_delegacao
from generate_series(1, 7) as n;
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'a' || n || '@exemplo.test', json_build_object('nome', 'A' || n)
from generate_series(1, 8) as n;
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, '00000000-0000-0000-0000-0000000000e1', 'delegado',
	'00000000-0000-0000-0000-0000000000c1', ('00000000-0000-0000-0000-0000000000d' || n)::uuid
from generate_series(1, 7) as n;
insert into public.participacao (pessoa_id, evento_id, papel, comite_id) values
	('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1');

create function pg_temp.entrar(n int) returns void language plpgsql as $$
begin
	perform set_config('role', 'authenticated', true);
	perform set_config(
		'request.jwt.claims',
		json_build_object('sub', ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'role', 'authenticated', 'aal', 'aal2')::text,
		true
	);
end $$;
create temp table ids (nome text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(p_nome text) returns uuid language sql as $$ select id from ids where nome = p_nome $$;
create function pg_temp.clausula(p_texto text) returns uuid language sql as $$
	select id from public.clausula where texto = p_texto order by atualizado_em desc limit 1
$$;

-- Bloco, redator e membros

select pg_temp.entrar(1);
insert into ids values ('bloco', public.criar_bloco('00000000-0000-0000-0000-0000000000c1', 'Bloco do Sul'));
select ok(public.sou_redator(pg_temp.id('bloco')), 'quem cria o bloco é o redator');
select pg_temp.entrar(2); select public.entrar_bloco(pg_temp.id('bloco'));
select pg_temp.entrar(3); select public.entrar_bloco(pg_temp.id('bloco'));
select pg_temp.entrar(4); select public.entrar_bloco(pg_temp.id('bloco'));
select pg_temp.entrar(5); select public.entrar_bloco(pg_temp.id('bloco'));
select results_eq($$select count(*)::int from public.bloco_membro$$, array[5], 'cinco delegações no bloco');

-- Os documentos antigos dos blocos ficaram só para leitura (passos 63 e 69): o working paper e a
-- resolução de crise, ainda em rascunho.

reset role;
insert into public.documento (id, comite_id, bloco_id, tipo, titulo) values
	('00000000-0000-0000-0000-000000000d0a', '00000000-0000-0000-0000-0000000000c1', pg_temp.id('bloco'), 'working_paper', 'Antigo'),
	('00000000-0000-0000-0000-000000000d0b', '00000000-0000-0000-0000-0000000000c1', pg_temp.id('bloco'), 'resolucao_crise', 'Financiamento');
insert into public.clausula (documento_id, comite_id, tipo, ordem, texto) values
	('00000000-0000-0000-0000-000000000d0a', '00000000-0000-0000-0000-0000000000c1', 'operativa', 1, 'Antiga'),
	('00000000-0000-0000-0000-000000000d0b', '00000000-0000-0000-0000-0000000000c1', 'operativa', 1, 'Pede cooperação');

-- Quem não é do bloco não vê o rascunho

select pg_temp.entrar(6);
select is_empty($$select 1 from public.documento$$, 'quem não é do bloco não vê o rascunho');
select is_empty($$select 1 from public.clausula$$, 'nem as cláusulas dele');
select pg_temp.entrar(8);
select is_empty($$select 1 from public.documento$$, 'a mesa não vê rascunhos');

-- Nem o redator muda o texto, e nada vai à mesa

select pg_temp.entrar(1);
select throws_ok($$select public.adicionar_clausula('00000000-0000-0000-0000-000000000d0b', 'operativa', 'Mais')$$,
	'22023', 'Os documentos dos blocos ficaram só para leitura: o trabalho agora é nos documentos da sala.',
	'a resolução de crise antiga do bloco não muda');
select throws_ok($$select public.editar_clausula(pg_temp.clausula('Pede cooperação'), 'Exige', 1)$$,
	'22023', null, 'nem se edita no lugar');
select throws_ok($$select public.enviar_documento('00000000-0000-0000-0000-000000000d0b', 'consenso')$$,
	'22023', null, 'nem vai à mesa');
select throws_ok($$select public.adicionar_clausula('00000000-0000-0000-0000-000000000d0a', 'operativa', 'Mais')$$,
	'22023', null, 'o working paper antigo também não muda');
select pg_temp.entrar(2);
select throws_ok($$select public.propor_alteracao(pg_temp.clausula('Antiga'), 'Nova')$$, '22023', null, 'nem recebe propostas');

select * from finish();
rollback;
