-- Passo 74 (lote A): crachá e secretaria protegidos.
--
-- 1. Revogar o crachá derruba as sessões da conta (a reemissão também revoga).
-- 2. O crachá vence no fim do último dia do evento (evento.termina_em), que pelo app
--    só pode ser adiado.
-- 3. Emitir, revogar e entrar com crachá ou código ficam no registro.
-- 4. Crachá e código não entram em conta da secretaria.
-- 5. Apagar os dados do evento só depois do fim.

-- As ações do registro que guardam o e-mail da pessoa no detalhe (a LGPD as limpa).
create function public.acoes_com_email()
returns text[]
language sql immutable set search_path = ''
as $$
	select array['emitir_cracha', 'emitir_codigo', 'revogar_credencial', 'entrar_cracha', 'entrar_codigo'];
$$;

-- 1. Sessões

create function public.encerrar_sessoes(p_pessoa uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
	delete from auth.sessions where user_id = p_pessoa;
exception when insufficient_privilege then
	-- Sem a permissão, o login continua até o token vencer.
	raise warning 'sem permissão para encerrar as sessões de %', p_pessoa;
end $$;
revoke execute on function public.encerrar_sessoes(uuid) from public, anon, authenticated;

create or replace function public.encerrar_sessoes_da_participacao()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
	delete from public.assinatura_push where pessoa_id = old.pessoa_id;
	perform public.encerrar_sessoes(old.pessoa_id);
	return null;
end $$;

create function public.encerrar_sessoes_do_cracha()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
	perform public.encerrar_sessoes(u.id) from auth.users u where lower(u.email) = new.email;
	return null;
end $$;
revoke execute on function public.encerrar_sessoes_do_cracha() from public, anon, authenticated;

create trigger encerrar_sessoes after update of revogada on public.credencial
	for each row when (not old.revogada and new.revogada and new.tipo = 'cracha')
	execute function public.encerrar_sessoes_do_cracha();

-- 2. O fim do evento

alter table public.evento add column termina_em date;

-- Pelo app, o último dia só é adiado: uma sessão roubada não antecipa o fim para
-- apagar o evento. Antecipar, só pelo SQL do painel (sem login).
create function public.so_adiar_o_fim()
returns trigger
language plpgsql set search_path = ''
as $$
begin
	if auth.uid() is not null and old.termina_em is not null
		and (new.termina_em is null or new.termina_em < old.termina_em) then
		raise exception 'O último dia do evento só pode ser adiado.' using errcode = '42501';
	end if;
	return new;
end $$;
revoke execute on function public.so_adiar_o_fim() from public, anon, authenticated;

create trigger so_adiar_o_fim before update of termina_em on public.evento
	for each row execute function public.so_adiar_o_fim();

-- 4. Quem é da secretaria (por convite ou participação, em qualquer evento).
create function public.email_da_secretaria(p_email text)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (select 1 from public.convite where lower(email) = lower(p_email) and papel = 'secretaria')
		or exists (
			select 1 from public.participacao pa join auth.users u on u.id = pa.pessoa_id
			where lower(u.email) = lower(p_email) and pa.papel = 'secretaria'
		);
$$;
revoke execute on function public.email_da_secretaria(text) from public, anon, authenticated;

-- Crachás e códigos (secretaria), agora no registro

-- A secretaria volta sem código: entra com e-mail, senha ou Google, e a folha imprime
-- o crachá dela sem QR.
create or replace function public.emitir_crachas(p_evento uuid, p_emails text[] default null)
returns table (email text, nome text, codigo text)
language plpgsql security definer set search_path = ''
as $$
declare
	v_email text;
begin
	perform public.exigir_secretaria(p_evento);
	for v_email in
		select distinct lower(c.email) from public.convite c
		where c.evento_id = p_evento and (p_emails is null or lower(c.email) = any (select lower(x) from unnest(p_emails) x))
		order by 1
	loop
		email := v_email;
		nome := public.nome_do_convidado(p_evento, v_email);
		codigo := null;
		if not public.email_da_secretaria(v_email) then
			update public.credencial set revogada = true
			where evento_id = p_evento and credencial.email = v_email and tipo = 'cracha' and not revogada;
			codigo := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
			insert into public.credencial (evento_id, email, tipo, hash) values (p_evento, v_email, 'cracha', public.hash_codigo(codigo));
			insert into public.registro (evento_id, pessoa_id, acao, detalhe) values (p_evento, auth.uid(), 'emitir_cracha', v_email);
		end if;
		return next;
	end loop;
end $$;

create or replace function public.emitir_codigo(p_evento uuid, p_email text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
	v_codigo text := public.codigo_curto(8);
begin
	perform public.exigir_secretaria(p_evento);
	if not exists (select 1 from public.convite where evento_id = p_evento and lower(email) = lower(p_email)) then
		raise exception 'Esse e-mail não tem convite neste evento.' using errcode = 'P0002';
	end if;
	if public.email_da_secretaria(p_email) then
		raise exception 'A secretaria entra com e-mail, senha ou Google, não com código.' using errcode = '42501';
	end if;
	update public.credencial set revogada = true
	where evento_id = p_evento and email = lower(p_email) and tipo = 'codigo' and not revogada;
	insert into public.credencial (evento_id, email, tipo, hash, expira_em)
	values (p_evento, lower(p_email), 'codigo', public.hash_codigo(v_codigo), now() + interval '30 minutes');
	insert into public.registro (evento_id, pessoa_id, acao, detalhe) values (p_evento, auth.uid(), 'emitir_codigo', lower(p_email));
	return v_codigo;
end $$;

create or replace function public.revogar_credenciais(p_evento uuid, p_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
	perform public.exigir_secretaria(p_evento);
	update public.credencial set revogada = true where evento_id = p_evento and email = lower(p_email) and not revogada;
	insert into public.registro (evento_id, pessoa_id, acao, detalhe) values (p_evento, auth.uid(), 'revogar_credencial', lower(p_email));
end $$;

-- Login (só a Edge Function): o crachá vence no fim do evento, a secretaria não entra,
-- e cada entrada fica no registro.
create or replace function public.entrar_com_codigo(p_codigo text, p_origem text)
returns table (email text, nome text)
language plpgsql security definer set search_path = ''
as $$
declare
	c public.credencial;
begin
	delete from public.tentativa_login where em < now() - interval '1 hour';
	if (select count(*) from public.tentativa_login where origem = p_origem and em > now() - interval '15 minutes') >= 30 then
		raise exception 'Muitas tentativas. Espere alguns minutos.' using errcode = 'P0429';
	end if;
	select x.* into c from public.credencial x join public.evento e on e.id = x.evento_id
	where x.hash = public.hash_codigo(p_codigo) and not x.revogada
		and (x.expira_em is null or x.expira_em > now()) and (x.tipo = 'cracha' or x.usada_em is null)
		and (x.tipo <> 'cracha' or e.termina_em is null or (now() at time zone 'America/Sao_Paulo')::date <= e.termina_em)
		and not public.email_da_secretaria(x.email);
	if c.id is null then
		insert into public.tentativa_login (origem) values (p_origem);
		return;
	end if;
	if c.tipo = 'codigo' then
		update public.credencial set usada_em = now() where id = c.id;
	end if;
	insert into public.registro (evento_id, acao, detalhe)
	values (c.evento_id, case c.tipo when 'cracha' then 'entrar_cracha' else 'entrar_codigo' end, c.email);
	email := c.email;
	nome := public.nome_do_convidado(c.evento_id, c.email);
	return next;
end $$;

-- 5. Apagar o evento só depois do fim; a LGPD tira os e-mails do registro.

create or replace function public.apagar_dados_pessoais(p_evento uuid)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
	v_fim date := (select termina_em from public.evento where id = p_evento);
begin
	perform public.exigir_secretaria(p_evento);
	if v_fim is null then
		raise exception 'Defina o último dia do evento na tela Comitês.' using errcode = 'P0001';
	end if;
	if (now() at time zone 'America/Sao_Paulo')::date <= v_fim then
		raise exception 'O evento termina em %.', to_char(v_fim, 'DD/MM') using errcode = 'P0001';
	end if;
	update public.registro set detalhe = null where evento_id = p_evento and acao = any (public.acoes_com_email());
	delete from public.anotacao where comite_id in (select id from public.comite where evento_id = p_evento);
	return public.apagar_dados_pessoais_ate_o_passo_33(p_evento);
end $$;

create or replace function public.apagar_pessoa(p_pessoa uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	v_email text := (select lower(email) from auth.users where id = p_pessoa);
	v_evento uuid := (select evento_id from public.participacao where pessoa_id = p_pessoa limit 1);
begin
	if not public.secretaria_da_pessoa(p_pessoa) or p_pessoa = auth.uid() then
		raise exception 'Só a secretaria do evento apaga a conta de outra pessoa.' using errcode = '42501';
	end if;
	insert into public.registro (evento_id, pessoa_id, acao, detalhe) values (v_evento, auth.uid(), 'apagar_dados', 'conta de uma pessoa');
	update public.registro set detalhe = null where detalhe = v_email and acao = any (public.acoes_com_email());
	update public.pedido_exclusao set atendido_em = now() where pessoa_id = p_pessoa and atendido_em is null;
	delete from public.convite where lower(email) = v_email;
	delete from public.credencial where email = v_email;
	delete from public.checkin where email = v_email;
	update public.certificado set email = codigo where email = v_email;
	delete from auth.users where id = p_pessoa;
end $$;
