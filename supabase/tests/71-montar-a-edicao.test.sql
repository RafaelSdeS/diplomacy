-- Passo 71: montar a edição pela tela. A secretaria cria comitês e países (com vagas para duplas),
-- escreve os tópicos e apaga o que ainda não foi usado; a mesa e o delegado não.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- Cenário: E1 com C1 (d1, com o delegado a3, e a mesa a2); a1 é a secretaria.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial, topicos) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'C1', 'O Comitê 1', '{Água,Energia}');
insert into public.delegacao (id, comite_id, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'Brasil', 'Federative Republic of Brazil');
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

-- A secretaria monta

select pg_temp.entrar(1);
select lives_ok(
	$$insert into public.comite (id, evento_id, sigla, nome, nome_oficial, topicos) values
		('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000e1', 'C2', 'Comitê 2', 'O Comitê 2', '{Clima}')$$,
	'a secretaria cria um comitê');
select lives_ok(
	$$insert into public.delegacao (id, comite_id, nome, nome_oficial, bandeira, vagas) values
		('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c2', 'Chile', 'Republic of Chile', 'cl', 2),
		('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c2', 'OMS', 'World Health Organization', null, 1)$$,
	'e os países dele, um em dupla e uma outra delegação sem bandeira');
update public.delegacao set vagas = 2 where id = '00000000-0000-0000-0000-0000000000d1';
select is((select vagas from public.delegacao where id = '00000000-0000-0000-0000-0000000000d1'), 2::smallint, 'marca a dupla num país');
update public.comite set topicos = '{Água,Energia,Saúde}' where id = '00000000-0000-0000-0000-0000000000c1';
select is((select topicos from public.comite where id = '00000000-0000-0000-0000-0000000000c1'), '{Água,Energia,Saúde}'::text[], 'acrescenta um tópico');
select throws_ok($$update public.delegacao set vagas = 3 where id = '00000000-0000-0000-0000-0000000000d1'$$,
	'23514', null, 'as vagas vão de 1 a 2');
select throws_ok($$update public.comite set topicos = '{Água,"  "}' where id = '00000000-0000-0000-0000-0000000000c2'$$,
	'23514', null, 'o tópico em branco é recusado');
select throws_ok($$update public.comite set topicos = '{Água,água }' where id = '00000000-0000-0000-0000-0000000000c2'$$,
	'23514', null, 'e o repetido também');
select lives_ok($$update public.comite set topicos = '{}' where id = '00000000-0000-0000-0000-0000000000c2'$$,
	'sem uso, os tópicos podem encolher');
select results_eq($$select id, teve_sessao, topicos_em_uso from public.resumo_dos_comites('00000000-0000-0000-0000-0000000000e1') order by id$$,
	$$values ('00000000-0000-0000-0000-0000000000c1'::uuid, false, false), ('00000000-0000-0000-0000-0000000000c2'::uuid, false, false)$$,
	'sem sessão nem documento, nada está em uso');

-- A mesa e o delegado não

select pg_temp.entrar(2);
select throws_ok(
	$$insert into public.comite (evento_id, sigla, nome, nome_oficial) values ('00000000-0000-0000-0000-0000000000e1', 'C9', 'C9', 'C9')$$,
	'42501', null, 'a mesa não cria comitê');
select throws_ok(
	$$insert into public.delegacao (comite_id, nome, nome_oficial) values ('00000000-0000-0000-0000-0000000000c1', 'Peru', 'Republic of Peru')$$,
	'42501', null, 'nem país');
update public.delegacao set nome = 'Brazil' where id = '00000000-0000-0000-0000-0000000000d1';
select pg_temp.entrar(3);
select is((select count(*) from public.resumo_dos_comites('00000000-0000-0000-0000-0000000000e1')), 0::bigint, 'o delegado não lê o uso dos comitês');
update public.delegacao set vagas = 1 where id = '00000000-0000-0000-0000-0000000000d1';
select throws_ok($$select public.apagar_comite('00000000-0000-0000-0000-0000000000c2')$$, '42501', null, 'o delegado não apaga comitê');
select throws_ok($$select public.remover_delegacao('00000000-0000-0000-0000-0000000000d2')$$, '42501', null, 'nem remove país');
reset role;
select results_eq($$select nome, vagas from public.delegacao where id = '00000000-0000-0000-0000-0000000000d1'$$,
	$$values ('Brasil', 2::smallint)$$, 'nem a mesa nem o delegado mudam o país');

-- Apagar só o que nada usa

select pg_temp.entrar(1);
select throws_ok($$select public.remover_delegacao('00000000-0000-0000-0000-0000000000d1')$$,
	'22023', 'Alguém já representa este país: tire o acesso antes de remover.', 'o país com gente não sai');
select throws_ok($$select public.apagar_comite('00000000-0000-0000-0000-0000000000c1')$$,
	'22023', 'O comitê tem participantes: tire o acesso deles antes de apagar.', 'nem o comitê com participantes');
insert into public.convite (email, evento_id, papel, comite_id, delegacao_id)
values ('nova@exemplo.test', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000d2');
select throws_ok($$select public.remover_delegacao('00000000-0000-0000-0000-0000000000d2')$$,
	'22023', 'Há um convite para este país: remova-o antes.', 'o país com convite não sai');
select throws_ok($$select public.apagar_comite('00000000-0000-0000-0000-0000000000c2')$$,
	'22023', 'O comitê tem convites: remova-os antes de apagar.', 'nem o comitê com convite');
insert into public.convite (email, nome, evento_id, papel, comite_id) values
	('nova-mesa@exemplo.test', 'Nova Mesa', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1'),
	('pessoa2@exemplo.test', 'Pessoa 2', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1');
select is((select mesa_pendente from public.resumo_dos_comites('00000000-0000-0000-0000-0000000000e1') where id = '00000000-0000-0000-0000-0000000000c1'),
	array['Nova Mesa'], 'a mesa pendente é só o convite de quem ainda não tem conta');
delete from public.convite where email in ('nova@exemplo.test', 'nova-mesa@exemplo.test', 'pessoa2@exemplo.test');
select lives_ok($$select public.remover_delegacao('00000000-0000-0000-0000-0000000000d3')$$, 'o país sem ninguém sai');

-- Com sessão: o país não sai, e os tópicos só crescem
reset role;
insert into public.sessao (comite_id, numero) values ('00000000-0000-0000-0000-0000000000c2', 1);
select pg_temp.entrar(1);
select throws_ok($$select public.remover_delegacao('00000000-0000-0000-0000-0000000000d2')$$,
	'22023', 'O comitê já teve sessão: em vez de remover, marque o país como suspenso.', 'depois da sessão, o país não sai');
select throws_ok($$select public.apagar_comite('00000000-0000-0000-0000-0000000000c2')$$,
	'22023', 'O comitê já teve sessão e fica no arquivo do evento.', 'nem o comitê');
select results_eq($$select teve_sessao, topicos_em_uso from public.resumo_dos_comites('00000000-0000-0000-0000-0000000000e1') where id = '00000000-0000-0000-0000-0000000000c2'$$,
	$$values (true, true)$$, 'com sessão, o comitê usa os tópicos');
update public.comite set topicos = '{Clima,Oceanos}' where id = '00000000-0000-0000-0000-0000000000c2';
select throws_ok($$update public.comite set topicos = '{Clima}' where id = '00000000-0000-0000-0000-0000000000c2'$$,
	'22023', 'O comitê já usa os tópicos: renomeie ou acrescente no fim, mas não remova.', 'em uso, os tópicos não encolhem');
select lives_ok($$update public.comite set topicos = '{Clima e oceanos,Oceanos}' where id = '00000000-0000-0000-0000-0000000000c2'$$,
	'mas se renomeiam');

-- Um comitê vazio sai; a próxima edição copia as vagas

insert into public.comite (id, evento_id, sigla, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000e1', 'C3', 'C3', 'C3');
select lives_ok($$select public.apagar_comite('00000000-0000-0000-0000-0000000000c3')$$, 'o comitê vazio sai');
select public.copiar_evento('00000000-0000-0000-0000-0000000000e1', 'Evento 2', 2028);
select results_eq(
	$$select d.nome, d.vagas from public.delegacao d join public.comite c on c.id = d.comite_id join public.evento e on e.id = c.evento_id
		where e.ano = 2028 order by d.nome$$,
	$$values ('Brasil', 2::smallint), ('Chile', 2::smallint)$$,
	'copiar_evento copia as vagas');
select results_eq($$select evento_ano from public.minhas_participacoes order by evento_ano$$, array[2027, 2028],
	'minhas_participacoes traz o ano do evento');

reset role;
select * from finish();
rollback;
