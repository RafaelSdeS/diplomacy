-- Passo 98: quem propôs retira a própria proposta, na sala e na agenda, enquanto ela está aberta.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Cenário: a1 e a2 são delegados de d1 e d2; a3 é a mesa, que preside sem sessão aberta.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial, topicos) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'C1', 'O Comitê 1', array['Sahel']);
insert into public.delegacao (id, comite_id, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'D1', 'Delegação 1'),
	('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'D2', 'Delegação 2');
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'a' || n || '@exemplo.test', '{"nome": "Pessoa"}'
from generate_series(1, 3) as n;
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id) values
	('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1'),
	('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d2'),
	('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1', null);

create function pg_temp.entrar(n int) returns void language plpgsql as $$
begin
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
end $$;
create temp table ids (nome text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(p_nome text) returns uuid language sql as $$ select id from ids where nome = p_nome $$;

insert into public.proposta_agenda (id, comite_id, topico) values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1', 1);
insert into public.ponto_pauta (id, proposta_id, comite_id, texto, ordem) values
	('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1', 'Segurança regional', 1);
select pg_temp.entrar(3);
select public.adotar_proposta('00000000-0000-0000-0000-0000000000b1');
insert into ids select 'wp', id from public.documento where tipo = 'working_paper' and comite_id = '00000000-0000-0000-0000-0000000000c1';

-- Na sala
select pg_temp.entrar(1);
insert into ids values ('p1', public.propor_no_documento(pg_temp.id('wp'), 'incluir', null, 'Decide A', 'operativa')),
	('p2', public.propor_no_documento(pg_temp.id('wp'), 'incluir', null, 'Decide B', 'operativa'));
select pg_temp.entrar(2);
select public.marcar_posicao_proposta(pg_temp.id('p1'), 'ressalva');
select throws_ok($$select public.retirar_proposta(pg_temp.id('p1'))$$, '42501', 'Só quem propôs retira a proposta.', 'outra delegação não retira');
select pg_temp.entrar(3);
select throws_ok($$select public.retirar_proposta(pg_temp.id('p1'))$$, '42501', 'Só quem propôs retira a proposta.', 'a mesa rejeita, não retira');
select pg_temp.entrar(1);
select lives_ok($$select public.retirar_proposta(pg_temp.id('p1'))$$, 'quem propôs retira');
select results_eq($$select status, decidida_em is null from public.proposta_alteracao where id = pg_temp.id('p1')$$, $$values ('retirada'::text, true)$$,
	'fica como retirada, sem hora de decisão (a ata não a lista)');
select results_eq($$select count(*)::int from public.posicao_proposta where proposta_id = pg_temp.id('p1')$$, array[2], 'as posições ficam no histórico');
select throws_ok($$select public.retirar_proposta(pg_temp.id('p1'))$$, '22023', 'Esta proposta já foi decidida.', 'não se retira duas vezes');
select pg_temp.entrar(3);
select throws_ok($$select public.decidir_proposta(pg_temp.id('p1'), true)$$, '22023', null, 'retirada, não se aceita mais');
select public.decidir_proposta(pg_temp.id('p2'), true);
select pg_temp.entrar(1);
select throws_ok($$select public.retirar_proposta(pg_temp.id('p2'))$$, '22023', 'Esta proposta já foi decidida.', 'aceita, não se retira mais');

-- Na agenda, a delegação e a mesa, cada uma a sua
insert into ids values ('a1', public.propor_alteracao_agenda('00000000-0000-0000-0000-0000000000b1', 'incluir', null, 'Fronteiras'));
select pg_temp.entrar(3);
insert into ids values ('a3', public.propor_alteracao_agenda('00000000-0000-0000-0000-0000000000b1', 'incluir', null, 'Clima'));
select throws_ok($$select public.retirar_alteracao_agenda(pg_temp.id('a1'))$$, '42501', 'Só quem propôs retira a proposta.', 'a mesa não retira a de uma delegação');
select lives_ok($$select public.retirar_alteracao_agenda(pg_temp.id('a3'))$$, 'a mesa retira a dela');
select pg_temp.entrar(1);
select lives_ok($$select public.retirar_alteracao_agenda(pg_temp.id('a1'))$$, 'a delegação retira a dela');
select results_eq($$select distinct status from public.alteracao_agenda where proposta_id = '00000000-0000-0000-0000-0000000000b1'$$, array['retirada'::text], 'as duas ficam como retiradas');

select * from finish();
rollback;
