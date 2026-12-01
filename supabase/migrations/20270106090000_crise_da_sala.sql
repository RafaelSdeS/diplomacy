-- Passo 69: a crise no padrão da sala.
-- - Lançar um incidente cria, em cada comitê dele, a resposta à crise: um documento da sala (sem
--   bloco), em branco. Os redatores propõem, todas as delegações marcam posição, quem preside decide.
-- - A mesa leva a resposta à fase de ação com o mínimo de assinaturas do projeto. Aprovada, a sessão
--   volta ao debate sem mexer no tópico; rejeitada, a resposta reabre enquanto a crise dura.
-- - O bloco não cria mais documento: os antigos ficam só para leitura.
-- - Corrige a resolução de crise que zerava a sessão (apos_resolucao) e que o tópico barrava.
-- - Notas: "pede ajuste" reabre a mesma nota; a diretiva pode ser conjunta.

-- A resposta à crise

alter table public.documento drop constraint documento_crise_tem_bloco;
alter table public.documento add column incidente_id uuid references public.incidente_crise on delete set null;
create unique index documento_uma_resposta_por_incidente on public.documento (incidente_id, comite_id)
	where tipo = 'resolucao_crise' and bloco_id is null;

-- Cada comitê do incidente ganha a sua resposta, em branco, como os working papers nascem com a agenda.
create function public.resposta_a_crise()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
	insert into public.documento (comite_id, tipo, titulo, incidente_id)
	select new.comite_id, 'resolucao_crise', i.titulo, i.id from public.incidente_crise i where i.id = new.incidente_id
	on conflict do nothing;
	return null;
end $$;
create trigger resposta_a_crise after insert on public.incidente_comite
	for each row execute function public.resposta_a_crise();

-- As crises em andamento ganham a sua.
insert into public.documento (comite_id, tipo, titulo, incidente_id)
select c.comite_id, 'resolucao_crise', i.titulo, i.id
from public.incidente_comite c
join public.incidente_crise i on i.id = c.incidente_id
where i.encerrado_em is null
on conflict do nothing;

-- Encerrada a crise, a resposta não recebe propostas nem vai à fase de ação.
create function public.exigir_crise_aberta(d public.documento)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
	if d.tipo = 'resolucao_crise' and not exists (
		select 1 from public.incidente_crise i where i.id = d.incidente_id and i.encerrado_em is null
	) then
		raise exception 'A crise já terminou: a resposta fica só para leitura.' using errcode = '22023';
	end if;
end $$;

-- O bloco não cria mais documento, e os documentos dos blocos ficam só para leitura.
drop function public.criar_documento(uuid, text, text, int, uuid, uuid);

create or replace function public.exigir_editavel(p_documento uuid)
returns public.documento
language plpgsql stable security definer set search_path = ''
as $$
declare
	d public.documento;
begin
	select * into d from public.documento where id = p_documento;
	if d.id is null then
		raise exception 'Documento não encontrado.' using errcode = 'P0002';
	end if;
	if d.bloco_id is not null then
		raise exception 'Os documentos dos blocos ficaram só para leitura: o trabalho agora é nos documentos da sala.' using errcode = '22023';
	end if;
	if d.status <> 'rascunho' then
		raise exception 'O documento já foi enviado à mesa e não muda mais.';
	end if;
	return d;
end $$;

-- Propostas e assinaturas: valem para o working paper e para a resposta à crise.

create or replace function public.propor_no_documento(
	p_documento uuid,
	p_acao text,
	p_clausula uuid default null,
	p_texto text default null,
	p_tipo text default null,
	p_depois uuid default null,
	p_motivo text default null,
	p_id uuid default gen_random_uuid()
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
	d public.documento := (select x from public.documento x where x.id = p_documento);
	v_delegacao uuid := public.minha_delegacao(d.comite_id);
	v_bloco uuid := public.meu_bloco(d.comite_id);
begin
	if exists (select 1 from public.proposta_alteracao where id = p_id) then
		return p_id; -- a caixa de saída reenviou
	end if;
	if d.id is null or d.bloco_id is not null or d.tipo not in ('working_paper', 'resolucao_crise') then
		raise exception 'Só se propõe nos documentos da sala.' using errcode = '22023';
	end if;
	if d.status <> 'rascunho' and d.tipo = 'working_paper' then
		raise exception 'Este working paper já virou projeto: as propostas estão fechadas.' using errcode = '22023';
	end if;
	if d.status <> 'rascunho' then
		raise exception 'A resposta à crise está na fase de ação: as propostas estão fechadas.' using errcode = '22023';
	end if;
	perform public.exigir_crise_aberta(d);
	if v_delegacao is null then
		raise exception 'Só as delegações do comitê propõem.' using errcode = '42501';
	end if;
	if v_bloco is not null and not public.sou_redator(v_bloco) then
		raise exception 'Quem propõe é o redator do seu bloco: leve a sugestão a ele na conversa do bloco.' using errcode = '42501';
	end if;
	if p_acao in ('alterar', 'retirar', 'mover') and p_clausula is null then
		raise exception 'Escolha a cláusula.' using errcode = '22023';
	end if;
	if exists (
		select 1 from unnest(array[p_clausula, p_depois]) as x(id)
		where x.id is not null and not exists (select 1 from public.clausula c where c.id = x.id and c.documento_id = d.id)
	) then
		raise exception 'Essa cláusula não é deste documento.' using errcode = '22023';
	end if;
	insert into public.proposta_alteracao (id, clausula_id, documento_id, comite_id, delegacao_id, texto_novo, acao, tipo, depois_de, motivo, bloco_id, autor_id)
	values (p_id, p_clausula, d.id, d.comite_id, v_delegacao, nullif(trim(p_texto), ''), p_acao, p_tipo, p_depois, nullif(trim(p_motivo), ''), v_bloco, auth.uid());
	-- Passo 66: quem propõe já apoia a própria proposta.
	insert into public.posicao_proposta (proposta_id, documento_id, comite_id, delegacao_id, posicao, autor_id)
	values (p_id, d.id, d.comite_id, v_delegacao, 'apoio', auth.uid());
	return p_id;
end $$;

create or replace function public.decidir_proposta(p_proposta uuid, p_aceitar boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	pr public.proposta_alteracao := (select x from public.proposta_alteracao x where x.id = p_proposta);
	d public.documento := (select x from public.documento x where x.id = pr.documento_id);
	c public.clausula := (select x from public.clausula x where x.id = pr.clausula_id);
	v_ordem numeric;
begin
	if d.id is null or d.bloco_id is not null then
		raise exception 'Só se propõe nos documentos da sala.' using errcode = '22023';
	end if;
	if not public.pode_presidir(d.comite_id) then
		raise exception 'Só quem preside a sessão aceita ou rejeita as propostas.' using errcode = '42501';
	end if;
	if pr.status <> 'aberta' then
		raise exception 'Esta proposta já foi decidida.' using errcode = '22023';
	end if;
	if d.status <> 'rascunho' and d.tipo = 'working_paper' then
		raise exception 'Este working paper já virou projeto: as propostas estão fechadas.' using errcode = '22023';
	end if;
	if d.status <> 'rascunho' then
		raise exception 'A resposta à crise está na fase de ação: as propostas estão fechadas.' using errcode = '22023';
	end if;
	if pr.acao <> 'incluir' and c.id is null then
		raise exception 'A cláusula desta proposta já saiu do texto.' using errcode = '22023';
	end if;
	update public.proposta_alteracao set status = case when p_aceitar then 'aceita' else 'recusada' end, decidida_em = clock_timestamp()
	where id = pr.id;
	if not p_aceitar then
		return;
	end if;
	case pr.acao
	when 'alterar' then
		update public.clausula set texto = pr.texto_novo, versao = versao + 1, atualizado_em = clock_timestamp() where id = c.id;
	when 'retirar' then
		-- As outras propostas sobre ela perdem o objeto.
		update public.proposta_alteracao set status = 'recusada', decidida_em = clock_timestamp()
		where clausula_id = c.id and status = 'aberta';
		delete from public.clausula where id = c.id;
	when 'incluir' then
		-- Depois da escolhida; sem ela, no fim do tipo (a preambular nova vem antes das operativas).
		v_ordem := coalesce(
			(select ordem from public.clausula where id = pr.depois_de),
			(select max(ordem) from public.clausula where documento_id = d.id and tipo = pr.tipo and pai_id is null),
			case when pr.tipo = 'preambular' then 0 end,
			(select max(ordem) from public.clausula where documento_id = d.id),
			0
		);
		update public.clausula set ordem = ordem + 1 where documento_id = d.id and ordem > v_ordem;
		insert into public.clausula (documento_id, comite_id, tipo, ordem, texto)
		values (d.id, d.comite_id, pr.tipo, v_ordem + 1, pr.texto_novo);
	when 'mover' then
		-- Depois da escolhida; sem ela, no começo das do mesmo tipo. Depois, renumera.
		v_ordem := coalesce(
			(select ordem + 0.5 from public.clausula where id = pr.depois_de),
			(select min(ordem) - 0.5 from public.clausula where documento_id = d.id and tipo = c.tipo and pai_id is not distinct from c.pai_id)
		);
		update public.clausula set ordem = v_ordem where id = c.id;
		update public.clausula x set ordem = r.n
		from (select id, row_number() over (order by ordem, id) as n from public.clausula where documento_id = d.id) r
		where x.id = r.id;
	end case;
end $$;

-- Na resposta à crise, qualquer delegação assina enquanto o texto está aberto (só as membros contam).
create or replace function public.assinar(p_documento uuid, p_assinar boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	d public.documento := (select x from public.documento x where x.id = p_documento);
	v_delegacao uuid;
begin
	if d.bloco_id is null then
		v_delegacao := public.minha_delegacao(d.comite_id);
		if v_delegacao is null then
			raise exception 'Só as delegações assinam.' using errcode = '42501';
		end if;
		if d.tipo = 'projeto' then
			if d.status <> 'enviado' then
				raise exception 'Na fase de ação, as assinaturas do projeto não mudam.';
			end if;
			if p_assinar and (select situacao from public.delegacao where id = v_delegacao) <> 'membro' then
				raise exception 'Delegação observadora não assina o projeto.';
			end if;
		elsif d.status <> 'rascunho' and d.tipo = 'working_paper' then
			raise exception 'Este working paper já virou projeto: as assinaturas passaram para ele.';
		elsif d.status <> 'rascunho' then
			raise exception 'Na fase de ação, as assinaturas da resposta à crise não mudam.';
		end if;
	else
		v_delegacao := public.exigir_membro(d.bloco_id);
		if d.status <> 'rascunho' then
			raise exception 'Depois do envio, as assinaturas não mudam.';
		end if;
	end if;
	if p_assinar then
		insert into public.assinatura (documento_id, comite_id, delegacao_id) values (d.id, d.comite_id, v_delegacao)
		on conflict do nothing;
	else
		delete from public.assinatura where documento_id = d.id and delegacao_id = v_delegacao;
	end if;
end $$;

-- A fase de ação

-- A mesa leva o projeto (enviado) ou a resposta à crise (aberta) à fase de ação, com o mínimo de
-- assinaturas das membros. A resposta à crise ganha o número aqui.
create or replace function public.aprovar_documento(p_documento uuid, p_aprovar boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	d public.documento := (select x from public.documento x where x.id = p_documento);
	v_minimo int := (public.regras(d.comite_id) ->> 'assinaturas_projeto_min')::int;
	v_crise boolean := d.tipo = 'resolucao_crise' and d.bloco_id is null;
begin
	perform public.exigir_mesa(d.comite_id);
	if v_crise and d.status <> 'rascunho' then
		raise exception 'A resposta à crise já está na fase de ação.';
	end if;
	if not v_crise and d.status <> 'enviado' then
		raise exception 'Só um documento enviado espera a mesa.';
	end if;
	if d.bloco_id is null then
		if not p_aprovar then
			raise exception 'O projeto do tópico não volta: rejeitado na votação, os working papers reabrem.' using errcode = '22023';
		end if;
		perform public.exigir_crise_aberta(d);
		if (
			select count(*) from public.assinatura a
			join public.delegacao dl on dl.id = a.delegacao_id and dl.situacao = 'membro'
			where a.documento_id = d.id
		) < v_minimo then
			if v_crise then
				raise exception 'A resposta à crise precisa de pelo menos % signatários.', v_minimo;
			end if;
			raise exception 'O projeto precisa de pelo menos % signatários.', v_minimo;
		end if;
	end if;
	update public.documento set
		status = case when p_aprovar then 'aprovado_mesa' else 'rascunho' end,
		numero = case when v_crise then coalesce(numero, (
			select coalesce(max(x.numero), 0) + 1 from public.documento x where x.comite_id = d.comite_id and x.tipo = d.tipo
		)) else numero end,
		enviado_em = case when v_crise then coalesce(enviado_em, clock_timestamp()) else enviado_em end
	where id = d.id;
end $$;

-- A fase de ação começa também quando a resposta à crise sai do rascunho.
create or replace function public.iniciar_fase_de_acao()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
	if new.tipo <> 'working_paper' and new.status = 'aprovado_mesa' and old.status in ('enviado', 'rascunho') then
		update public.estado_sessao set fase = 'acao', atualizado_em = now()
		where comite_id = new.comite_id and fase = 'debate';
	end if;
	return null;
end $$;

-- Uma resolução aprovada por tópico: vale só para o projeto (a resolução de crise não tem tópico).
create or replace function public.exigir_topico_livre(d public.documento)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
	if d.tipo = 'projeto' and d.topico is not null and exists (
		select 1 from public.documento x
		where x.comite_id = d.comite_id and x.topico = d.topico and x.tipo = 'projeto' and x.status = 'aprovado' and x.id <> d.id
	) then
		raise exception 'Este tópico já tem uma resolução aprovada.';
	end if;
end $$;

-- O fim da fase de ação: o projeto aprovado passa ao próximo tópico (apos_resolucao); o resto só
-- devolve a sala ao debate, sem mexer no tópico, no orador nem no cronômetro.
create function public.fim_da_fase_de_acao(p_comite uuid, p_tipo text, p_aprovado boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
	if p_aprovado and p_tipo = 'projeto' then
		perform public.apos_resolucao(p_comite);
	else
		update public.estado_sessao set fase = 'debate', atualizado_em = now() where comite_id = p_comite and fase = 'acao';
	end if;
end $$;

-- Rejeitada, a resposta à crise volta a rascunho (reabre para propostas); o resto fica rejeitado.
create function public.status_rejeitado(d public.documento)
returns text
language sql immutable
as $$
	select case when d.tipo = 'resolucao_crise' and d.bloco_id is null then 'rascunho' else 'rejeitado' end;
$$;

create or replace function public.aprovar_por_consenso(p_documento uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	d public.documento := (select x from public.documento x where x.id = p_documento);
begin
	perform public.exigir_mesa(d.comite_id);
	if d.tipo = 'working_paper' or d.status <> 'aprovado_mesa' then
		raise exception 'Só um projeto aprovado pela mesa é aprovado por consenso.';
	end if;
	perform public.exigir_topico_livre(d);
	update public.documento set status = 'aprovado' where id = d.id;
	perform public.fim_da_fase_de_acao(d.comite_id, d.tipo, true);
end $$;

create or replace function public.resultado_do_projeto()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
	d public.documento;
	e public.emenda;
begin
	if new.documento_id is not null then
		select * into d from public.documento where id = new.documento_id and status = 'em_votacao';
		if d.id is null then
			return null;
		end if;
		update public.documento
		set status = case when new.aprovada then 'aprovado' when not new.aprovada then public.status_rejeitado(d) else 'aprovado_mesa' end
		where id = d.id;
		if new.aprovada is not null then
			perform public.fim_da_fase_de_acao(new.comite_id, d.tipo, new.aprovada);
		end if;
	elsif new.parte_de is not null and new.aprovada is false then
		delete from public.clausula where id = any (new.parte_clausulas);
		if not exists (select 1 from public.clausula where documento_id = new.parte_de and tipo = 'operativa') then
			select * into d from public.documento where id = new.parte_de;
			update public.documento set status = public.status_rejeitado(d) where id = d.id;
			perform public.fim_da_fase_de_acao(new.comite_id, d.tipo, false);
		end if;
	elsif new.emenda_id is not null and new.aprovada is not null then
		update public.emenda set status = case when new.aprovada then 'aprovada' else 'rejeitada' end
		where id = new.emenda_id returning * into e;
		if new.aprovada then
			if e.acao = 'acrescentar' then
				insert into public.clausula (documento_id, comite_id, tipo, texto, ordem, status)
				select e.documento_id, e.comite_id, 'operativa', e.texto, coalesce(max(ordem), 0) + 1, 'acordada'
				from public.clausula where documento_id = e.documento_id;
			elsif e.acao = 'suprimir' then
				delete from public.clausula where id = e.clausula_id;
			else
				update public.clausula set texto = e.texto, versao = versao + 1, atualizado_em = clock_timestamp()
				where id = e.clausula_id;
			end if;
		end if;
	end if;
	return null;
end $$;

-- Notas de crise

-- Diretiva conjunta: a autora convida outras delegações, que assinam junto. A convidada lê a
-- diretiva e a resposta; o limite de notas esperando vale só para a autora.
create table public.nota_coautora (
	nota_id uuid not null references public.nota_crise on delete cascade,
	comite_id uuid not null,
	delegacao_id uuid not null,
	delegacao_autora_id uuid not null, -- para o aviso ao vivo chegar também à autora
	assinou_em timestamptz,
	primary key (nota_id, delegacao_id),
	foreign key (delegacao_id, comite_id) references public.delegacao (id, comite_id) on delete cascade
);
create index on public.nota_coautora (delegacao_id);
alter table public.nota_coautora enable row level security;

-- Sem RLS por dentro: as políticas de nota_crise e nota_coautora se consultam sem recursão.
create function public.sou_coautora(p_nota uuid, p_comite uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (select 1 from public.nota_coautora where nota_id = p_nota and delegacao_id = public.minha_delegacao(p_comite));
$$;

create function public.posso_ler_nota(p_nota uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (
		select 1 from public.nota_crise n
		where n.id = p_nota and (
			n.delegacao_id = public.minha_delegacao(n.comite_id)
			or public.tem_papel(n.comite_id, '{crise}')
			or public.sou_coautora(n.id, n.comite_id)
		)
	);
$$;

drop policy "a delegação vê as próprias notas; a crise do comitê vê todas" on public.nota_crise;
create policy "a delegação vê as próprias notas e as conjuntas; a crise do comitê vê todas" on public.nota_crise
	for select to authenticated
	using (
		delegacao_id = public.minha_delegacao(comite_id)
		or public.tem_papel(comite_id, '{crise}')
		or public.sou_coautora(id, comite_id)
	);
create policy "coautoras: quem lê a nota" on public.nota_coautora
	for select to authenticated using (public.posso_ler_nota(nota_id));

-- Ao vivo: a assinatura avisa a equipe, a convidada e a autora; a resposta avisa as coautoras.
create trigger transmitir after insert or update or delete on public.nota_coautora
	for each row execute function public.transmitir('crise', 'comite_id', 'delegacao', 'delegacao_id', 'delegacao', 'delegacao_autora_id');

create function public.avisar_coautoras()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
	v_delegacao uuid;
begin
	for v_delegacao in select delegacao_id from public.nota_coautora where nota_id = new.id loop
		perform realtime.send(jsonb_build_object('tabela', 'nota_crise'), 'mudou', 'delegacao:' || v_delegacao, true);
	end loop;
	return null;
end $$;
create trigger avisar_coautoras after update on public.nota_crise
	for each row execute function public.avisar_coautoras();

-- Envia uma nota ou diretiva (a versão do passo 08, com as coautoras da diretiva).
drop function public.enviar_nota(uuid, uuid, text, text, text);
create function public.enviar_nota(p_id uuid, p_comite uuid, p_tipo text, p_titulo text, p_texto text, p_coautoras uuid[] default '{}')
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	v_delegacao uuid := public.minha_delegacao(p_comite);
	v_limite int;
begin
	if v_delegacao is null then
		raise exception 'Só delegados do comitê enviam notas de crise.' using errcode = '42501';
	end if;
	if not (select crise_ligada from public.comite where id = p_comite) then
		raise exception 'Este comitê não tem crise.';
	end if;
	perform 1 from public.delegacao where id = v_delegacao for update;
	if exists (select 1 from public.nota_crise where id = p_id) then
		return; -- já recebida
	end if;
	if coalesce(array_length(p_coautoras, 1), 0) > 0 then
		if p_tipo <> 'diretiva' then
			raise exception 'Só a diretiva pode ser conjunta.' using errcode = '22023';
		end if;
		if exists (
			select 1 from unnest(p_coautoras) x
			where x = v_delegacao or not exists (select 1 from public.delegacao d where d.id = x and d.comite_id = p_comite)
		) then
			raise exception 'As coautoras precisam ser outras delegações do comitê.' using errcode = '22023';
		end if;
	end if;
	v_limite := (public.regras(p_comite) ->> 'limite_notas_pendentes')::int;
	if (
		select count(*) from public.nota_crise
		where delegacao_id = v_delegacao and status in ('pendente', 'em_analise')
	) >= v_limite then
		raise exception 'Sua delegação já tem % notas esperando resposta. Aguarde uma resposta para enviar outra.', v_limite;
	end if;
	insert into public.nota_crise (id, comite_id, delegacao_id, autor_id, tipo, titulo, texto)
	values (p_id, p_comite, v_delegacao, auth.uid(), p_tipo, trim(p_titulo), trim(p_texto));
	insert into public.nota_coautora (nota_id, comite_id, delegacao_id, delegacao_autora_id)
	select distinct p_id, p_comite, x, v_delegacao from unnest(coalesce(p_coautoras, '{}')) x;
end $$;

-- A convidada assina a diretiva enquanto ela espera resposta.
create function public.assinar_diretiva(p_nota uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	n public.nota_crise := (select x from public.nota_crise x where x.id = p_nota);
begin
	if n.id is null or not public.sou_coautora(n.id, n.comite_id) then
		raise exception 'Esta diretiva não convidou a sua delegação.' using errcode = '42501';
	end if;
	if n.status not in ('pendente', 'em_analise') then
		raise exception 'A crise já respondeu esta diretiva.' using errcode = '22023';
	end if;
	update public.nota_coautora set assinou_em = clock_timestamp()
	where nota_id = n.id and delegacao_id = public.minha_delegacao(n.comite_id) and assinou_em is null;
end $$;

-- "Pede ajuste" reabre a mesma nota: a autora corrige e reenvia. Ela volta ao fim da fila, com a
-- resposta anterior como contexto; as coautoras assinam de novo, porque o texto mudou.
create function public.reenviar_nota(p_id uuid, p_titulo text, p_texto text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
	n public.nota_crise := (select x from public.nota_crise x where x.id = p_id);
	v_delegacao uuid := public.minha_delegacao(n.comite_id);
	v_limite int := (public.regras(n.comite_id) ->> 'limite_notas_pendentes')::int;
begin
	if n.id is null or v_delegacao is distinct from n.delegacao_id then
		raise exception 'Só a delegação que escreveu a nota a reenvia.' using errcode = '42501';
	end if;
	perform 1 from public.delegacao where id = v_delegacao for update;
	if (select status from public.nota_crise where id = p_id) <> 'pede_ajuste' then
		raise exception 'Só uma nota com pedido de ajuste volta à fila.' using errcode = '22023';
	end if;
	if (
		select count(*) from public.nota_crise
		where delegacao_id = v_delegacao and status in ('pendente', 'em_analise')
	) >= v_limite then
		raise exception 'Sua delegação já tem % notas esperando resposta. Aguarde uma resposta para enviar outra.', v_limite;
	end if;
	update public.nota_crise set
		titulo = trim(p_titulo), texto = trim(p_texto), status = 'pendente', responsavel_id = null,
		criado_em = clock_timestamp() -- ponytail: o fim da fila; guardar a primeira data se a métrica pedir
	where id = p_id;
	update public.nota_coautora set assinou_em = null where nota_id = p_id;
end $$;

-- A coautora também vê a posição da diretiva na fila.
create or replace function public.posicao_na_fila(p_id uuid)
returns int
language sql stable security definer set search_path = ''
as $$
	select (
		select count(*)::int + 1 from public.nota_crise o
		where o.comite_id = n.comite_id and o.status = 'pendente' and o.criado_em < n.criado_em
	)
	from public.nota_crise n
	where n.id = p_id
		and n.status = 'pendente'
		and (
			n.delegacao_id = public.minha_delegacao(n.comite_id)
			or public.tem_papel(n.comite_id, '{crise}')
			or public.sou_coautora(n.id, n.comite_id)
		);
$$;

-- O push da resposta vai também às coautoras que assinaram, e a chave leva a hora da resposta:
-- a resposta depois de um ajuste também chega.
create or replace function public.push_a_enviar_ate_o_passo_34(p_tipo text, p_id uuid)
returns table (endpoint text, p256dh text, auth text, titulo text, corpo text, url text)
language plpgsql
security definer
set search_path = ''
as $$
declare
	v_aviso public.aviso;
	v_nota public.nota_crise;
	v_sigla text;
	v_evento uuid;
begin
	if p_tipo = 'aviso' then
		select * into v_aviso from public.aviso where id = p_id;
		if not found then return; end if;
	elsif p_tipo = 'nota' then
		select * into v_nota from public.nota_crise where id = p_id;
		if not found or v_nota.status in ('pendente', 'em_analise') then return; end if;
		select c.sigla, c.evento_id into v_sigla, v_evento from public.comite c where c.id = v_nota.comite_id;
	else
		raise exception 'Tipo de notificação desconhecido.' using errcode = '22023';
	end if;

	insert into public.push_enviado (chave)
	values (p_tipo || ':' || p_id || case when p_tipo = 'nota' then ':' || coalesce(v_nota.respondida_em::text, '') else '' end)
	on conflict do nothing;
	if not found then return; end if;

	if p_tipo = 'aviso' then
		return query
		select a.endpoint, a.p256dh, a.auth,
			case when public.idioma_da_pessoa(a.pessoa_id, v_aviso.evento_id) = 'en'
				then 'Notice from the organisers' else 'Aviso da organização' end,
			left(v_aviso.texto, 200),
			'/avisos'
		from public.assinatura_push a
		where a.pessoa_id is distinct from v_aviso.autor_id
			and exists (
				select 1 from public.participacao pa
				where pa.pessoa_id = a.pessoa_id and pa.evento_id = v_aviso.evento_id
					and (v_aviso.comite_id is null or pa.comite_id = v_aviso.comite_id or pa.comite_id is null)
			);
	else
		-- Só o título da nota: a resposta pode aparecer na tela bloqueada.
		return query
		select a.endpoint, a.p256dh, a.auth,
			case when public.idioma_da_pessoa(a.pessoa_id, v_evento) = 'en'
				then 'The crisis team answered your note' else 'A crise respondeu à sua nota' end,
			v_nota.titulo,
			'/comite/' || v_sigla || '/crise'
		from public.assinatura_push a
		where exists (
			select 1 from public.participacao pa
			where pa.pessoa_id = a.pessoa_id and (
				pa.delegacao_id = v_nota.delegacao_id
				or pa.delegacao_id in (select delegacao_id from public.nota_coautora where nota_id = p_id and assinou_em is not null)
			)
		);
	end if;
end $$;

-- Permissões

revoke execute on function
	public.resposta_a_crise(), public.exigir_crise_aberta(public.documento), public.fim_da_fase_de_acao(uuid, text, boolean),
	public.status_rejeitado(public.documento), public.avisar_coautoras()
from public, anon, authenticated;
revoke execute on function
	public.sou_coautora(uuid, uuid), public.posso_ler_nota(uuid),
	public.enviar_nota(uuid, uuid, text, text, text, uuid[]), public.assinar_diretiva(uuid), public.reenviar_nota(uuid, text, text)
from public, anon;
grant execute on function
	public.sou_coautora(uuid, uuid), public.posso_ler_nota(uuid),
	public.enviar_nota(uuid, uuid, text, text, text, uuid[]), public.assinar_diretiva(uuid), public.reenviar_nota(uuid, text, text)
to authenticated;
