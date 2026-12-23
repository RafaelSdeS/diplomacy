import { t } from './i18n.svelte.ts';
import { ESCOLHAS, type Escolha } from './votacao.ts';

// Passo 78: a situação da delegação na sessão, numa frase ("e eu?"), igual na Sessão e na Agora.
// A ordem é a da urgência: o que só ela pode fazer agora vem antes do que ela espera.
export type Situacao = {
	/** `vez`: a palavra é dela; `agir`: algo a fazer agora; `espera`: já fez; `calmo`: nada urgente. */
	tom: 'vez' | 'agir' | 'espera' | 'calmo';
	texto: string;
	detalhe?: string;
};

export type DadosDaSituacao = {
	/** O motivo, quando a crise deixou a delegação sem voz. */
	impedida?: string | null;
	/** Fora da chamada; `avisou` depois do "Cheguei". */
	ausente?: 'sem-aviso' | 'avisou' | null;
	/** A votação aberta: se ela pode votar, o voto dado e se a moção é dela (passo 96: o voto entrou sozinho). */
	votacao?: { pode: boolean; voto?: Escolha; propria?: boolean } | null;
	comAPalavra?: boolean;
	/** A moção com a lista especial aberta, em que ela ainda pode se inscrever. */
	listaAberta?: string | null;
	pausa?: boolean;
	/** A posição entre quem ainda vai falar: 1 é a próxima; 0, fora da lista. */
	vez?: number;
	placa?: boolean;
	/** Tecnologia restrita: a mesa registra tudo, e a delegação só acompanha. */
	restrita?: boolean;
	preside?: boolean;
	fase: string;
	/** O momento do comitê (`momentoDoComite`): o nome curto e o que se faz nele. */
	noComite: { etapa: string; agora: string };
};

export function situacaoDaDelegacao(d: DadosDaSituacao): Situacao {
	if (d.impedida) return { tom: 'agir', texto: t('Sua delegação está impedida pela crise: {motivo}', { motivo: d.impedida }) };
	if (d.votacao?.pode && !d.votacao.voto) return { tom: 'agir', texto: t('Vote agora') };
	if (d.comAPalavra) return { tom: 'vez', texto: t('A palavra é sua') };
	if (d.ausente === 'avisou') return { tom: 'espera', texto: t('Aguardando a mesa confirmar a presença.') };
	if (d.ausente)
		return {
			tom: 'agir',
			texto: t('Sua delegação está ausente na chamada'),
			detalhe: t('Chegou agora? Avise a mesa para entrar na chamada e votar.')
		};
	if (d.votacao?.voto)
		return {
			tom: 'espera',
			texto: `${t('Voto da sua delegação:')} ${ESCOLHAS[d.votacao.voto]}`,
			detalhe: d.votacao.propria
				? t('A moção é sua: o voto a favor entrou sozinho. O resultado aparece quando a votação for encerrada.')
				: t('O resultado aparece quando a votação for encerrada.')
		};
	if (d.votacao && !d.restrita)
		return { tom: 'calmo', texto: t('Sua delegação não vota nesta questão (ausente na chamada, observadora ou suspensa).') };
	if (d.listaAberta)
		return { tom: 'agir', texto: t('Lista especial aberta'), detalhe: `${d.listaAberta}. ${t('Até 2 discursos a favor e 2 contra.')}` };
	if (d.pausa && !d.restrita) return { tom: 'agir', texto: t('Tem um ponto ou uma moção? Faça agora.') };
	if (d.vez === 1) return { tom: 'espera', texto: t('Sua delegação é a próxima a falar') };
	if (d.vez) return { tom: 'espera', texto: t('Sua delegação é a {n}ª a falar', { n: d.vez }) };
	if (d.placa) return { tom: 'espera', texto: t('Placa levantada'), detalhe: t('A presidência escolhe quem fala entre as placas.') };
	if (d.preside) return { tom: 'calmo', texto: t('Sua delegação preside a sessão'), detalhe: t('Conduza a sessão pelo painel.') };
	if (d.fase === 'debate' && !d.restrita) return { tom: 'calmo', texto: t('Levante a placa para pedir a palavra'), detalhe: d.noComite.agora };
	return { tom: 'calmo', texto: d.noComite.etapa, detalhe: d.noComite.agora };
}
