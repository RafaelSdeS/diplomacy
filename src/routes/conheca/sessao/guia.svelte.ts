// Passo 89: o estado da sessão guiada. Uma sessão inteira, da chamada à ata, em que quem visita faz
// a parte de uma pessoa da sala em cada etapa. Tudo fica nesta tela: sem conta e sem banco. Pular
// uma etapa faz o que a sala faria, então dá para ir a qualquer ponto e a ata sai completa.
import type { Escolha } from '#lib/votacao.ts';

export const ETAPAS = ['chamada', 'placa', 'palavra', 'mocao', 'crise', 'nota', 'proposta', 'votacao', 'ata'] as const;
export type Etapa = (typeof ETAPAS)[number];
export type Posicao = 'apoio' | 'ressalva' | 'contra';

export const SALA = ['br', 'ec', 'fr', 'jp', 'mz', 'no'];
export const EU = 'mz';
export const PRESIDE = 'no';
/** Maioria simples das seis delegações, que é também o quórum. */
export const NECESSARIO = 4;
/** Quem decide do outro lado (a presidência, a mesa) responde depois deste tempo. */
const RESPOSTA_MS = 2000;

const VOTOS_DA_MOCAO: Record<string, Escolha> = { br: 'a_favor', ec: 'a_favor', fr: 'a_favor', jp: 'contra', mz: 'a_favor', no: 'a_favor' };
const VOTOS_DOS_OUTROS: Record<string, Escolha> = { br: 'a_favor', ec: 'a_favor', fr: 'a_favor', jp: 'a_favor', no: 'abstencao' };

export const relogio = (inicio: string, seg: number) => ({ cronometro_inicio: inicio, cronometro_duracao_seg: seg, cronometro_pausado_restante_seg: null });
export function contar(votos: Record<string, Escolha>) {
	const n = (e: Escolha) => Object.values(votos).filter((v) => v === e).length;
	return { a_favor: n('a_favor'), contra: n('contra'), abstencoes: n('abstencao'), necessario: NECESSARIO, aprovada: n('a_favor') >= NECESSARIO };
}

export class Guia {
	i = $state(0);
	presentes = $state(['br', 'fr', 'jp']);
	placa = $state(false);
	orador = $state<string | null>(null);
	/** Quem já falou: a ata não lista as falas, mas a etapa conta como feita. */
	falou = $state(false);
	mocao = $state<'aberta' | 'aceita' | 'recusada'>('aberta');
	crise = $state(false);
	nota = $state<{ texto: number; respondida: boolean } | null>(null);
	posicao = $state<Posicao | null>(null);
	/** A decisão de quem preside sobre a proposta, depois da posição. */
	decidida = $state(false);
	voto = $state<Escolha | null>(null);
	/** A hora de cada etapa, para os relógios e para a ata. */
	horas = $state<Partial<Record<Etapa | 'inicio', string>>>({ inicio: new Date().toISOString() });

	etapa = $derived<Etapa>(ETAPAS[this.i]);
	votosDaMocao = VOTOS_DA_MOCAO;
	votos = $derived<Record<string, Escolha>>({ ...VOTOS_DOS_OUTROS, ...(this.voto && { [EU]: this.voto }) });
	/** Sem consenso (alguma delegação contra), quem preside não aceita a proposta. */
	aceita = $derived(this.posicao !== 'contra');
	placas = $derived(['jp', 'ec', ...(this.placa ? [EU] : [])].filter((d) => d !== this.orador));

	feita = $derived.by(() => {
		switch (this.etapa) {
			case 'chamada':
				return this.presentes.length === SALA.length;
			case 'placa':
				return this.placa;
			case 'palavra':
				return this.falou;
			case 'mocao':
				return this.mocao !== 'aberta';
			case 'crise':
				return this.crise;
			case 'nota':
				return !!this.nota;
			case 'proposta':
				return !!this.posicao;
			case 'votacao':
				return !!this.voto;
			default:
				return true;
		}
	});

	#hora() {
		this.horas[this.etapa] = new Date().toISOString();
	}
	marcar(d: string) {
		this.presentes = this.presentes.includes(d) ? this.presentes.filter((x) => x !== d) : [...this.presentes, d];
		this.#hora();
	}
	marcarTodas() {
		this.presentes = [...SALA];
		this.#hora();
	}
	darPalavra(d: string | null) {
		this.orador = d;
		if (d) this.falou = true;
		this.#hora();
	}
	decidirMocao(aceita: boolean) {
		this.mocao = aceita ? 'aceita' : 'recusada';
		this.#hora();
	}
	lancarCrise() {
		this.crise = true;
		this.#hora();
	}
	enviarNota(texto: number) {
		this.nota = { texto, respondida: false };
		this.#hora();
		setTimeout(() => this.nota && (this.nota.respondida = true), RESPOSTA_MS);
	}
	marcarPosicao(p: Posicao) {
		if (this.decidida) return;
		const primeira = !this.posicao;
		this.posicao = p;
		this.#hora();
		if (primeira) setTimeout(() => (this.decidida = !!this.posicao), RESPOSTA_MS);
	}
	votar(e: Escolha) {
		this.voto = e;
		this.#hora();
	}

	/** Conclui a etapa em que se está, do jeito que a sala faria, se quem visita não fez nada. */
	#concluir() {
		if (this.feita) {
			if (this.etapa === 'nota' && this.nota) this.nota.respondida = true;
			if (this.etapa === 'proposta') this.decidida = true;
			return;
		}
		switch (this.etapa) {
			case 'chamada':
				return this.marcarTodas();
			case 'placa':
				this.placa = true;
				return;
			case 'palavra':
				return this.darPalavra(EU);
			case 'mocao':
				return this.decidirMocao(true);
			case 'crise':
				return this.lancarCrise();
			case 'nota':
				this.enviarNota(0);
				this.nota!.respondida = true;
				return;
			case 'proposta':
				this.marcarPosicao('apoio');
				this.decidida = true;
				return;
			case 'votacao':
				return this.votar('a_favor');
		}
	}
	ir(n: number) {
		while (this.i < n) {
			this.#concluir();
			this.i++;
		}
		this.i = n;
	}
}
