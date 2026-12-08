import { eventoDaSecretaria } from '#lib/secretaria.ts';
import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:dados');
	const evento = eventoDaSecretaria((await parent()).participacoes);
	const [dados, pedidos, pesquisa, credenciais] = await Promise.all([
		supabase.from('evento').select('nome, ano, termina_em').eq('id', evento).single(),
		supabase.from('pedido_exclusao').select('id, pessoa_id, nome, criado_em').is('atendido_em', null).order('criado_em'),
		supabase.from('pesquisa_resposta').select('papel, nota, respostas').eq('evento_id', evento),
		// ponytail: as 1000 operações mais recentes bastam para os 20 últimos lotes.
		supabase
			.from('registro')
			.select('acao, detalhe, em, pessoa(nome)')
			.eq('evento_id', evento)
			.in('acao', ['emitir_cracha', 'emitir_codigo', 'revogar_credencial'])
			.order('em', { ascending: false })
			.limit(1000)
	]);
	for (const r of [dados, pedidos, pesquisa, credenciais]) if (r.error) throw r.error;
	return {
		evento,
		nomeEvento: `${dados.data!.nome} ${dados.data!.ano}`,
		terminaEm: dados.data!.termina_em,
		pedidos: pedidos.data!,
		pesquisa: pesquisa.data!,
		credenciais: credenciais.data!
	};
};
