-- Passo 74: revogar o crachá derruba as sessões, o crachá vence no fim do evento, o
-- registro guarda quem emite e quem entra, a secretaria não entra pelo crachá, o evento
-- só é apagado depois do fim, e os poderes da secretaria pedem as duas etapas (aal2).
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Cenário: E1 com C1/D1. a1 é da secretaria (participação); a2 é a conta de x, delegado.
-- Convites: x e y (delegados) e s (secretaria, ainda sem conta).
insert into public.evento (id, nome, ano) values ('00000000-0000-0000-0000-0000000000e1', 'Evento 1', 2027);
insert into public.comite (id, evento_id, sigla, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'C1', 'Comitê 1', 'O Comitê 1');
insert into public.delegacao (id, comite_id, nome, nome_oficial) values
	('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'D1', 'Delegação 1');
insert into public.convite (email, evento_id, papel, comite_id, delegacao_id) values
	('x@exemplo.test', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1'),
	('y@exemplo.test', '00000000-0000-0000-0000-0000000000e1', 'delegado', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1'),
	('s@exemplo.test', '00000000-0000-0000-0000-0000000000e1', 'secretaria', null, null);
insert into auth.users (id, email, raw_user_meta_data) values
	('00000000-0000-0000-0000-0000000000a1', 'a1@exemplo.test', '{"nome": "A1"}'),
	('00000000-0000-0000-0000-0000000000a2', 'x@exemplo.test', '{"nome": "Xis"}'),
	('00000000-0000-0000-0000-0000000000a3', 'a3@exemplo.test', '{"nome": "A3"}');
-- a3 é o administrador: secretaria do evento e mesa do C1.
insert into public.participacao (pessoa_id, evento_id, papel, comite_id, delegacao_id) values
	('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 'secretaria', null, null),
	('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e1', 'secretaria', null, null),
	('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e1', 'mesa', '00000000-0000-0000-0000-0000000000c1', null);
-- A participação de a2 vem do convite de x (gatilho nova_conta).

create function pg_temp.entrar(n int) returns void language plpgsql as $$
begin
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
end $$;
-- A sessão sem o código do aplicativo (só a senha, o link ou o Google).
create function pg_temp.entrar_aal1(n int) returns void language plpgsql as $$
begin
	perform set_config('role', 'authenticated', true);
	perform set_config('request.jwt.claims',
		json_build_object('sub', ('00000000-0000-0000-0000-0000000000a' || n)::uuid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.sair() returns void language plpgsql as $$
begin
	perform set_config('role', 'postgres', true);
	perform set_config('request.jwt.claims', '', true);
end $$;
create temp table codigos (nome text primary key, codigo text);
grant all on codigos to authenticated, service_role;
create function pg_temp.codigo(p text) returns text language sql as $$ select codigo from codigos where nome = p $$;
-- O que a Edge Function faria, com o service role.
create function pg_temp.login(p_codigo text) returns text language plpgsql as $$
declare v text;
begin
	perform set_config('role', 'service_role', true);
	select email into v from public.entrar_com_codigo(p_codigo, 'origem-de-teste');
	perform set_config('role', 'postgres', true);
	return v;
end $$;
create function pg_temp.sessoes() returns int language sql as $$
	select count(*)::int from auth.sessions where user_id = '00000000-0000-0000-0000-0000000000a2'
$$;
create function pg_temp.nova_sessao() returns void language sql as $$
	insert into auth.sessions (id, user_id) values (gen_random_uuid(), '00000000-0000-0000-0000-0000000000a2')
$$;
create function pg_temp.hoje() returns date language sql as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- Duas etapas: sem o código do aplicativo, a secretaria não tem os poderes dela; a mesa, sim.
select pg_temp.entrar_aal1(1);
select ok(not public.eh_secretaria('00000000-0000-0000-0000-0000000000e1'), 'em aal1, a conta não passa por eh_secretaria');
select ok(not public.tem_papel('00000000-0000-0000-0000-0000000000c1', array['mesa', 'secretaria']::public.papel[]),
	'em aal1, a secretaria não tem papel nos comitês');
select ok(not public.pode_ver_pessoa('00000000-0000-0000-0000-0000000000a3'), 'em aal1, a secretaria não vê as pessoas do evento');
select throws_ok($$select public.emitir_crachas('00000000-0000-0000-0000-0000000000e1')$$, '42501', null,
	'em aal1, as RPCs da secretaria recusam');
select pg_temp.entrar(1);
select ok(public.eh_secretaria('00000000-0000-0000-0000-0000000000e1') and public.pode_ver_pessoa('00000000-0000-0000-0000-0000000000a3'),
	'em aal2, a secretaria tem os poderes dela');
select pg_temp.entrar_aal1(3);
select ok(public.tem_papel('00000000-0000-0000-0000-0000000000c1', array['mesa']::public.papel[]),
	'o administrador continua mesa sem o código');
select ok(not public.tem_papel('00000000-0000-0000-0000-0000000000c1', array['secretaria']::public.papel[]),
	'e não é secretaria sem o código');
select pg_temp.sair();

-- Emissão: a secretaria volta sem código, e tudo vai para o registro.
select pg_temp.entrar(1);
insert into codigos select email, codigo from public.emitir_crachas('00000000-0000-0000-0000-0000000000e1');
select is(pg_temp.codigo('s@exemplo.test'), null, 'a secretaria volta da emissão sem código');
select isnt(pg_temp.codigo('x@exemplo.test'), null, 'o delegado recebe o código');
select pg_temp.sair();
select is((select count(*)::int from public.registro where acao = 'emitir_cracha' and pessoa_id = '00000000-0000-0000-0000-0000000000a1'), 2,
	'cada crachá emitido fica no registro, com quem emitiu');

-- Sessões
select pg_temp.nova_sessao();
select pg_temp.entrar(1);
select public.emitir_codigo('00000000-0000-0000-0000-0000000000e1', 'x@exemplo.test');
select public.emitir_codigo('00000000-0000-0000-0000-0000000000e1', 'x@exemplo.test');
select pg_temp.sair();
select is(pg_temp.sessoes(), 1, 'revogar um código (pela reemissão) não derruba as sessões');
select pg_temp.entrar(1);
update codigos set codigo = (select codigo from public.emitir_crachas('00000000-0000-0000-0000-0000000000e1', array['x@exemplo.test']))
where nome = 'x@exemplo.test';
select pg_temp.sair();
select is(pg_temp.sessoes(), 0, 'reemitir o crachá derruba as sessões da conta');
select pg_temp.nova_sessao();
select pg_temp.entrar(1);
select public.revogar_credenciais('00000000-0000-0000-0000-0000000000e1', 'x@exemplo.test');
select pg_temp.sair();
select is(pg_temp.sessoes(), 0, 'revogar o crachá derruba as sessões da conta');
select is((select count(*)::int from public.registro where acao = 'emitir_codigo'), 2, 'o código emitido fica no registro');
select is((select detalhe from public.registro where acao = 'revogar_credencial'), 'x@exemplo.test', 'a revogação fica no registro');

-- A secretaria não entra pelo crachá nem pelo código.
select pg_temp.entrar(1);
select throws_ok($$select public.emitir_codigo('00000000-0000-0000-0000-0000000000e1', 's@exemplo.test')$$, '42501', null,
	'a secretaria não recebe código');
select pg_temp.sair();
insert into public.credencial (evento_id, email, tipo, hash) values
	('00000000-0000-0000-0000-0000000000e1', 's@exemplo.test', 'cracha', public.hash_codigo('cracha-do-convite')),
	('00000000-0000-0000-0000-0000000000e1', 'a1@exemplo.test', 'cracha', public.hash_codigo('cracha-da-conta'));
select is(pg_temp.login('cracha-do-convite'), null, 'crachá de quem tem convite de secretaria não entra');
select is(pg_temp.login('cracha-da-conta'), null, 'crachá de quem tem participação de secretaria não entra');

-- O crachá vence no fim do evento.
select pg_temp.entrar(1);
update codigos set codigo = (select codigo from public.emitir_crachas('00000000-0000-0000-0000-0000000000e1', array['x@exemplo.test']))
where nome = 'x@exemplo.test';
select pg_temp.sair();
select is(pg_temp.login(pg_temp.codigo('x@exemplo.test')), 'x@exemplo.test', 'sem data de fim, o crachá entra');
select is((select count(*)::int from public.registro where acao = 'entrar_cracha' and detalhe = 'x@exemplo.test'), 1,
	'a entrada pelo crachá fica no registro');
update public.evento set termina_em = pg_temp.hoje() where id = '00000000-0000-0000-0000-0000000000e1';
select is(pg_temp.login(pg_temp.codigo('x@exemplo.test')), 'x@exemplo.test', 'no último dia, o crachá entra');
update public.evento set termina_em = pg_temp.hoje() - 1 where id = '00000000-0000-0000-0000-0000000000e1';
select is(pg_temp.login(pg_temp.codigo('x@exemplo.test')), null, 'depois do último dia, o crachá não entra');

-- O fim só é adiado pelo app.
select pg_temp.entrar(1);
select lives_ok($$update public.evento set termina_em = (now() at time zone 'America/Sao_Paulo')::date + 5 where id = '00000000-0000-0000-0000-0000000000e1'$$,
	'a secretaria adia o fim');
select throws_ok($$update public.evento set termina_em = (now() at time zone 'America/Sao_Paulo')::date + 3 where id = '00000000-0000-0000-0000-0000000000e1'$$,
	'42501', null, 'a secretaria não antecipa o fim');

-- Ninguém apaga o rastro pela API.
delete from public.registro;
select throws_ok($$insert into public.registro (evento_id, acao) values ('00000000-0000-0000-0000-0000000000e1', 'falso')$$,
	'42501', null, 'ninguém escreve no registro pela API');
select pg_temp.sair();
select ok((select count(*) from public.registro) >= 8, 'a secretaria não apaga o registro');

-- Apagar o evento só depois do fim.
select pg_temp.entrar(1);
select throws_ok($$select public.apagar_dados_pessoais('00000000-0000-0000-0000-0000000000e1')$$, 'P0001',
	'O evento termina em ' || to_char(pg_temp.hoje() + 5, 'DD/MM') || '.', 'antes do fim, o evento não é apagado');
select pg_temp.sair();
update public.evento set termina_em = null where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.entrar(1);
select throws_ok($$select public.apagar_dados_pessoais('00000000-0000-0000-0000-0000000000e1')$$, 'P0001',
	'Defina o último dia do evento na tela Comitês.', 'sem data de fim, o evento não é apagado');

-- A LGPD tira os e-mails do registro.
select public.apagar_pessoa('00000000-0000-0000-0000-0000000000a2');
select pg_temp.sair();
select is((select count(*)::int from public.registro where detalhe = 'x@exemplo.test'), 0, 'apagar a pessoa tira o e-mail dela do registro');
update public.evento set termina_em = pg_temp.hoje() - 1 where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.entrar(1);
select public.apagar_dados_pessoais('00000000-0000-0000-0000-0000000000e1');
select pg_temp.sair();
select is((select count(*)::int from public.registro where detalhe like '%@%'), 0, 'depois do fim, apagar o evento tira os e-mails do registro');

select * from finish();
rollback;
