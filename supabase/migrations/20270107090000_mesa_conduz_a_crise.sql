-- Passo 70: a mesa conduz a crise. No UFRGSMUN quem cria e conduz a crise é a mesa do comitê;
-- o papel "crise" sai. A secretaria pode tudo em qualquer comitê do evento. A mesa pode deixar
-- crises prontas e lançá-las com um toque.

-- Dados: quem era da crise passa a ser da mesa. Quem já é mesa do mesmo comitê perde só a linha
-- da crise (a chave única recusaria a troca); apagar uma participação encerra as sessões da pessoa.
delete from public.participacao c
where c.papel = 'crise' and exists (
	select 1 from public.participacao m
	where m.pessoa_id = c.pessoa_id and m.evento_id = c.evento_id and m.comite_id = c.comite_id and m.papel = 'mesa'
);
update public.participacao set papel = 'mesa' where papel = 'crise';
delete from public.convite c
where c.papel = 'crise' and exists (
	select 1 from public.convite m
	where m.email = c.email and m.evento_id = c.evento_id and m.comite_id = c.comite_id and m.papel = 'mesa'
);
update public.convite set papel = 'mesa' where papel = 'crise';

-- O valor fica no enum (o Postgres não remove valor de enum sem recriar o tipo); a trava o recusa.
alter table public.participacao add constraint participacao_sem_crise check (papel <> 'crise');
alter table public.convite add constraint convite_sem_crise check (papel <> 'crise');

-- Regras: lançar, assumir, responder, publicar e encerrar passam todos por aqui.
create or replace function public.exigir_crise(p_comite uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
	if p_comite is null or not public.tem_papel(p_comite, '{mesa,secretaria}') then
		raise exception 'Só a mesa do comitê pode fazer isso.' using errcode = '42501';
	end if;
end $$;

create or replace function public.assumir_nota(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
	perform public.exigir_crise((select comite_id from public.nota_crise where id = p_id));
	update public.nota_crise set responsavel_id = auth.uid(), status = 'em_analise'
	where id = p_id and responsavel_id is null and status = 'pendente';
	if not found then
		raise exception 'Outra pessoa da mesa já assumiu esta nota.';
	end if;
end $$;

create or replace function public.posso_ler_nota(p_nota uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
	select exists (
		select 1 from public.nota_crise n
		where n.id = p_nota and (
			n.delegacao_id = public.minha_delegacao(n.comite_id)
			or public.tem_papel(n.comite_id, '{mesa,secretaria}')
			or public.sou_coautora(n.id, n.comite_id)
		)
	);
$$;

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
			or public.tem_papel(n.comite_id, '{mesa,secretaria}')
			or public.sou_coautora(n.id, n.comite_id)
		);
$$;

drop policy "a delegação vê as próprias notas e as conjuntas; a crise do comitê vê todas" on public.nota_crise;
create policy "a delegação vê as próprias notas e as conjuntas; a mesa do comitê vê todas" on public.nota_crise
	for select to authenticated
	using (
		delegacao_id = public.minha_delegacao(comite_id)
		or public.tem_papel(comite_id, '{mesa,secretaria}')
		or public.sou_coautora(id, comite_id)
	);

-- Tempo real: o canal crise:<comitê> sai. As notas vão para mesa:<comitê>; os incidentes já
-- chegam pelo comite:<comitê>, que a mesa ouve.
drop trigger transmitir on public.nota_crise;
create trigger transmitir after insert or update or delete on public.nota_crise
	for each row execute function public.transmitir('mesa', 'comite_id', 'delegacao', 'delegacao_id');
drop trigger transmitir on public.nota_coautora;
create trigger transmitir after insert or update or delete on public.nota_coautora
	for each row execute function public.transmitir('mesa', 'comite_id', 'delegacao', 'delegacao_id', 'delegacao', 'delegacao_autora_id');
drop trigger transmitir on public.incidente_comite;
create trigger transmitir after insert or update or delete on public.incidente_comite
	for each row execute function public.transmitir('comite', 'comite_id');
drop trigger transmitir on public.incidente_efeito;
create trigger transmitir after insert or update or delete on public.incidente_efeito
	for each row execute function public.transmitir('comite', 'comite_id');
-- A conversa "interno" (mesa com a crise) fica no banco sem uso: nenhuma tela cria novas.
drop trigger transmitir on public.mensagem;
create trigger transmitir after insert or update or delete on public.mensagem
	for each row execute function public.transmitir(
		'delegacao', 'de_delegacao_id', 'delegacao', 'para_delegacao_id', 'mesa', 'comite_id', 'bloco', 'bloco_id'
	);

create or replace function public.pode_ouvir(p_topico text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
	v_tipo text := split_part(p_topico, ':', 1);
	v_id uuid;
begin
	if split_part(p_topico, ':', 3) <> '' then
		return false;
	end if;
	begin
		v_id := split_part(p_topico, ':', 2)::uuid;
	exception when invalid_text_representation then
		return false;
	end;
	return case v_tipo
		when 'comite' then public.participa_do_comite(v_id)
		when 'mesa' then public.tem_papel(v_id, '{mesa,secretaria}')
		when 'delegacao' then exists (
			select 1 from public.participacao where pessoa_id = auth.uid() and delegacao_id = v_id
		)
		when 'bloco' then public.sou_do_bloco(v_id)
		when 'documento' then public.pode_ver_documento(v_id)
		when 'evento' then public.eh_participante(v_id)
		when 'edicao' then public.tem_papel((select comite_id from public.documento_mesa where id = v_id), '{mesa,secretaria}')
		else false
	end;
end $$;

-- Crises preparadas: a mesa escreve antes e lança com um toque. Os efeitos têm o formato de
-- lancar_incidente ([{delegacao_id, texto, minutos?}]) e são conferidos no lançamento.
create table public.crise_preparada (
	id uuid primary key default gen_random_uuid(),
	comite_id uuid not null references public.comite on delete cascade,
	titulo text not null check (char_length(trim(titulo)) between 1 and 120),
	texto text not null check (char_length(trim(texto)) between 1 and 3000),
	minutos int not null check (minutos between 1 and 240),
	efeitos jsonb not null default '[]' check (jsonb_typeof(efeitos) = 'array'),
	autor_id uuid default auth.uid() references public.pessoa on delete set null,
	criado_em timestamptz not null default now()
);
create index on public.crise_preparada (comite_id);
alter table public.crise_preparada enable row level security;

create policy "preparadas: a mesa e a secretaria leem" on public.crise_preparada
	for select to authenticated using (public.tem_papel(comite_id, '{mesa,secretaria}'));
create policy "preparadas: a mesa e a secretaria escrevem" on public.crise_preparada
	for insert to authenticated with check (public.tem_papel(comite_id, '{mesa,secretaria}'));
create policy "preparadas: a mesa e a secretaria editam" on public.crise_preparada
	for update to authenticated
	using (public.tem_papel(comite_id, '{mesa,secretaria}'))
	with check (public.tem_papel(comite_id, '{mesa,secretaria}'));
create policy "preparadas: a mesa e a secretaria apagam" on public.crise_preparada
	for delete to authenticated using (public.tem_papel(comite_id, '{mesa,secretaria}'));

-- A outra pessoa da mesa vê a preparada aparecer sem recarregar.
create trigger transmitir after insert or update or delete on public.crise_preparada
	for each row execute function public.transmitir('mesa', 'comite_id');

-- Lança a preparada e a apaga. A permissão vem de exigir_crise, dentro de lancar_incidente.
create function public.lancar_crise_preparada(p_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
	p public.crise_preparada;
	v_id uuid;
begin
	select * into p from public.crise_preparada where id = p_id for update;
	if p.id is null then
		raise exception 'Crise preparada não encontrada.' using errcode = 'P0002';
	end if;
	v_id := public.lancar_incidente(array[p.comite_id], p.titulo, p.texto, p.minutos, p.efeitos);
	delete from public.crise_preparada where id = p_id;
	return v_id;
end $$;
revoke execute on function public.lancar_crise_preparada(uuid) from public, anon;
grant execute on function public.lancar_crise_preparada(uuid) to authenticated;

-- O menu precisa saber se o comitê tem crise ligada.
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
	c.crise_ligada
from public.participacao pa
join public.evento e on e.id = pa.evento_id
left join public.comite c on c.id = pa.comite_id
left join public.delegacao d on d.id = pa.delegacao_id
where pa.pessoa_id = auth.uid();
