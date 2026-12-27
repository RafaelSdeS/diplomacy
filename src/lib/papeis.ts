import { t } from './i18n.svelte.ts';
import type { Papel } from './supabase.ts';

const papel = (valor: Papel, rotulo: string) => ({
	valor,
	get rotulo() {
		return t(rotulo);
	}
});

export const PAPEIS: { valor: Papel; rotulo: string }[] = [
	papel('delegado', 'Delegado'),
	papel('mesa', 'Mesa'),
	papel('press', 'Press'),
	papel('diretoria_press', 'Diretoria da Press'),
	papel('secretaria', 'Secretaria')
];

export const rotuloPapel = (papel: Papel | null | undefined) => PAPEIS.find((p) => p.valor === papel)?.rotulo ?? '';

// Passo 32: o papel que monta o Agora e o menu, quando a pessoa tem mais de um.
// Passo 70: o papel "crise" saiu (a mesa conduz a crise); o valor fica só no enum do banco.
const PRIORIDADE: Papel[] = ['secretaria', 'diretoria_press', 'mesa', 'press', 'delegado'];
export const papelPrincipal = (participacoes: { papel: Papel }[]): Papel | null =>
	PRIORIDADE.find((p) => participacoes.some((x) => x.papel === p)) ?? null;

// Passo 54: a participação que liga a pessoa a um comitê (mesa antes de delegado), qualquer que
// seja o principal. Quem é secretaria e mesa vê o comitê da mesa. Passo 99: com `sigla`, a daquele
// comitê, se a pessoa está nele.
export const noComite = <P extends { papel: Papel; comite_sigla: string | null }>(participacoes: P[], sigla?: string | null): P | undefined => {
	const comSigla = participacoes.filter((p) => p.comite_sigla);
	const doAtual = comSigla.filter((p) => p.comite_sigla === sigla);
	const lista = doAtual.length ? doAtual : comSigla;
	const papel = papelPrincipal(lista);
	return lista.find((p) => p.papel === papel);
};

/** Passo 99: os comitês da pessoa, um por sigla, com o papel que vale em cada um. */
export const meusComites = <P extends { papel: Papel; comite_sigla: string | null }>(participacoes: P[]): P[] =>
	[...new Set(participacoes.map((p) => p.comite_sigla))].flatMap((sigla) => (sigla ? (noComite(participacoes, sigla) ?? []) : []));

type NoComite = { papel: Papel; comite_id: string | null };
/** Passo 100: quem **age** como mesa no comitê. É só a mesa dele: o banco recusa a secretaria. */
export const ehDaMesa = (participacoes: NoComite[], comite: string | null | undefined) =>
	participacoes.some((p) => p.papel === 'mesa' && p.comite_id === comite);
/** Quem **vê** o que é da mesa (crise, atas, telão): ela e a secretaria, que acompanha. */
export const acompanha = (participacoes: NoComite[], comite: string | null | undefined) =>
	ehDaMesa(participacoes, comite) || participacoes.some((p) => p.papel === 'secretaria');

/** A tela principal do papel num comitê: o Painel (mesa), a Sessão (delegação) ou o Comitê. */
export const telaDoPapel = ({ papel, comite_sigla }: { papel: Papel; comite_sigla: string | null }) =>
	`/comite/${comite_sigla}${papel === 'mesa' ? '/sessao/presidencia' : papel === 'delegado' ? '/sessao' : ''}`;
