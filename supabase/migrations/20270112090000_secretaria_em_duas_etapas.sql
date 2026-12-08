-- Passo 74 (lote C): os poderes da secretaria pedem a sessão confirmada com o código do
-- aplicativo autenticador (aal2). A condição entra só no ramo da secretaria das funções de
-- papel; as políticas, as RPCs (exigir_secretaria, copiar_evento) e o tempo real
-- (pode_ouvir) passam por elas. Mesa, delegação e press não mudam: o administrador, que é
-- mesa e secretaria, continua mesa sem o código.

create function public.sessao_em_duas_etapas()
returns boolean
language sql stable set search_path = ''
as $$
	select coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

create or replace function public.eh_secretaria(p_evento uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select public.sessao_em_duas_etapas() and exists (
		select 1 from public.participacao
		where pessoa_id = auth.uid() and evento_id = p_evento and papel = 'secretaria'
	);
$$;

create or replace function public.tem_papel(p_comite uuid, p_papeis public.papel[])
returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (
		select 1 from public.participacao pa
		where pa.pessoa_id = auth.uid()
			and pa.papel = any (p_papeis)
			and (
				pa.comite_id = p_comite
				or (pa.papel = 'secretaria' and pa.evento_id = public.evento_do_comite(p_comite) and public.sessao_em_duas_etapas())
			)
	);
$$;

create or replace function public.pode_ver_pessoa(p_pessoa uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (
		select 1
		from public.participacao eu
		join public.participacao outra on outra.pessoa_id = p_pessoa
		where eu.pessoa_id = auth.uid()
			and (
				eu.comite_id = outra.comite_id
				or (eu.papel = 'secretaria' and eu.evento_id = outra.evento_id and public.sessao_em_duas_etapas())
			)
	);
$$;

create or replace function public.secretaria_da_pessoa(p_pessoa uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select public.sessao_em_duas_etapas() and exists (
		select 1 from public.participacao eu
		join public.participacao outra on outra.evento_id = eu.evento_id
		where eu.pessoa_id = auth.uid() and eu.papel = 'secretaria' and outra.pessoa_id = p_pessoa
	);
$$;

create or replace function public.eh_diretoria_press(p_evento uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (
		select 1 from public.participacao
		where pessoa_id = auth.uid() and evento_id = p_evento
			and (papel = 'diretoria_press' or (papel = 'secretaria' and public.sessao_em_duas_etapas()))
	);
$$;
