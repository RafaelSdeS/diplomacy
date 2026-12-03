-- Passo 71: montar a edição pela tela. A secretaria cria e ajusta os comitês, os tópicos e os
-- países da edição, inclusive os países em dupla, sem mexer em código nem no banco.

-- Vagas: o país em dupla recebe duas pessoas (a delegação com dois delegados existe desde o passo 26).
alter table public.delegacao add column vagas smallint not null default 1 check (vagas between 1 and 2);

-- A secretaria cria comitês e cria e altera os países deles (alterar o comitê ela já podia).
create policy "a secretaria cria os comitês do evento" on public.comite
	for insert to authenticated with check (public.eh_secretaria(evento_id));
create policy "a secretaria cria os países dos comitês do evento" on public.delegacao
	for insert to authenticated with check (public.eh_secretaria(public.evento_do_comite(comite_id)));
create policy "a secretaria altera os países dos comitês do evento" on public.delegacao
	for update to authenticated
	using (public.eh_secretaria(public.evento_do_comite(comite_id)))
	with check (public.eh_secretaria(public.evento_do_comite(comite_id)));

-- Tópicos: tudo aponta para um tópico pela posição (agenda, documentos, DPOs, moções, caderno),
-- e as telas usam o título como chave. Sem título em branco nem repetido. "not valid": a regra
-- vale para o que se grava daqui em diante, sem barrar a migração por um dado antigo.
create function public.topicos_validos(p_topicos text[])
returns boolean
language sql immutable set search_path = ''
as $$
	select coalesce(bool_and(trim(t) <> ''), true) and count(*) = count(distinct lower(trim(t)))
	from unnest(p_topicos) as t;
$$;
alter table public.comite add constraint topicos_validos check (public.topicos_validos(topicos)) not valid;

-- O comitê já usa os tópicos: tem sessão, DPO, documento ou proposta de agenda.
create function public.comite_em_uso(p_comite uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (select 1 from public.sessao where comite_id = p_comite)
		or exists (select 1 from public.dpo where comite_id = p_comite)
		or exists (select 1 from public.documento where comite_id = p_comite)
		or exists (select 1 from public.proposta_agenda where comite_id = p_comite);
$$;

-- Depois do uso, os tópicos só se renomeiam ou crescem no fim. Limite conhecido: uma reordenação
-- feita como renomeação passa; a tela só oferece reordenar enquanto nada usa os tópicos.
create function public.topicos_so_crescem()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
	if cardinality(new.topicos) < cardinality(old.topicos) and public.comite_em_uso(new.id) then
		raise exception 'O comitê já usa os tópicos: renomeie ou acrescente no fim, mas não remova.' using errcode = '22023';
	end if;
	return new;
end $$;
create trigger topicos_so_crescem before update of topicos on public.comite
	for each row execute function public.topicos_so_crescem();

-- Apagar passa por funções que dizem o motivo (uma regra de acesso só apagaria zero linhas, calada).
create function public.apagar_comite(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	v_evento uuid := (select evento_id from public.comite where id = p_id);
begin
	if v_evento is null then
		raise exception 'Comitê não encontrado.' using errcode = 'P0002';
	end if;
	perform public.exigir_secretaria(v_evento);
	if exists (select 1 from public.participacao where comite_id = p_id) then
		raise exception 'O comitê tem participantes: tire o acesso deles antes de apagar.' using errcode = '22023';
	end if;
	if exists (select 1 from public.convite where comite_id = p_id) then
		raise exception 'O comitê tem convites: remova-os antes de apagar.' using errcode = '22023';
	end if;
	if exists (select 1 from public.sessao where comite_id = p_id) then
		raise exception 'O comitê já teve sessão e fica no arquivo do evento.' using errcode = '22023';
	end if;
	delete from public.comite where id = p_id;
end $$;

create function public.remover_delegacao(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	v_comite uuid := (select comite_id from public.delegacao where id = p_id);
begin
	if v_comite is null then
		raise exception 'País não encontrado.' using errcode = 'P0002';
	end if;
	perform public.exigir_secretaria(public.evento_do_comite(v_comite));
	if exists (select 1 from public.participacao where delegacao_id = p_id) then
		raise exception 'Alguém já representa este país: tire o acesso antes de remover.' using errcode = '22023';
	end if;
	if exists (select 1 from public.convite where delegacao_id = p_id) then
		raise exception 'Há um convite para este país: remova-o antes.' using errcode = '22023';
	end if;
	if exists (select 1 from public.sessao where comite_id = v_comite) then
		raise exception 'O comitê já teve sessão: em vez de remover, marque o país como suspenso.' using errcode = '22023';
	end if;
	delete from public.delegacao where id = p_id;
end $$;

-- O que a tela da secretaria precisa saber de cada comitê para oferecer apagar, remover e reordenar,
-- e a mesa convidada que ainda não tem conta (quem já tem aparece pela participação).
-- Quem não é da secretaria do evento recebe a lista vazia.
create function public.resumo_dos_comites(p_evento uuid)
returns table (id uuid, teve_sessao boolean, topicos_em_uso boolean, mesa_pendente text[])
language sql stable security definer set search_path = ''
as $$
	select
		c.id,
		exists (select 1 from public.sessao s where s.comite_id = c.id),
		public.comite_em_uso(c.id),
		array(
			select coalesce(cv.nome, cv.email) from public.convite cv
			where cv.comite_id = c.id and cv.papel = 'mesa'
				and not exists (select 1 from auth.users u where lower(u.email) = cv.email)
			order by 1
		)
	from public.comite c
	where c.evento_id = p_evento and public.eh_secretaria(p_evento);
$$;

-- A próxima edição copia também as vagas.
create or replace function public.copiar_evento(p_origem uuid, p_nome text, p_ano int)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
	v_novo uuid;
	c record;
	v_comite uuid;
begin
	perform public.exigir_secretaria(p_origem);
	insert into public.evento (nome, ano, regras_padrao)
	select trim(p_nome), p_ano, regras_padrao from public.evento where id = p_origem
	returning id into v_novo;
	for c in select * from public.comite where evento_id = p_origem loop
		insert into public.comite (evento_id, sigla, nome, nome_oficial, idioma, crise_ligada, tecnologia_restrita, topicos, guia_url, regras)
		values (v_novo, c.sigla, c.nome, c.nome_oficial, c.idioma, c.crise_ligada, c.tecnologia_restrita, c.topicos, c.guia_url, c.regras)
		returning id into v_comite;
		insert into public.delegacao (comite_id, nome, nome_oficial, bandeira, situacao, vagas)
		select v_comite, nome, nome_oficial, bandeira, situacao, vagas from public.delegacao where comite_id = c.id;
		insert into public.veiculo (comite_id, nome, linha_editorial)
		select v_comite, nome, linha_editorial from public.veiculo where comite_id = c.id;
	end loop;
	-- Quem copiou é a secretaria do evento novo.
	insert into public.participacao (pessoa_id, evento_id, papel) values (auth.uid(), v_novo, 'secretaria');
	return v_novo;
end $$;

-- Depois de copiar_evento a secretaria é de dois eventos: a tela escolhe o mais recente pelo ano.
create or replace view public.minhas_participacoes
with (security_invoker = true)
as
select
	pa.id,
	pa.papel,
	pa.evento_id,
	e.nome as evento_nome,
	pa.comite_id,
	c.sigla as comite_sigla,
	c.nome as comite_nome,
	pa.delegacao_id,
	d.nome as delegacao_nome,
	d.bandeira as delegacao_bandeira,
	c.crise_ligada,
	e.ano as evento_ano
from public.participacao pa
join public.evento e on e.id = pa.evento_id
left join public.comite c on c.id = pa.comite_id
left join public.delegacao d on d.id = pa.delegacao_id
where pa.pessoa_id = auth.uid();

-- Permissões

revoke execute on function public.topicos_so_crescem(), public.comite_em_uso(uuid) from public, anon, authenticated;
revoke execute on function public.resumo_dos_comites(uuid), public.apagar_comite(uuid), public.remover_delegacao(uuid) from public, anon;
grant execute on function public.resumo_dos_comites(uuid), public.apagar_comite(uuid), public.remover_delegacao(uuid) to authenticated;
