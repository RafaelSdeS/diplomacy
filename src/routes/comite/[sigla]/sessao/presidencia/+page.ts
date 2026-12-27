import { carregarIncidentes, carregarPreparadas } from '#lib/crise.ts';
import { acompanha, ehDaMesa } from '#lib/papeis.ts';
import { carregarOrdem, carregarTextoEmDebate } from '#lib/ordem.ts';
import { carregarSessao, ultimaSessao } from '#lib/sessao.ts';
import { supabase } from '#lib/supabase.ts';
import { lerAoVivo } from '#lib/tempo-real.ts';
import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:sessao-ao-vivo');
	const { comite, participacoes } = await parent();
	// Passo 70: a mesa lança a crise daqui e vê as notas esperando resposta.
	const conduzCrise = comite.crise_ligada && ehDaMesa(participacoes, comite.id);
	const [sessao, projetos, incidentes, crise, ordem] = await Promise.all([
		carregarSessao(comite.id),
		// Os projetos que a mesa aprovou: esperam o consenso ou a votação.
		lerAoVivo(`projetos:${comite.id}`, ['documento'], () =>
			supabase
				.from('documento')
				.select('id, tipo, numero, titulo, status, aprovacao')
				.eq('comite_id', comite.id)
				.neq('tipo', 'working_paper')
				.in('status', ['aprovado_mesa', 'em_votacao', 'aprovado', 'rejeitado'])
				.order('numero')
		),
		carregarIncidentes(comite.id),
		conduzCrise ? carregarCrise(comite.id) : null,
		// Passo 80: o texto do tópico em debate, para a mesa que é só bureau.
		carregarOrdem(comite.id)
	]);
	if (projetos.error) throw projetos.error;
	// Passo 100: o Painel é de quem conduz; a secretaria que só acompanha fica na Sessão.
	if (!sessao.podePresidir && !ehDaMesa(participacoes, comite.id) && acompanha(participacoes, comite.id)) redirect(307, `/comite/${comite.sigla}/sessao`);
	// Divisão da questão: as operativas dos projetos em votação (as emendas saíram no passo 63).
	const emVotacao = projetos.data.filter((p) => p.status === 'em_votacao').map((p) => p.id);
	const operativas = await (
		// Na divisão da questão, uma parte rejeitada apaga cláusulas: muda com a votação.
		lerAoVivo(`operativas:${emVotacao.join(',')}`, ['documento', 'votacao'], () =>
			supabase.from('clausula').select('id, documento_id, texto').in('documento_id', emVotacao).eq('tipo', 'operativa').order('ordem')
		)
	);
	if (operativas.error) throw operativas.error;
	// Sem sessão aberta, o painel mostra o resumo da última.
	const resumo = sessao.estado ? null : await lerAoVivo(`resumo:${comite.id}`, ['estado_sessao'], () => ultimaSessao(comite.id));
	const texto = await carregarTextoEmDebate(ordem, sessao.estado?.topico_atual, sessao.delegacoes.length);
	return { ...sessao, projetos: projetos.data, operativas: operativas.data, resumo, incidentes, crise, ordem, texto };
};

async function carregarCrise(comiteId: string) {
	const [preparadas, notas] = await Promise.all([
		carregarPreparadas(comiteId),
		lerAoVivo(`notas-esperando:${comiteId}`, ['nota_crise'], () =>
			supabase.from('nota_crise').select('status, criado_em').eq('comite_id', comiteId).eq('status', 'pendente')
		)
	]);
	if (notas.error) throw notas.error;
	return { preparadas, notas: notas.data };
}
