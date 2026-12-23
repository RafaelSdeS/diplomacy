-- Passo 98: quem propôs retira a própria proposta enquanto ela está aberta, como já retira um ponto ou uma
-- moção. Ela fica no histórico como "retirada", com as posições marcadas; não é uma decisão, e por isso
-- `decidida_em` continua vazia e a ata não a lista.
alter table public.proposta_alteracao drop constraint proposta_alteracao_status_check,
	add constraint proposta_alteracao_status_check check (status in ('aberta', 'aceita', 'recusada', 'retirada'));
alter table public.alteracao_agenda drop constraint alteracao_agenda_status_check,
	add constraint alteracao_agenda_status_check check (status in ('aberta', 'aceita', 'recusada', 'retirada'));

create function public.retirar_proposta(p_proposta uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
	pr public.proposta_alteracao := (select x from public.proposta_alteracao x where x.id = p_proposta);
begin
	if pr.id is null or pr.delegacao_id is distinct from public.minha_delegacao(pr.comite_id) then
		raise exception 'Só quem propôs retira a proposta.' using errcode = '42501';
	end if;
	update public.proposta_alteracao set status = 'retirada' where id = pr.id and status = 'aberta';
	if not found then
		raise exception 'Esta proposta já foi decidida.' using errcode = '22023';
	end if;
end $$;

-- Na agenda, a mesa também propõe (sem delegação) e retira a dela.
create function public.retirar_alteracao_agenda(p_alteracao uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
	a public.alteracao_agenda := (select x from public.alteracao_agenda x where x.id = p_alteracao);
	v_minha uuid := public.minha_delegacao(a.comite_id);
begin
	if a.id is null or a.delegacao_id is distinct from v_minha
		or (v_minha is null and not public.tem_papel(a.comite_id, '{mesa}')) then
		raise exception 'Só quem propôs retira a proposta.' using errcode = '42501';
	end if;
	update public.alteracao_agenda set status = 'retirada' where id = a.id and status = 'aberta';
	if not found then
		raise exception 'Esta proposta já foi decidida.' using errcode = '22023';
	end if;
end $$;

revoke execute on function public.retirar_proposta(uuid), public.retirar_alteracao_agenda(uuid) from public, anon;
grant execute on function public.retirar_proposta(uuid), public.retirar_alteracao_agenda(uuid) to authenticated;
