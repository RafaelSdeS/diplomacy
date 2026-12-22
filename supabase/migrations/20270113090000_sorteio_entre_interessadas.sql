-- Passo 77: a presidência é sorteada entre as delegações interessadas. A mesa pergunta na
-- primeira sessão, marca quem levantou a placa e sorteia a ordem. Quando a lista chega ao fim,
-- pergunta de novo e faz outro sorteio. Quem desiste sai da lista sem mudar a ordem das outras.
-- Não há limite de sessões por delegação: para dar espaço a outra, a mesa põe quem já presidiu no
-- fim ou tira. (`max_sessoes_presidencia` fica nas regras guardadas, sem uso.)

-- `participa`: quer presidir. A linha de quem não quer fica, para não perder a conta de `vezes`
-- (quantas sessões presidiu no evento, à vista da mesa).
-- `presidiu_em`: quando teve a vez neste sorteio (null: ainda não teve).
alter table public.rodizio_presidencia
	add column participa boolean not null default true,
	add column presidiu_em timestamptz;
update public.rodizio_presidencia set presidiu_em = now() where vezes > 0;

-- Sem `p_delegacoes`, tudo como antes: todas as membros, do zero (a demonstração e os testes).
drop function public.sortear_presidencia(uuid);
create function public.sortear_presidencia(p_comite uuid, p_delegacoes uuid[] default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	v_vezes jsonb := '{}';
begin
	perform public.exigir_mesa(p_comite);
	if p_delegacoes is not null then
		if cardinality(p_delegacoes) = 0 then
			raise exception 'Marque pelo menos uma delegação que queira presidir.' using errcode = '22023';
		end if;
		if exists (
			select 1 from unnest(p_delegacoes) as x(id)
			where not exists (select 1 from public.delegacao d where d.id = x.id and d.comite_id = p_comite and d.situacao = 'membro')
		) then
			raise exception 'Só delegações membros do comitê presidem.' using errcode = '22023';
		end if;
		select coalesce(jsonb_object_agg(delegacao_id, vezes), '{}') into v_vezes
		from public.rodizio_presidencia where comite_id = p_comite;
	end if;
	delete from public.rodizio_presidencia where comite_id = p_comite;
	insert into public.rodizio_presidencia (comite_id, ordem, delegacao_id, participa, vezes)
	select p_comite, row_number() over (order by x.participa desc, random()), x.id, x.participa, coalesce((v_vezes ->> x.id::text)::int, 0)
	from (
		select d.id, p_delegacoes is null or d.id = any (p_delegacoes) as participa
		from public.delegacao d
		where d.comite_id = p_comite and d.situacao = 'membro'
	) as x;
	update public.estado_sessao set atualizado_em = now() where comite_id = p_comite;
end $$;

-- Depois do sorteio: a delegação que desiste sai; a que muda de ideia, ou que a mesa quer passar para
-- trás, vai para o fim da lista.
-- Quem está presidindo termina a sessão.
create function public.participar_do_rodizio(p_comite uuid, p_delegacao uuid, p_participa boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	v_fim int;
begin
	perform public.exigir_mesa(p_comite);
	if not exists (select 1 from public.delegacao where id = p_delegacao and comite_id = p_comite and situacao = 'membro') then
		raise exception 'Só delegações membros do comitê presidem.' using errcode = '22023';
	end if;
	if p_participa then
		select coalesce(max(ordem), 0) + 1 into v_fim from public.rodizio_presidencia where comite_id = p_comite;
		insert into public.rodizio_presidencia as r (comite_id, ordem, delegacao_id) values (p_comite, v_fim, p_delegacao)
		on conflict (comite_id, delegacao_id) do update set participa = true, ordem = excluded.ordem,
			presidiu_em = case when r.participa and r.presidiu_em is not null then clock_timestamp() end;
	else
		update public.rodizio_presidencia set participa = false where comite_id = p_comite and delegacao_id = p_delegacao;
	end if;
	update public.estado_sessao set atualizado_em = now() where comite_id = p_comite;
end $$;

-- A próxima (substitui a do passo 59): só quem participa, na ordem do sorteio. Se a lista acabou e
-- não houve outro sorteio, recomeça por quem presidiu há mais tempo.
create or replace function public.tomar_proxima_presidencia(p_comite uuid)
returns uuid
language sql security definer set search_path = ''
as $$
	with aberta as (
		select s.id from public.estado_sessao e join public.sessao s on s.id = e.sessao_id
		where e.comite_id = p_comite and s.fim is null
	)
	update public.rodizio_presidencia r set vezes = r.vezes + 1, presidiu_em = clock_timestamp()
	from (
		select rp.ordem from public.rodizio_presidencia rp
		where rp.comite_id = p_comite
			and rp.participa
			and (
				not exists (select 1 from public.presenca p where p.sessao_id = (select id from aberta))
				or exists (select 1 from public.presenca p where p.sessao_id = (select id from aberta) and p.delegacao_id = rp.delegacao_id)
			)
		order by rp.presidiu_em nulls first, rp.ordem
		limit 1
	) as proxima
	where r.comite_id = p_comite and r.ordem = proxima.ordem
	returning r.delegacao_id;
$$;

-- A ausente fica com a vez (passo 59), agora também neste sorteio.
create or replace function public.presidencia_ausente(p_comite uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	v_sessao uuid := public.sessao_atual(p_comite);
	v_da_vez uuid := (select presidencia_delegacao_id from public.sessao where id = v_sessao);
begin
	perform public.exigir_mesa(p_comite);
	if v_da_vez is null or exists (select 1 from public.presenca where sessao_id = v_sessao and delegacao_id = v_da_vez) then
		raise exception 'A delegação da vez está presente.' using errcode = '22023';
	end if;
	update public.rodizio_presidencia set vezes = greatest(vezes - 1, 0), presidiu_em = null
	where comite_id = p_comite and delegacao_id = v_da_vez;
	update public.sessao set presidencia_delegacao_id = public.tomar_proxima_presidencia(p_comite) where id = v_sessao;
	update public.estado_sessao set atualizado_em = now() where comite_id = p_comite;
end $$;

revoke execute on function public.sortear_presidencia(uuid, uuid[]), public.participar_do_rodizio(uuid, uuid, boolean) from public, anon;
grant execute on function public.sortear_presidencia(uuid, uuid[]), public.participar_do_rodizio(uuid, uuid, boolean) to authenticated;

-- O aviso de "sua delegação preside a próxima sessão" muda ao vivo.
-- E a tabela `sessao` ganha o aviso que faltava: o cabeçalho "Preside" (passo 66) já o ouvia.
create trigger transmitir after insert or update or delete on public.sessao
	for each row execute function public.transmitir('comite', 'comite_id');
create trigger transmitir after insert or update or delete on public.rodizio_presidencia
	for each row execute function public.transmitir('comite', 'comite_id');
