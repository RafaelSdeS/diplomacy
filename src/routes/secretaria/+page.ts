import type { SalaDeControle } from '#lib/sala-de-controle.ts';
import { TABELAS_SALA } from '#lib/sala-de-controle.ts';
import { eventoDaSecretaria } from '#lib/secretaria.ts';
import { supabase } from '#lib/supabase.ts';
import { lerAoVivo } from '#lib/tempo-real.ts';
import type { PageLoad } from './$types';

// Passo 73: a sala de controle. Uma consulta só com todos os comitês, relida a cada aviso do
// tempo real; o cronograma não transmite mudanças e só se relê ao abrir a tela.
export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:sala');
	const evento = eventoDaSecretaria((await parent()).participacoes);
	const [sala, cronograma] = await Promise.all([
		lerAoVivo(`sala:${evento}`, TABELAS_SALA, () => supabase.rpc('sala_de_controle', { p_evento: evento })),
		lerAoVivo(`sala-cronograma:${evento}`, ['cronograma_item'], () =>
			supabase.from('cronograma_item').select('id, titulo, local, inicio, fim, comite_id').eq('evento_id', evento).order('inicio')
		)
	]);
	if (sala.error) throw sala.error;
	if (cronograma.error) throw cronograma.error;
	return { evento, sala: sala.data as unknown as SalaDeControle, cronograma: cronograma.data };
};
