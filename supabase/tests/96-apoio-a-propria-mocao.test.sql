-- Passo 96: quem pede uma moção já vota a favor dela e já assina a de não-confiança.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Cenário: C1 em debate, conduzido pela mesa; a1 é delegado de d1; a3 é a mesa.
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'C1', 'O Comitê 1');
insert into public.delegacao (id, comite_id, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'D1', 'Delegação 1'),
	('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'D2', 'Delegação 2');
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'pessoa' || n || '@exemplo.test', '{"nome": "Pessoa"}'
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
-- Pelo tipo: dentro de uma transação, now() é o mesmo para todos os pedidos.
create function pg_temp.ponto(p_tipo text) returns uuid language sql as $$
	select id from public.ponto_mocao where comite_id = '00000000-0000-0000-0000-0000000000c1' and tipo = p_tipo
$$;

select pg_temp.entrar(3);
select public.abrir_sessao('00000000-0000-0000-0000-0000000000c1');
reset role;
update public.estado_sessao set fase = 'debate' where comite_id = '00000000-0000-0000-0000-0000000000c1';
update public.sessao set presidencia_delegacao_id = '00000000-0000-0000-0000-0000000000d2' where comite_id = '00000000-0000-0000-0000-0000000000c1';
insert into public.presenca (sessao_id, comite_id, delegacao_id)
select id, comite_id, d from public.sessao, unnest(array['00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2']::uuid[]) as d
where sessao.comite_id = '00000000-0000-0000-0000-0000000000c1';
update public.estado_sessao set mesa_assumiu = true where comite_id = '00000000-0000-0000-0000-0000000000c1';
-- A última votação aberta, e os votos dela.
create function pg_temp.votacao() returns uuid language sql as $$ select id from public.votacao where aberta $$;
create function pg_temp.votos() returns text[] language sql as $$
	select coalesce(array_agg(d.nome || ' ' || v.escolha order by d.nome), '{}')
	from public.voto v join public.delegacao d on d.id = v.delegacao_id where v.votacao_id = pg_temp.votacao()
$$;
-- d1 pede a moção, e a mesa a põe em votação.
create function pg_temp.mocao_em_votacao(p_tipo text, p_minutos int default null) returns void language plpgsql as $$
begin
	perform pg_temp.entrar(1);
	perform public.enviar_ponto('00000000-0000-0000-0000-0000000000c1', p_tipo, null, null, p_minutos);
	perform pg_temp.entrar(3);
	perform public.abrir_votacao((select id from public.ponto_mocao where tipo = p_tipo and status = 'aberto'));
end $$;

select pg_temp.mocao_em_votacao('informal_informal', 10);
select is(pg_temp.votos(), array['D1 a_favor'], 'a votação abre com o voto a favor de quem pediu, e só o dele');
select pg_temp.entrar(1);
select throws_ok($$select public.votar(pg_temp.votacao(), 'contra')$$, '23505', null, 'é um voto como os outros: não se vota de novo');
select pg_temp.entrar(3);
select public.registrar_voto(pg_temp.votacao(), '00000000-0000-0000-0000-0000000000d1', 'contra');
select is(pg_temp.votos(), array['D1 contra'], 'a mesa corrige o voto, se a delegação mudou de ideia');
select public.encerrar_votacao(pg_temp.votacao());

-- Quem não pode votar não ganha voto.
reset role;
delete from public.presenca where delegacao_id = '00000000-0000-0000-0000-0000000000d1';
select pg_temp.mocao_em_votacao('debate_lista');
select is(pg_temp.votos(), '{}'::text[], 'fora da chamada, a moção vai a voto sem o voto de quem pediu');
select public.encerrar_votacao(pg_temp.votacao());

-- A votação sem moção não tem dono.
select public.abrir_votacao_livre('00000000-0000-0000-0000-0000000000c1', 'Votação livre');
select is(pg_temp.votos(), '{}'::text[], 'a votação aberta pela mesa, sem moção, começa vazia');
select public.encerrar_votacao(pg_temp.votacao());

select pg_temp.entrar(1);
select public.enviar_ponto('00000000-0000-0000-0000-0000000000c1', 'voto_desconfianca');
select is((select array_agg(delegacao_id) from public.assinatura_mocao), array['00000000-0000-0000-0000-0000000000d1']::uuid[],
	'o pedido de não-confiança nasce com a assinatura de quem pede');
select lives_ok($$select public.assinar_mocao(pg_temp.ponto('voto_desconfianca'))$$, 'assinar de novo não dá erro nem conta duas vezes');

-- Passo 94: as mensagens do banco dizem "mesa".
reset role;
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and prosrc ~ '[Oo] bureau ainda|agenda do bureau'), 0,
	'nenhuma mensagem do banco diz "bureau"');

select * from finish();
rollback;
