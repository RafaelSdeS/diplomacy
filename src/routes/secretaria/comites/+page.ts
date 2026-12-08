import { eventoDaSecretaria } from '#lib/secretaria.ts';
import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

// Passo 71: a secretaria monta a edição (comitês, tópicos, países e a mesa).
export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:comites');
	const evento = eventoDaSecretaria((await parent()).participacoes);
	const [comites, delegacoes, participacoes, convites, resumo, fim] = await Promise.all([
		supabase
			.from('comite')
			.select('id, sigla, nome, nome_oficial, idioma, crise_ligada, tecnologia_restrita, topicos')
			.eq('evento_id', evento)
			.order('sigla'),
		supabase
			.from('delegacao')
			.select('id, comite_id, nome, nome_oficial, bandeira, situacao, vagas, comite!inner(evento_id)')
			.eq('comite.evento_id', evento)
			.order('nome'),
		supabase.from('participacao').select('papel, comite_id, delegacao_id, pessoa(nome)').eq('evento_id', evento).not('comite_id', 'is', null),
		// ponytail: sem paginar, até 1000 convites com comitê (o UFRGSMUN tem uns 300).
		supabase.from('convite').select('email, nome, papel, comite_id, delegacao_id').eq('evento_id', evento).not('comite_id', 'is', null),
		supabase.rpc('resumo_dos_comites', { p_evento: evento }),
		supabase.from('evento').select('termina_em').eq('id', evento).single()
	]);
	for (const resposta of [comites, delegacoes, participacoes, convites, resumo, fim]) {
		if (resposta.error) throw resposta.error;
	}
	return {
		evento,
		comites: comites.data ?? [],
		delegacoes: delegacoes.data ?? [],
		participacoes: participacoes.data ?? [],
		convites: convites.data ?? [],
		resumo: resumo.data ?? [],
		terminaEm: fim.data?.termina_em ?? null
	};
};
