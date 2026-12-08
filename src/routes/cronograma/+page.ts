import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:cronograma');
	const { participacoes, duasEtapas } = await parent();

	const [itens, comites] = await Promise.all([
		supabase.from('cronograma_item').select('id, titulo, local, inicio, fim, comite_id, tipo').order('inicio'),
		supabase.from('comite').select('id, sigla').order('sigla')
	]);
	if (itens.error) throw itens.error;
	if (comites.error) throw comites.error;

	// Passo 74: a secretaria edita o cronograma com a sessão confirmada pelo código do aplicativo.
	const secretaria = participacoes.find((p) => p.papel === 'secretaria');
	return {
		itens: itens.data,
		comites: comites.data,
		eventoDaSecretaria: (duasEtapas && secretaria?.evento_id) || null,
		pedirDuasEtapas: !!secretaria && !duasEtapas
	};
};
