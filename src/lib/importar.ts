// Importação das inscrições: o CSV exportado do Google Forms vira convites.

import type { Papel } from './supabase.ts';

/** Lê um CSV (vírgula ou ponto e vírgula, com aspas), ignorando linhas vazias. */
export function lerCsv(texto: string): string[][] {
	const limpo = texto.replace(/^﻿/, '');
	const primeira = limpo.split(/\r?\n/, 1)[0] ?? '';
	const separador = (primeira.match(/;/g)?.length ?? 0) > (primeira.match(/,/g)?.length ?? 0) ? ';' : ',';
	const linhas: string[][] = [];
	let linha: string[] = [];
	let campo = '';
	let aspas = false;
	for (let i = 0; i < limpo.length; i++) {
		const c = limpo[i];
		if (aspas) {
			if (c === '"' && limpo[i + 1] === '"') {
				campo += '"';
				i++;
			} else if (c === '"') aspas = false;
			else campo += c;
		} else if (c === '"') aspas = true;
		else if (c === separador) {
			linha.push(campo);
			campo = '';
		} else if (c === '\n' || c === '\r') {
			if (c === '\r' && limpo[i + 1] === '\n') i++;
			linha.push(campo);
			linhas.push(linha);
			linha = [];
			campo = '';
		} else campo += c;
	}
	if (campo || linha.length) linhas.push([...linha, campo]);
	return linhas.filter((l) => l.some((v) => v.trim()));
}

export const CAMPOS = ['nome', 'email', 'papel', 'comite', 'delegacao', 'opcao1', 'opcao2', 'opcao3', 'inscricao'] as const;
export type Campo = (typeof CAMPOS)[number];
export type Mapa = Record<Campo, number>; // índice da coluna, ou -1

const semAcentos = (s: string) =>
	s
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.trim();

// Passo 72: as três opções de país ("1ª opção de país", "Segunda opção") e o carimbo do Forms.
const opcao = (numero: string) => new RegExp(`^(?=.*(opcao|pais|preferencia))(?=.*((^|\\D)${numero}(\\D|$)))`);
const PISTAS: Record<Campo, RegExp> = {
	email: /e-?mail/,
	nome: /nome/,
	papel: /papel|funcao/,
	comite: /comite/,
	delegacao: /delegacao|pais|representa/,
	opcao1: new RegExp(`${opcao('1').source}|^(?=.*(opcao|pais))(?=.*primeir)`),
	opcao2: new RegExp(`${opcao('2').source}|^(?=.*(opcao|pais))(?=.*segund)`),
	opcao3: new RegExp(`${opcao('3').source}|^(?=.*(opcao|pais))(?=.*terceir)`),
	inscricao: /carimbo|data.?hora|timestamp/
};

/** Adivinha as colunas pelo cabeçalho; a secretaria confere e corrige na tela. */
export function adivinharColunas(cabecalho: string[]): Mapa {
	const mapa = Object.fromEntries(CAMPOS.map((c) => [c, -1])) as Mapa;
	const usadas = new Set<number>();
	// As opções antes da delegação, cuja pista "pais" pegaria "1ª opção de país".
	for (const campo of ['email', 'inscricao', 'opcao1', 'opcao2', 'opcao3', 'comite', 'delegacao', 'papel', 'nome'] as const) {
		const i = cabecalho.findIndex((h, j) => !usadas.has(j) && PISTAS[campo].test(semAcentos(h)));
		if (i >= 0) {
			mapa[campo] = i;
			usadas.add(i);
		}
	}
	return mapa;
}

// Passo 72: a mesa só no começo ("Diretoria da Press" não é mesa), e a diretoria da press existe.
const PAPEL_POR_TEXTO: [RegExp, Papel][] = [
	[/^deleg/, 'delegado'],
	[/^mesa/, 'mesa'],
	[/^diretoria.*(press|imprensa)/, 'diretoria_press'],
	[/^press|imprensa|jornal/, 'press'],
	[/^secretari/, 'secretaria']
];
const SEM_COMITE: Papel[] = ['secretaria', 'diretoria_press'];

/** O carimbo do Forms ("01/05/2027 10:00:00" ou ISO) em um número que ordena; null se ilegível. */
export function lerCarimbo(texto: string): number | null {
	const br = texto.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
	const iso = texto.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
	const [a, m, d, h, min, s] = br ? [br[3], br[2], br[1], br[4], br[5], br[6]] : iso ? iso.slice(1) : [];
	if (!a) return null;
	const data = new Date(Date.UTC(+a, +m - 1, +d, +(h ?? 0), +(min ?? 0), +(s ?? 0)));
	return data.getUTCMonth() === +m - 1 && data.getUTCDate() === +d ? data.getTime() : null;
}

export type Contexto = {
	evento: string;
	comites: { id: string; sigla: string; nome: string }[];
	/** Os países do evento, com as vagas livres antes desta importação (passo 72). */
	delegacoes: { id: string; nome: string; comite_id: string; vagas: number; livres: number }[];
	/** Chaves "email|papel|comite" dos convites que já existem. */
	existentes: Set<string>;
};

export type Convite = {
	email: string;
	nome: string | null;
	papel: Papel;
	evento_id: string;
	comite_id: string | null;
	delegacao_id: string | null;
};

/** Quem entra na distribuição: delegado sem país fixo, com até três opções (null: vazia ou sem par). */
export type Pessoa = { linha: number; email: string; nome: string | null; comite_id: string; opcoes: (string | null)[]; carimbo: number };
/** As vagas livres de cada país, depois dos convites de país fixo desta importação. */
export type Vagas = Map<string, { comite_id: string; livres: number }>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Monta os convites das linhas (sem o cabeçalho) e aponta os problemas de cada linha. O delegado
 * com país fixo ocupa a vaga; o que tem só as opções vai para `pessoas`, para distribuir.
 */
export function montarConvites(linhas: string[][], mapa: Mapa, ctx: Contexto) {
	const convites: Convite[] = [];
	const pessoas: Pessoa[] = [];
	const problemas: { linha: number; mensagem: string }[] = [];
	const avisos: { linha: number; mensagem: string }[] = [];
	const vagas: Vagas = new Map(ctx.delegacoes.map((d) => [d.id, { comite_id: d.comite_id, livres: d.livres }]));
	const vistos = new Set<string>();
	const valor = (l: string[], campo: Campo) => (mapa[campo] >= 0 ? (l[mapa[campo]] ?? '').trim() : '');
	const comOpcoes = mapa.opcao1 >= 0 || mapa.opcao2 >= 0 || mapa.opcao3 >= 0;

	linhas.forEach((l, i) => {
		const numero = i + 2; // a linha 1 é o cabeçalho
		const email = valor(l, 'email').toLowerCase();
		if (!EMAIL.test(email)) return problemas.push({ linha: numero, mensagem: `e-mail inválido: "${email}"` });

		const textoPapel = semAcentos(valor(l, 'papel'));
		const papel = textoPapel ? PAPEL_POR_TEXTO.find(([re]) => re.test(textoPapel))?.[1] : 'delegado';
		if (!papel) return problemas.push({ linha: numero, mensagem: `papel desconhecido: "${valor(l, 'papel')}"` });

		let comite: Contexto['comites'][number] | undefined;
		if (!SEM_COMITE.includes(papel)) {
			const texto = semAcentos(valor(l, 'comite'));
			comite = ctx.comites.find((c) => semAcentos(c.sigla) === texto || semAcentos(c.nome) === texto);
			if (!comite) return problemas.push({ linha: numero, mensagem: `comitê desconhecido: "${valor(l, 'comite')}"` });
		}
		const doComite = (texto: string) => ctx.delegacoes.find((d) => d.comite_id === comite!.id && semAcentos(d.nome) === semAcentos(texto));

		let delegacao: Contexto['delegacoes'][number] | undefined;
		let opcoes: (string | null)[] | null = null;
		if (papel === 'delegado') {
			const fixo = valor(l, 'delegacao');
			if (fixo || !comOpcoes) {
				delegacao = doComite(fixo);
				if (!delegacao) return problemas.push({ linha: numero, mensagem: `delegação desconhecida em ${comite!.sigla}: "${fixo}"` });
			} else {
				opcoes = (['opcao1', 'opcao2', 'opcao3'] as const).map((campo, k) => {
					const texto = valor(l, campo);
					if (!texto) return null;
					const d = doComite(texto);
					if (!d) avisos.push({ linha: numero, mensagem: `${k + 1}ª opção ignorada, sem par em ${comite!.sigla}: "${texto}"` });
					return d?.id ?? null;
				});
			}
		}

		const chave = `${email}|${papel}|${comite?.id ?? ''}`;
		if (vistos.has(chave)) return problemas.push({ linha: numero, mensagem: `repetida no arquivo: ${email}` });
		vistos.add(chave);
		if (ctx.existentes.has(chave)) return problemas.push({ linha: numero, mensagem: `já convidado: ${email}` });
		const nome = valor(l, 'nome') || null;

		if (opcoes) {
			// Sem a coluna do carimbo, vale a ordem das linhas, que no CSV do Forms é a de chegada.
			const carimbo = mapa.inscricao >= 0 ? lerCarimbo(valor(l, 'inscricao')) : numero;
			if (carimbo === null) return problemas.push({ linha: numero, mensagem: `carimbo ilegível: "${valor(l, 'inscricao')}"` });
			return pessoas.push({ linha: numero, email, nome, comite_id: comite!.id, opcoes, carimbo });
		}
		if (delegacao) {
			// O país escrito na planilha é decisão da secretaria: passar das vagas só avisa.
			const vaga = vagas.get(delegacao.id)!;
			if (vaga.livres <= 0) avisos.push({ linha: numero, mensagem: `passa das vagas em ${comite!.sigla}: ${delegacao.nome} já tem ${delegacao.vagas} de ${delegacao.vagas}` });
			vaga.livres--;
		}
		convites.push({ email, nome, papel, evento_id: ctx.evento, comite_id: comite?.id ?? null, delegacao_id: delegacao?.id ?? null });
	});
	return { convites, pessoas, problemas, avisos, vagas };
}

// Passo 72: a distribuição dos países pelas três opções.

export type Origem = 1 | 2 | 3 | 'sobra' | 'espera';
export type Distribuida = Pessoa & { delegacao_id: string | null; origem: Origem };

/** De onde veio o país: a posição dele nas opções da pessoa, ou "sobra" (fora das opções). */
const origemDe = (p: Pessoa, delegacao: string | null): Origem => {
	if (!delegacao) return 'espera';
	const k = p.opcoes.indexOf(delegacao);
	return k >= 0 ? ((k + 1) as 1 | 2 | 3) : 'sobra';
};

/**
 * Cada pessoa, na ordem do critério, recebe a primeira opção com vaga. Quem não conseguiu
 * nenhuma só é tratado depois de todos: recebe uma vaga que sobrou no comitê, sorteada, e sem
 * vaga vai para a espera. `aleatorio` vem de fora para o teste ser determinístico.
 */
export function distribuir(pessoas: Pessoa[], vagas: Vagas, criterio: 'ordem' | 'sorteio', aleatorio: () => number = Math.random): Distribuida[] {
	const livres = new Map([...vagas].map(([id, v]) => [id, v.livres]));
	const ordem = [...pessoas];
	if (criterio === 'ordem') ordem.sort((a, b) => a.carimbo - b.carimbo || a.linha - b.linha);
	else {
		// Fisher–Yates
		for (let i = ordem.length - 1; i > 0; i--) {
			const j = Math.floor(aleatorio() * (i + 1));
			[ordem[i], ordem[j]] = [ordem[j], ordem[i]];
		}
	}
	const recebido = new Map<Pessoa, string | null>();
	const ocupar = (p: Pessoa, d: string | null) => {
		recebido.set(p, d);
		if (d) livres.set(d, livres.get(d)! - 1);
	};
	const semOpcao: Pessoa[] = [];
	for (const p of ordem) {
		const d = p.opcoes.find((o) => o && (livres.get(o) ?? 0) > 0);
		if (d) ocupar(p, d);
		else semOpcao.push(p);
	}
	for (const p of semOpcao) {
		const sobras = [...vagas].filter(([id, v]) => v.comite_id === p.comite_id && livres.get(id)! > 0).map(([id]) => id);
		ocupar(p, sobras.length ? sobras[Math.floor(aleatorio() * sobras.length)] : null);
	}
	// A prévia fica na ordem das linhas do arquivo.
	return pessoas.map((p) => ({ ...p, delegacao_id: recebido.get(p) ?? null, origem: origemDe(p, recebido.get(p) ?? null) }));
}

/** As vagas livres de um país agora, com a distribuição desta importação. */
export const livresAgora = (linhas: Distribuida[], vagas: Vagas, delegacao: string) =>
	(vagas.get(delegacao)?.livres ?? 0) - linhas.filter((l) => l.delegacao_id === delegacao).length;

/**
 * Troca à mão o país da linha `i`: com vaga, só move; sem vaga, troca com a primeira pessoa desta
 * importação naquele país. Ocupado só por quem já participava, não muda nada.
 */
export function trocar(linhas: Distribuida[], i: number, delegacao: string, vagas: Vagas): Distribuida[] {
	const novas = linhas.map((l) => ({ ...l }));
	const mover = (k: number, d: string | null) => Object.assign(novas[k], { delegacao_id: d, origem: origemDe(novas[k], d) });
	if (livresAgora(linhas, vagas, delegacao) > 0) {
		mover(i, delegacao);
		return novas;
	}
	const j = linhas.findIndex((l, k) => k !== i && l.delegacao_id === delegacao);
	if (j < 0) return linhas;
	mover(j, linhas[i].delegacao_id);
	mover(i, delegacao);
	return novas;
}

/** "31 de 40 com a 1ª opção, 6 com a 2ª, 2 com a 3ª, 1 fora das opções, 1 na lista de espera". */
export function resumir(linhas: Distribuida[]) {
	const n = (o: Origem) => linhas.filter((l) => l.origem === o).length;
	const partes = [`${n(1)} de ${linhas.length} com a 1ª opção`, `${n(2)} com a 2ª`, `${n(3)} com a 3ª`];
	if (n('sobra')) partes.push(`${n('sobra')} fora das opções`);
	if (n('espera')) partes.push(`${n('espera')} na lista de espera`);
	return partes.join(', ');
}
