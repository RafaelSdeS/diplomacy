-- Passo 96: quem propõe já apoia, também nas moções. Nos documentos e na agenda é assim desde o
-- passo 66; faltavam o voto na moção que vai a voto e a assinatura do pedido de não-confiança.

-- A votação de uma moção abre com o voto a favor de quem a pediu, se essa delegação pode votar (as
-- mesmas condições de `validar_voto`; a moção é procedimental, e a observadora também vota). Como
-- qualquer voto, só a mesa o corrige (`registrar_voto`).
create function public.votar_a_propria_mocao()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
	insert into public.voto (votacao_id, comite_id, delegacao_id, escolha)
	select new.id, new.comite_id, d.id, 'a_favor'
	from public.ponto_mocao p
	join public.delegacao d on d.id = p.delegacao_id
	join public.presenca c on c.delegacao_id = d.id and c.sessao_id = new.sessao_id
	where p.id = new.ponto_mocao_id and d.situacao <> 'suspensa' and not public.delegacao_sem_voz(d.id);
	return null;
end $$;
create trigger votar_a_propria_mocao after insert on public.votacao
	for each row when (new.ponto_mocao_id is not null) execute function public.votar_a_propria_mocao();

-- O pedido de não-confiança nasce com a assinatura de quem pede.
create function public.assinar_a_propria_mocao()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
	insert into public.assinatura_mocao (ponto_mocao_id, comite_id, delegacao_id)
	values (new.id, new.comite_id, new.delegacao_id);
	return null;
end $$;
create trigger assinar_a_propria_mocao after insert on public.ponto_mocao
	for each row when (new.tipo = 'voto_desconfianca') execute function public.assinar_a_propria_mocao();
insert into public.assinatura_mocao (ponto_mocao_id, comite_id, delegacao_id)
select id, comite_id, delegacao_id from public.ponto_mocao where tipo = 'voto_desconfianca' and status = 'aberto'
on conflict do nothing;

revoke execute on function public.votar_a_propria_mocao(), public.assinar_a_propria_mocao() from public, anon, authenticated;

-- Passo 94: em português é sempre "mesa". As três mensagens que ainda diziam "bureau", sem repetir
-- aqui o corpo das funções.
do $$
declare
	r record;
begin
	for r in
		select * from (values
			('public.exigir_julgamento_do_bureau()'::regprocedure, 'O bureau ainda não aprovou este pedido.', 'A mesa ainda não aprovou este pedido.'),
			('public.liberar_agenda(uuid)', 'Libera-se a agenda do bureau.', 'Só a agenda da mesa é liberada.'),
			('public.propor_alteracao_agenda(uuid, text, uuid, text, uuid, boolean, text)', 'Altera-se a agenda do bureau, depois de liberada.', 'As propostas são para a agenda da mesa, depois de liberada.')
		) as x (funcao, antes, depois)
	loop
		execute replace(pg_get_functiondef(r.funcao), r.antes, r.depois);
	end loop;
end $$;
