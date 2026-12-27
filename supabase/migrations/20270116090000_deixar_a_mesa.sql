-- Passo 100: a secretaria que atua como mesa de um comitê pode deixar a mesa sem sair do app.
-- Apagar uma participação encerra todas as sessões da pessoa (passo 44). A exceção é uma só:
-- a própria pessoa sai da mesa e continua secretaria do evento (com a sessão em duas etapas,
-- que eh_secretaria já exige). A mesa removida por outra pessoa perde a sessão, como antes.
create or replace function public.encerrar_sessoes_da_participacao()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
	-- Quem deixa a mesa deixa também o lugar da delegação que representava (passo 31).
	if old.papel = 'mesa' then
		delete from public.representacao where comite_id = old.comite_id and pessoa_id = old.pessoa_id;
		if old.pessoa_id = auth.uid() and public.eh_secretaria(old.evento_id) then
			return null;
		end if;
	end if;
	delete from public.assinatura_push where pessoa_id = old.pessoa_id;
	perform public.encerrar_sessoes(old.pessoa_id);
	return null;
end $$;
