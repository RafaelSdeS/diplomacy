import { eventoDaSecretaria } from '#lib/secretaria.ts';
import { supabase, todasAsLinhas } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent }) => {
	const evento = eventoDaSecretaria((await parent()).participacoes);
	const [comites, delegacoes, convites] = await Promise.all([
		supabase.from('comite').select('id, sigla, nome').eq('evento_id', evento).order('sigla'),
		// Passo 72: os países com as vagas livres, para a distribuição.
		supabase.rpc('vagas_das_delegacoes', { p_evento: evento }),
		// Todas as páginas: a API devolve no máximo 1000 linhas, e um convite que não volta
		// seria criado de novo.
		todasAsLinhas((de, ate) => supabase.from('convite').select('email, papel, comite_id').eq('evento_id', evento).order('id').range(de, ate))
	]);
	for (const r of [comites, delegacoes]) if (r.error) throw r.error;
	return {
		evento,
		comites: comites.data!,
		delegacoes: delegacoes.data!,
		existentes: new Set(convites.map((c) => `${c.email.toLowerCase()}|${c.papel}|${c.comite_id ?? ''}`))
	};
};
