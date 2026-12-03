-- Passo 72: a distribuição dos países. A importação e o "Novo convite" precisam das vagas livres
-- de cada país do evento.

-- O passo 71 deixou uma vaga em cada país; o que já tem duas pessoas passa a dupla.
update public.delegacao d set vagas = 2
where (select count(*) from public.participacao p where p.delegacao_id = d.id and p.papel = 'delegado') >= 2;

-- As vagas e as livres de cada país do evento. Quem ocupa é contado uma vez por e-mail: o convite
-- continua existindo depois que a pessoa entra, e somar convites e participações contaria duas vezes.
-- Quem não é da secretaria do evento recebe a lista vazia.
create function public.vagas_das_delegacoes(p_evento uuid)
returns table (id uuid, comite_id uuid, nome text, vagas smallint, livres int)
language sql stable security definer set search_path = ''
as $$
	select d.id, d.comite_id, d.nome, d.vagas, greatest(0, d.vagas - (
		select count(distinct e)::int from (
			select lower(u.email) as e
			from public.participacao p join auth.users u on u.id = p.pessoa_id
			where p.delegacao_id = d.id and p.papel = 'delegado'
			union
			select lower(cv.email) from public.convite cv where cv.delegacao_id = d.id and cv.papel = 'delegado'
		) as ocupantes
	))
	from public.delegacao d
	join public.comite c on c.id = d.comite_id
	where c.evento_id = p_evento and public.eh_secretaria(p_evento)
	order by d.nome;
$$;

revoke execute on function public.vagas_das_delegacoes(uuid) from public, anon;
grant execute on function public.vagas_das_delegacoes(uuid) to authenticated;
