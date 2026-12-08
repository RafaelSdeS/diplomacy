-- Passo 70: a mesa conduz a crise. O papel "crise" saiu: a mesa do comitê lança, lê a fila,
-- assume, responde e encerra; a secretaria pode tudo em qualquer comitê do evento. A mesa
-- guarda crises prontas e as lança com um toque.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- Cenário: C1 (d1, d2) e C2 (d3) no evento E1, os dois com crise. a1 e a2 delegados de d1 e d2,
-- a3 mesa de C1, a4 mesa de C2, a5 secretaria de E1, a6 delegado de d3.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial, crise_ligada) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'C1', 'O Comitê 1', true),
	('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000e1', 'C2', 'C2', 'O Comitê 2', true);
insert into public.delegacao (id, comite_id, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'D1', 'Delegação 1'),
	('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'D2', 'Delegação 2'),
	('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c2', 'D3', 'Delegação 3');
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'pessoa' || n || '@exemplo.test', '{"nome": "Pessoa"}'
from generate_series(1, 6) as n;
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id) values
	('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1'),
	('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d2'),
	('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1', null),
	('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c2', null),
	('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000e1', 'secretaria', null, null),
	('00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000d3');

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

-- A trava: ninguém volta a ter o papel "crise"

select throws_ok(
	$$insert into public.participacao (pessoa_id, evento_id, papel, comite_id) values
		('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 'crise', '00000000-0000-0000-0000-0000000000c1')$$,
	'23514', null, 'a participação recusa o papel crise');
select throws_ok(
	$$insert into public.convite (email, evento_id, papel, comite_id) values
		('nova@exemplo.test', '00000000-0000-0000-0000-0000000000e1', 'crise', '00000000-0000-0000-0000-0000000000c1')$$,
	'23514', null, 'o convite também');

-- A fila: a mesa do comitê e a secretaria leem; a delegação, só as próprias

select pg_temp.entrar(1);
insert into ids values ('n1', gen_random_uuid());
select public.enviar_nota((select id from ids where nome = 'n1'), '00000000-0000-0000-0000-0000000000c1', 'nota', 'Da D1', 'Texto 1');
select pg_temp.entrar(2);
select public.enviar_nota(gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'nota', 'Da D2', 'Texto 2');
select results_eq($$select titulo from public.nota_crise$$, array['Da D2'], 'a delegação continua lendo só as próprias notas');
select pg_temp.entrar(3);
select results_eq($$select count(*)::int from public.nota_crise$$, array[2], 'a mesa do comitê lê a fila');
select is(public.posicao_na_fila((select id from ids where nome = 'n1')), 1, 'e vê a posição de cada nota');
select pg_temp.entrar(4);
select is_empty($$select 1 from public.nota_crise$$, 'a mesa de outro comitê não lê a fila');
select pg_temp.entrar(5);
select results_eq($$select count(*)::int from public.nota_crise$$, array[2], 'a secretaria lê a fila de qualquer comitê do evento');

-- A mesa conduz: assume, responde, lança e encerra

select pg_temp.entrar(4);
select throws_ok($$select public.assumir_nota((select id from ids where nome = 'n1'))$$,
	'42501', 'Só a mesa do comitê pode fazer isso.', 'a mesa de outro comitê não assume');
select pg_temp.entrar(1);
select throws_ok($$select public.lancar_incidente(array['00000000-0000-0000-0000-0000000000c1']::uuid[], 'X', 'Y', 10)$$,
	'42501', null, 'o delegado não lança crise');
select pg_temp.entrar(3);
select lives_ok($$select public.assumir_nota((select id from ids where nome = 'n1'))$$, 'a mesa assume a nota');
select lives_ok($$select public.responder_notas(array[(select id from ids where nome = 'n1')], 'aprovada', 'Aprovada.')$$,
	'e responde');
insert into ids values ('crise', public.lancar_incidente(array['00000000-0000-0000-0000-0000000000c1']::uuid[], 'Sequestro', 'O embaixador foi sequestrado.', 20));
select isnt((select id from ids where nome = 'crise'), null, 'a mesa lança a crise');
select lives_ok($$select public.encerrar_incidente((select id from ids where nome = 'crise'), 'resolvido', 'Libertado.')$$,
	'e a encerra');
select pg_temp.entrar(5);
select lives_ok($$select public.lancar_incidente(array['00000000-0000-0000-0000-0000000000c2']::uuid[], 'Greve', 'Os portos pararam.', 15)$$,
	'a secretaria lança em qualquer comitê do evento');

-- Crises preparadas

select pg_temp.entrar(3);
select lives_ok(
	$$insert into public.crise_preparada (comite_id, titulo, texto, minutos, efeitos) values
		('00000000-0000-0000-0000-0000000000c1', 'Bloqueio', 'O porto foi fechado.', 30,
		'[{"delegacao_id": "00000000-0000-0000-0000-0000000000d2", "texto": "Sem porto", "minutos": 10}]')$$,
	'a mesa guarda uma crise preparada');
insert into ids values ('preparada', (select id from public.crise_preparada));
select pg_temp.entrar(5);
select results_eq($$select titulo from public.crise_preparada$$, array['Bloqueio'], 'a secretaria lê a preparada');
select pg_temp.entrar(4);
select is_empty($$select 1 from public.crise_preparada$$, 'a mesa de outro comitê não');
select pg_temp.entrar(1);
select is_empty($$select 1 from public.crise_preparada$$, 'nem o delegado');
select throws_ok(
	$$insert into public.crise_preparada (comite_id, titulo, texto, minutos) values ('00000000-0000-0000-0000-0000000000c1', 'Golpe', 'X', 10)$$,
	'42501', null, 'o delegado não guarda crise');
select throws_ok($$select public.lancar_crise_preparada((select id from ids where nome = 'preparada'))$$,
	'42501', null, 'nem lança a preparada');
select pg_temp.entrar(3);
insert into ids values ('lancada', public.lancar_crise_preparada((select id from ids where nome = 'preparada')));
select results_eq(
	$$select i.titulo, i.texto, e.texto, e.delegacao_id from public.incidente_crise i join public.incidente_efeito e on e.incidente_id = i.id
		where i.id = (select id from ids where nome = 'lancada')$$,
	$$values ('Bloqueio', 'O porto foi fechado.', 'Sem porto', '00000000-0000-0000-0000-0000000000d2'::uuid)$$,
	'lançar a preparada cria a crise com o texto e as delegações atingidas');
select is_empty($$select 1 from public.crise_preparada$$, 'e a tira da lista');

-- O menu sabe se o comitê tem crise

select is((select crise_ligada from public.minhas_participacoes), true, 'minhas_participacoes traz crise_ligada');

reset role;
select * from finish();
rollback;
