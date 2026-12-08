-- Passo 73: a sala de controle lê todos os comitês do evento, e só a secretaria a abre.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

-- Cenário: E1 com C1 (Brasil, Chile e Peru suspenso) e C2 vazio. a1 é a secretaria, a2 a mesa
-- do C1 e a3 o delegado do Brasil.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial, crise_ligada, topicos) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'Comitê 1', 'Comitê 1', true, '{Água,Fome}'),
	('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000e1', 'C2', 'Comitê 2', 'Comitê 2', false, '{}');
insert into public.delegacao (id, comite_id, nome, nome_oficial, situacao) values
	('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'Brasil', 'Brasil', 'membro'),
	('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'Chile', 'Chile', 'membro'),
	('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c1', 'Peru', 'Peru', 'suspensa');
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'pessoa' || n || '@exemplo.test', '{"nome": "Pessoa"}'
from generate_series(1, 3) as n;
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id) values
	('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 'secretaria', null, null),
	('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1', null),
	('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1');

create function pg_temp.entrar(n int) returns void language plpgsql as $$
begin
	perform set_config('role', 'authenticated', true);
	perform set_config(
		'request.jwt.claims',
		json_build_object('sub', ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'role', 'authenticated', 'aal', 'aal2')::text,
		true
	);
end $$;
create function pg_temp.comite(n int) returns jsonb language sql as $$
	select public.sala_de_controle('00000000-0000-0000-0000-0000000000e1') -> 'comites' -> n
$$;

-- O C1 em debate no tópico 1, com o Brasil na palavra e o Chile na presidência; só o Brasil na
-- chamada; uma votação aberta; uma crise de prazo esgotado; uma nota esperando há 11 minutos
-- (e outra em análise, que não conta); um projeto enviado e um rascunho.
select pg_temp.entrar(2);
select public.abrir_sessao('00000000-0000-0000-0000-0000000000c1');
reset role;
update public.sessao set presidencia_delegacao_id = '00000000-0000-0000-0000-0000000000d2'
where comite_id = '00000000-0000-0000-0000-0000000000c1';
update public.estado_sessao set fase = 'debate', topico_atual = 1, orador_delegacao_id = '00000000-0000-0000-0000-0000000000d1'
where comite_id = '00000000-0000-0000-0000-0000000000c1';
insert into public.presenca (sessao_id, comite_id, delegacao_id, situacao)
select id, comite_id, '00000000-0000-0000-0000-0000000000d1', 'presente' from public.sessao
where comite_id = '00000000-0000-0000-0000-0000000000c1';
insert into public.votacao (comite_id, sessao_id, objeto, tipo, regra, aberta)
select comite_id, id, 'Moção de debate moderado', 'procedimental', 'maioria_simples', true from public.sessao
where comite_id = '00000000-0000-0000-0000-0000000000c1';
insert into public.incidente_crise (id, evento_id, titulo, texto, prazo) values
	('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', 'Bloqueio do porto', 'Texto.', now() - interval '1 minute');
insert into public.incidente_comite (incidente_id, comite_id, evento_id) values
	('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1');
insert into public.nota_crise (comite_id, delegacao_id, tipo, titulo, texto, status, criado_em) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'nota', 'Antiga', 'Texto.', 'pendente', now() - interval '11 minutes'),
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'nota', 'Nova', 'Texto.', 'pendente', now()),
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'nota', 'Lida', 'Texto.', 'em_analise', now() - interval '30 minutes');
insert into public.documento (comite_id, tipo, titulo, status) values
	('00000000-0000-0000-0000-0000000000c1', 'working_paper', 'Enviado', 'enviado'),
	('00000000-0000-0000-0000-0000000000c1', 'working_paper', 'Rascunho', 'rascunho');
insert into public.checkin (evento_id, email, dia) values
	('00000000-0000-0000-0000-0000000000e1', 'pessoa3@exemplo.test', (now() at time zone 'America/Sao_Paulo')::date),
	('00000000-0000-0000-0000-0000000000e1', 'pessoa2@exemplo.test', (now() at time zone 'America/Sao_Paulo')::date - 1);

select pg_temp.entrar(2);
select throws_ok($$select public.sala_de_controle('00000000-0000-0000-0000-0000000000e1')$$, '42501', null, 'a mesa não abre a sala de controle');
select pg_temp.entrar(3);
select throws_ok($$select public.sala_de_controle('00000000-0000-0000-0000-0000000000e1')$$, '42501', null, 'o delegado também não');

select ok(not public.pode_ouvir('secretaria:00000000-0000-0000-0000-0000000000e1'), 'nem ouve o canal da sala');

select pg_temp.entrar(1);
select ok(public.pode_ouvir('secretaria:00000000-0000-0000-0000-0000000000e1'), 'a secretaria ouve o canal da sala');
select is((public.sala_de_controle('00000000-0000-0000-0000-0000000000e1') ->> 'checkins_hoje')::int, 1, 'conta só os check-ins de hoje');
select is(
	(select jsonb_agg(c ->> 'sigla') from jsonb_array_elements(public.sala_de_controle('00000000-0000-0000-0000-0000000000e1') -> 'comites') c),
	'["C1", "C2"]'::jsonb, 'um cartão por comitê do evento, pela sigla');
select is(
	pg_temp.comite(0) - '{id,nome,crise_ligada,etapa_plenaria,motivo_mesa,orador,presidencia,crise,nota_mais_antiga,presidencia_ausente}'::text[],
	'{"sigla": "C1", "numero": 1, "fase": "debate", "topico_atual": 1, "topico": "Água", "mesa_assumiu": false,
	  "votacao": "Moção de debate moderado", "notas": 2, "presentes": 1, "delegacoes": 2, "enviados": 1}'::jsonb,
	'a sessão, a votação, as notas na fila, a presença sem o suspenso e o enviado à mesa');
select is(pg_temp.comite(0) -> 'orador' ->> 'nome', 'Brasil', 'quem está com a palavra');
select is(pg_temp.comite(0) -> 'presidencia' ->> 'nome', 'Chile', 'quem preside');
select is(pg_temp.comite(0) -> 'crise' ->> 'titulo', 'Bloqueio do porto', 'a crise em curso');
select ok((pg_temp.comite(0) ->> 'nota_mais_antiga')::timestamptz < now() - interval '10 minutes', 'a nota mais antiga na fila');
select is((pg_temp.comite(0) ->> 'presidencia_ausente')::boolean, true, 'a delegação que preside não está na chamada');
select is(
	pg_temp.comite(1) - '{id,nome,crise_ligada}'::text[],
	'{"sigla": "C2", "numero": null, "fase": "plenaria", "etapa_plenaria": null, "topico_atual": null, "topico": null,
	  "mesa_assumiu": false, "motivo_mesa": null, "orador": null, "presidencia": null, "presidencia_ausente": false,
	  "votacao": null, "crise": null, "notas": 0, "nota_mais_antiga": null, "presentes": 0, "delegacoes": 0, "enviados": 0}'::jsonb,
	'o comitê sem sessão vem vazio, na plenária');

reset role;
insert into public.presenca (sessao_id, comite_id, delegacao_id, situacao)
select id, comite_id, '00000000-0000-0000-0000-0000000000d2', 'presente' from public.sessao
where comite_id = '00000000-0000-0000-0000-0000000000c1';
update public.incidente_comite set encerrado_em = now() where incidente_id = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.entrar(1);
select is((pg_temp.comite(0) ->> 'presidencia_ausente')::boolean, false, 'com o Chile na chamada, a presidência está presente');
select is(pg_temp.comite(0) -> 'crise', 'null'::jsonb, 'a crise encerrada no comitê sai do cartão');

reset role;
select * from finish();
rollback;
