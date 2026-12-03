-- Passo 73: a sala de controle da secretaria. Todos os comitês do evento numa leitura só:
-- a sessão, a votação aberta, a crise em curso, as notas esperando, a presença e os
-- documentos enviados à mesa. A tela relê tudo a cada aviso do tempo real.
create function public.sala_de_controle(p_evento uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
	if not public.eh_secretaria(p_evento) then
		raise exception 'Só a secretaria do evento vê a sala de controle.' using errcode = '42501';
	end if;
	return jsonb_build_object(
		-- O dia do check-in é o de São Paulo, como na tela de check-in.
		'checkins_hoje', (
			select count(*) from public.checkin
			where evento_id = p_evento and dia = (now() at time zone 'America/Sao_Paulo')::date
		),
		'comites', coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', c.id,
				'sigla', c.sigla,
				'nome', c.nome,
				'crise_ligada', c.crise_ligada,
				-- Sem sessão aberta, numero e presidencia vêm nulos; a fase vale para o comitê.
				'numero', s.numero,
				'fase', coalesce(e.fase::text, 'plenaria'),
				'etapa_plenaria', e.etapa_plenaria,
				'topico_atual', e.topico_atual,
				'topico', c.topicos[e.topico_atual],
				'mesa_assumiu', coalesce(e.mesa_assumiu, false),
				'motivo_mesa', e.motivo_mesa,
				'orador', (select jsonb_build_object('id', d.id, 'nome', d.nome, 'bandeira', d.bandeira)
					from public.delegacao d where d.id = e.orador_delegacao_id),
				'presidencia', (select jsonb_build_object('id', d.id, 'nome', d.nome, 'bandeira', d.bandeira)
					from public.delegacao d where d.id = s.presidencia_delegacao_id),
				-- A regra daVezAusente da presidência: há chamada e a delegação da vez não está nela.
				'presidencia_ausente', s.presidencia_delegacao_id is not null
					and exists (select 1 from public.presenca p where p.sessao_id = s.id)
					and not exists (select 1 from public.presenca p where p.sessao_id = s.id and p.delegacao_id = s.presidencia_delegacao_id),
				'votacao', (select v.objeto from public.votacao v
					where v.comite_id = c.id and v.aberta order by v.criado_em desc limit 1),
				-- A crise de prazo mais curto: se alguma esgotou, é ela.
				'crise', (select jsonb_build_object('titulo', i.titulo, 'prazo', i.prazo)
					from public.incidente_comite ic join public.incidente_crise i on i.id = ic.incidente_id
					where ic.comite_id = c.id and ic.encerrado_em is null order by i.prazo limit 1),
				'notas', (select count(*) from public.nota_crise n where n.comite_id = c.id and n.status = 'pendente'),
				'nota_mais_antiga', (select min(n.criado_em) from public.nota_crise n where n.comite_id = c.id and n.status = 'pendente'),
				-- A presença da sessão aberta, ou da última (a aberta é sempre a de maior número).
				'presentes', (select count(*) from public.presenca p
					where p.sessao_id = (select x.id from public.sessao x where x.comite_id = c.id order by x.numero desc limit 1)),
				'delegacoes', (select count(*) from public.delegacao d where d.comite_id = c.id and d.situacao <> 'suspensa'),
				'enviados', (select count(*) from public.documento doc where doc.comite_id = c.id and doc.status = 'enviado')
			) order by c.sigla)
			from public.comite c
			left join public.estado_sessao e on e.comite_id = c.id
			left join public.sessao s on s.id = e.sessao_id
			where c.evento_id = p_evento
		), '[]'::jsonb)
	);
end $$;

revoke execute on function public.sala_de_controle(uuid) from public, anon;
grant execute on function public.sala_de_controle(uuid) to authenticated;

-- Ao vivo: um canal só para a sala, `secretaria:<evento>`, em vez de dois por comitê (com 40
-- comitês seriam 80 canais, perto do limite de 100 por cliente do Realtime). As seis tabelas
-- que a sala lê avisam também esse canal; o resto dos gatilhos fica como estava.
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
		when 'secretaria' then public.eh_secretaria(v_id)
		else false
	end;
end $$;

drop trigger transmitir on public.estado_sessao;
create trigger transmitir after insert or update or delete on public.estado_sessao
	for each row execute function public.transmitir('comite', 'comite_id', 'secretaria', '$evento');
drop trigger transmitir on public.presenca;
create trigger transmitir after insert or update or delete on public.presenca
	for each row execute function public.transmitir('comite', 'comite_id', 'secretaria', '$evento');
drop trigger transmitir on public.votacao;
create trigger transmitir after insert or update or delete on public.votacao
	for each row execute function public.transmitir('comite', 'comite_id', 'secretaria', '$evento');
drop trigger transmitir on public.documento;
create trigger transmitir after insert or update or delete on public.documento
	for each row execute function public.transmitir('comite', 'comite_id', 'documento', 'id', 'secretaria', '$evento');
drop trigger transmitir on public.incidente_comite;
create trigger transmitir after insert or update or delete on public.incidente_comite
	for each row execute function public.transmitir('comite', 'comite_id', 'secretaria', 'evento_id');
drop trigger transmitir on public.nota_crise;
create trigger transmitir after insert or update or delete on public.nota_crise
	for each row execute function public.transmitir('mesa', 'comite_id', 'delegacao', 'delegacao_id', 'secretaria', '$evento');
