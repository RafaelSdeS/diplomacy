-- Passo 69: a crise no padrão da sala. Lançar a crise cria a resposta em cada comitê; os redatores
-- propõem, quem preside decide; a mesa leva à fase de ação com 5 assinaturas de membros; aprovada,
-- a sessão volta ao debate sem mexer no tópico; rejeitada, reabre; encerrada a crise, só leitura.
-- Notas: a diretiva conjunta e o "pede ajuste" que reabre a nota.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

-- Cenário: em C1, d1 a d6 são membros e d7 é observadora (a1 a a7); a8 é a mesa de C1; a9 é a mesa
-- de C1 e de C2 (passo 70: a mesa conduz a crise). C2 tem d9.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial, topicos, crise_ligada) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'C1', 'O Comitê 1', array['Sahel', 'Ciber'], true),
	('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000e1', 'C2', 'C2', 'O Comitê 2', array['Água'], true);
insert into public.delegacao (id, comite_id, nome, nome_oficial, situacao)
select ('00000000-0000-0000-0000-0000000000d' || n)::uuid, '00000000-0000-0000-0000-0000000000c1', 'D' || n, 'Delegação ' || n,
	(case when n = 7 then 'observadora' else 'membro' end)::public.situacao_delegacao
from generate_series(1, 7) as n;
insert into public.delegacao (id, comite_id, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000d9', '00000000-0000-0000-0000-0000000000c2', 'D9', 'Delegação 9');
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'a' || n || '@exemplo.test', json_build_object('nome', 'A' || n)
from generate_series(1, 9) as n;
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, '00000000-0000-0000-0000-0000000000e1', 'delegado',
	'00000000-0000-0000-0000-0000000000c1', ('00000000-0000-0000-0000-0000000000d' || n)::uuid
from generate_series(1, 7) as n;
insert into public.participacao (pessoa_id, evento_id, papel, comite_id) values
	('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1'),
	('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1'),
	('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c2');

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
create function pg_temp.d(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000d' || n)::uuid $$;
-- A resposta à crise de C1 para o incidente guardado com este nome.
create function pg_temp.resposta(p_crise text) returns uuid language sql as $$
	select id from public.documento
	where incidente_id = pg_temp.id(p_crise) and comite_id = '00000000-0000-0000-0000-0000000000c1' and tipo = 'resolucao_crise' and bloco_id is null
$$;
create function pg_temp.textos(p_documento uuid) returns setof text language sql as $$
	select texto from public.clausula where documento_id = p_documento and pai_id is null order by ordem
$$;

-- A sessão de C1 em debate do tópico 1, com d2 na palavra e a mesa presidindo.
select pg_temp.entrar(8);
select public.abrir_sessao('00000000-0000-0000-0000-0000000000c1');
reset role;
insert into public.presenca (sessao_id, comite_id, delegacao_id)
select public.sessao_atual('00000000-0000-0000-0000-0000000000c1'), '00000000-0000-0000-0000-0000000000c1', pg_temp.d(n)
from generate_series(1, 7) as n;
update public.estado_sessao set fase = 'debate', mesa_assumiu = true, topico_atual = 1, ordem_topicos = array[1, 2],
	orador_delegacao_id = pg_temp.d(2)
where comite_id = '00000000-0000-0000-0000-0000000000c1';

-- Lançar a crise cria a resposta
select pg_temp.entrar(9);
insert into ids values ('crise', public.lancar_incidente(
	array['00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2']::uuid[], 'Sequestro', 'O embaixador de D1 foi sequestrado.', 20));
reset role;
select results_eq(
	$$select comite_id, titulo, status from public.documento where incidente_id = pg_temp.id('crise') and tipo = 'resolucao_crise' and bloco_id is null order by comite_id$$,
	$$values ('00000000-0000-0000-0000-0000000000c1'::uuid, 'Sequestro'::text, 'rascunho'::text), ('00000000-0000-0000-0000-0000000000c2', 'Sequestro', 'rascunho')$$,
	'lançar a crise cria uma resposta em branco em cada comitê dela');
select pg_temp.entrar(6);
select isnt_empty($$select 1 from public.documento where id = pg_temp.resposta('crise')$$, 'toda a sala vê a resposta');

-- O bloco não cria mais documento
select hasnt_function('public', 'criar_documento', 'o bloco não cria mais documento');

-- Quem propõe: d1 é redatora do bloco, d2 é membro; d3 não tem bloco.
select pg_temp.entrar(1);
insert into ids values ('bloco', public.criar_bloco('00000000-0000-0000-0000-0000000000c1', 'Bloco'));
select pg_temp.entrar(2); select public.entrar_bloco(pg_temp.id('bloco'));
select throws_ok($$select public.propor_no_documento(pg_temp.resposta('crise'), 'incluir', null, 'Exige B', 'operativa')$$,
	'42501', null, 'o membro do bloco não propõe (quem propõe é o redator)');
select pg_temp.entrar(1);
insert into ids values ('p1', public.propor_no_documento(pg_temp.resposta('crise'), 'incluir', null, 'Exige a libertação', 'operativa'));
select results_eq($$select bloco_id from public.proposta_alteracao where id = pg_temp.id('p1')$$, array[pg_temp.id('bloco')],
	'a redatora propõe na resposta, em nome do bloco');
select pg_temp.entrar(3);
insert into ids values ('p2', public.propor_no_documento(pg_temp.resposta('crise'), 'incluir', null, 'Condena o sequestro', 'preambular'));
select ok(pg_temp.id('p2') is not null, 'a delegação sem bloco propõe');
select pg_temp.entrar(4);
select lives_ok($$select public.marcar_posicao_proposta(pg_temp.id('p1'), 'contra')$$, 'toda delegação marca posição');

-- Quem preside decide (a mesa, que assumiu)
select pg_temp.entrar(1);
select throws_ok($$select public.decidir_proposta(pg_temp.id('p1'), true)$$, '42501', null, 'quem não preside não decide');
select pg_temp.entrar(8);
select public.decidir_proposta(pg_temp.id('p1'), true);
select public.decidir_proposta(pg_temp.id('p2'), true);
select results_eq($$select pg_temp.textos(pg_temp.resposta('crise'))$$,
	$$values ('Condena o sequestro'::text), ('Exige a libertação')$$, 'aceitas, as cláusulas entram no texto (preâmbulo primeiro)');

-- Assinaturas e fase de ação: só as membros contam para as 5
select pg_temp.entrar(1); select public.assinar(pg_temp.resposta('crise'), true);
select pg_temp.entrar(2); select public.assinar(pg_temp.resposta('crise'), true);
select pg_temp.entrar(3); select public.assinar(pg_temp.resposta('crise'), true);
select pg_temp.entrar(4); select public.assinar(pg_temp.resposta('crise'), true);
select pg_temp.entrar(7);
select lives_ok($$select public.assinar(pg_temp.resposta('crise'), true)$$, 'a observadora assina a resposta');
select pg_temp.entrar(8);
select throws_ok($$select public.aprovar_documento(pg_temp.resposta('crise'), true)$$, 'P0001',
	'A resposta à crise precisa de pelo menos 5 signatários.', 'quatro membros e a observadora não bastam');
select pg_temp.entrar(5); select public.assinar(pg_temp.resposta('crise'), true);
select pg_temp.entrar(1);
select throws_ok($$select public.aprovar_documento(pg_temp.resposta('crise'), true)$$, '42501', null, 'só a mesa leva à fase de ação');
select pg_temp.entrar(8);
select lives_ok($$select public.aprovar_documento(pg_temp.resposta('crise'), true)$$, 'com 5 membros, a mesa leva à fase de ação');
reset role;
select results_eq(
	$$select d.status, d.numero, e.fase::text from public.documento d, public.estado_sessao e
	where d.id = pg_temp.resposta('crise') and e.comite_id = d.comite_id$$,
	$$values ('aprovado_mesa'::text, 1, 'acao'::text)$$, 'a fase de ação começa, e a resposta ganha número');
select pg_temp.entrar(1);
select throws_ok($$select public.propor_no_documento(pg_temp.resposta('crise'), 'incluir', null, 'Tarde', 'operativa')$$,
	'22023', 'A resposta à crise está na fase de ação: as propostas estão fechadas.', 'na fase de ação, as propostas fecham');
select pg_temp.entrar(6);
select throws_ok($$select public.assinar(pg_temp.resposta('crise'), true)$$, 'P0001', null, 'na fase de ação, as assinaturas não mudam');

-- Aprovada por consenso, mesmo com uma resolução antiga no mesmo tópico: a sessão volta ao debate
-- sem mexer no tópico, no orador nem na ordem.
reset role;
update public.documento set topico = 1 where id = pg_temp.resposta('crise');
insert into public.documento (comite_id, tipo, titulo, topico, status)
values ('00000000-0000-0000-0000-0000000000c1', 'projeto', 'Sahel', 1, 'aprovado');
select pg_temp.entrar(8);
select lives_ok($$select public.aprovar_por_consenso(pg_temp.resposta('crise'))$$, 'um tópico já resolvido não barra a resolução de crise');
reset role;
select results_eq(
	$$select d.status, e.fase::text, e.topico_atual, e.orador_delegacao_id from public.documento d, public.estado_sessao e
	where d.id = pg_temp.resposta('crise') and e.comite_id = d.comite_id$$,
	$$values ('aprovado'::text, 'debate'::text, 1, '00000000-0000-0000-0000-0000000000d2'::uuid)$$,
	'aprovada, a sessão volta ao debate do mesmo tópico, com o mesmo orador');

-- Rejeitada na votação, a resposta reabre; encerrada a crise, fica só para leitura.
select pg_temp.entrar(9);
insert into ids values ('crise2', public.lancar_incidente(array['00000000-0000-0000-0000-0000000000c1']::uuid[], 'Bloqueio', 'O porto foi fechado.', 20));
reset role;
insert into public.clausula (documento_id, comite_id, tipo, ordem, texto)
values (pg_temp.resposta('crise2'), '00000000-0000-0000-0000-0000000000c1', 'operativa', 1, 'Reabre o porto');
insert into public.assinatura (documento_id, comite_id, delegacao_id)
select pg_temp.resposta('crise2'), '00000000-0000-0000-0000-0000000000c1', pg_temp.d(n) from generate_series(1, 5) as n;
select pg_temp.entrar(8);
select public.aprovar_documento(pg_temp.resposta('crise2'), true);
insert into ids values ('votacao', public.abrir_votacao_projeto(pg_temp.resposta('crise2')));
select public.encerrar_votacao(pg_temp.id('votacao')); -- sem votos: rejeitada
reset role;
select results_eq(
	$$select d.status, e.fase::text from public.documento d, public.estado_sessao e
	where d.id = pg_temp.resposta('crise2') and e.comite_id = d.comite_id$$,
	$$values ('rascunho'::text, 'debate'::text)$$, 'rejeitada na votação, a resposta reabre e a sala volta ao debate');
select pg_temp.entrar(1);
select lives_ok($$select public.propor_no_documento(pg_temp.resposta('crise2'), 'incluir', null, 'Abre o canal humanitário', 'operativa')$$,
	'reaberta, a resposta recebe propostas de novo');
select pg_temp.entrar(9);
select public.encerrar_incidente(pg_temp.id('crise2'), 'fracassou', '');
select pg_temp.entrar(1);
select throws_ok($$select public.propor_no_documento(pg_temp.resposta('crise2'), 'incluir', null, 'Tarde demais', 'operativa')$$,
	'22023', 'A crise já terminou: a resposta fica só para leitura.', 'encerrada a crise, a resposta não recebe propostas');
select pg_temp.entrar(8);
select throws_ok($$select public.aprovar_documento(pg_temp.resposta('crise2'), true)$$,
	'22023', 'A crise já terminou: a resposta fica só para leitura.', 'nem vai à fase de ação');

-- Diretiva conjunta: d1 convida d2
select pg_temp.entrar(1);
insert into ids values ('n1', gen_random_uuid());
select public.enviar_nota(pg_temp.id('n1'), '00000000-0000-0000-0000-0000000000c1', 'diretiva', 'Resgate', 'Uma operação conjunta.', array[pg_temp.d(2)]);
select throws_ok(
	$$select public.enviar_nota(gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'nota', 'Pergunta', 'Texto', array['00000000-0000-0000-0000-0000000000d2']::uuid[])$$,
	'22023', 'Só a diretiva pode ser conjunta.', 'só a diretiva é conjunta');
select throws_ok(
	$$select public.enviar_nota(gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'diretiva', 'X', 'Y', array['00000000-0000-0000-0000-0000000000d9']::uuid[])$$,
	'22023', 'As coautoras precisam ser outras delegações do comitê.', 'a coautora é do mesmo comitê');
select pg_temp.entrar(2);
select isnt_empty($$select 1 from public.nota_crise where id = pg_temp.id('n1')$$, 'a convidada lê a diretiva');
select pg_temp.entrar(3);
select is_empty($$select 1 from public.nota_crise where id = pg_temp.id('n1')$$, 'uma terceira delegação não lê');
select throws_ok($$select public.assinar_diretiva(pg_temp.id('n1'))$$, '42501', null, 'nem assina');
select pg_temp.entrar(2);
select public.assinar_diretiva(pg_temp.id('n1'));
select results_eq($$select assinou_em is not null from public.nota_coautora where nota_id = pg_temp.id('n1')$$, array[true], 'a convidada assina');
select public.enviar_nota(gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'nota', 'Uma', 'Texto');
select lives_ok($$select public.enviar_nota(gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'nota', 'Duas', 'Texto')$$,
	'a diretiva conjunta conta no limite só da autora');

-- "Pede ajuste" reabre a nota
select pg_temp.entrar(3);
insert into ids values ('n2', gen_random_uuid());
select public.enviar_nota(pg_temp.id('n2'), '00000000-0000-0000-0000-0000000000c1', 'nota', 'Pergunta', 'Sem detalhes.');
select pg_temp.entrar(9);
select public.responder_notas(array[pg_temp.id('n2'), pg_temp.id('n1')], 'pede_ajuste', 'Mais detalhes, por favor.');
select pg_temp.entrar(4);
select throws_ok($$select public.reenviar_nota(pg_temp.id('n2'), 'Pergunta', 'Outra')$$, '42501', null, 'só a autora reenvia');
select pg_temp.entrar(3);
select public.reenviar_nota(pg_temp.id('n2'), 'Pergunta detalhada', 'Com detalhes.');
select results_eq($$select status::text, titulo, resposta, public.posicao_na_fila(id) from public.nota_crise where id = pg_temp.id('n2')$$,
	$$values ('pendente'::text, 'Pergunta detalhada'::text, 'Mais detalhes, por favor.'::text, 3)$$,
	'corrigida, a nota volta ao fim da fila, com a resposta anterior');
select throws_ok($$select public.reenviar_nota(pg_temp.id('n2'), 'De novo', 'Texto')$$, '22023', null, 'só a nota com pedido de ajuste volta');
select pg_temp.entrar(1);
select public.reenviar_nota(pg_temp.id('n1'), 'Resgate', 'Uma operação conjunta, com detalhes.');
select results_eq($$select assinou_em is null from public.nota_coautora where nota_id = pg_temp.id('n1')$$, array[true],
	'o texto mudou: a coautora assina de novo');
select pg_temp.entrar(9);
select public.responder_notas(array[pg_temp.id('n2')], 'pede_ajuste', 'Ainda falta.');
select pg_temp.entrar(3);
select public.enviar_nota(gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'nota', 'Outra', 'Texto');
select public.enviar_nota(gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'nota', 'Mais uma', 'Texto');
select throws_ok($$select public.reenviar_nota(pg_temp.id('n2'), 'Pergunta', 'Texto')$$, 'P0001', null, 'o reenvio respeita o limite de notas esperando');

select * from finish();
rollback;
