import CalendarDays from '@lucide/svelte/icons/calendar-days';
import FileText from '@lucide/svelte/icons/file-text';
import Globe from '@lucide/svelte/icons/globe';
import Gavel from '@lucide/svelte/icons/gavel';
import House from '@lucide/svelte/icons/house';
import Landmark from '@lucide/svelte/icons/landmark';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import Megaphone from '@lucide/svelte/icons/megaphone';
import MessagesSquare from '@lucide/svelte/icons/messages-square';
import Newspaper from '@lucide/svelte/icons/newspaper';
import PenLine from '@lucide/svelte/icons/pen-line';
import Siren from '@lucide/svelte/icons/siren';
import Users from '@lucide/svelte/icons/users';
import { t } from './i18n.svelte.ts';
import { noComite, papelPrincipal } from './papeis.ts';
import type { Papel } from './supabase.ts';

export type Tela = { href: string; rotulo: string; descricao: string; icone: typeof House; mais: boolean; /** Passo 107: no notebook, uma linha separa os grupos. */ grupo: 'comite' | 'evento' | 'secretaria'; /** Outras pastas cujas telas ficam sob este item. */ abrange?: string[] };
type Participacao = { papel: Papel; comite_sigla: string | null; crise_ligada?: boolean | null };

/** No celular cabem 4 telas na barra de baixo; o resto vai para "Mais". */
export const NA_BARRA = 4;

/**
 * O menu por tarefa (passo 43), na ordem de uso de cada papel: as primeiras ficam na barra
 * do celular, as outras em "Mais". No notebook, a lateral mostra todas. O comitê é o
 * `atual` (o da tela, passo 99), se a pessoa está nele.
 */
export function menu(participacoes: Participacao[], atual?: string | null, acompanhado?: { sigla: string; crise: boolean } | null): Tela[] {
	const principal = papelPrincipal(participacoes);
	const papeis = new Set(participacoes.map((p) => p.papel));
	// Passo 54: o comitê aparece sempre que a pessoa tem um comitê, qualquer que seja o principal.
	const meu = noComite(participacoes, atual);
	// Passo 100: a secretaria dentro de um comitê em que não está vê as telas dele, sem Painel nem Mensagens.
	const sigla = acompanhado?.sigla ?? meu?.comite_sigla;
	// Passo 70: a mesa conduz a crise do próprio comitê, quando ele tem crise.
	const siglaCrise = (acompanhado ? acompanhado.crise : participacoes.some((p) => p.papel === 'mesa' && p.crise_ligada && p.comite_sigla === sigla)) ? sigla : null;
	const tela = (href: string, rotulo: string, descricao: string, icone: typeof House, grupo: Tela['grupo'] = 'comite'): Omit<Tela, 'mais'> => ({ href, rotulo, descricao, icone, grupo });

	const sessao = sigla
		? !acompanhado && meu?.papel === 'mesa'
			? { ...tela(`/comite/${sigla}/sessao/presidencia`, t('Painel'), t('Conduzir a sessão: palavra, pontos e votações'), Gavel), abrange: [`/comite/${sigla}/sessao`] }
			: tela(`/comite/${sigla}/sessao`, t('Sessão'), t('A sessão ao vivo: placa, pontos e votos'), Gavel)
		: null;
	const crise = siglaCrise ? [tela(`/crise/${siglaCrise}`, t('Crise'), t('A fila de notas da crise'), Siren)] : [];
	const comite: Omit<Tela, 'mais'>[] = sigla
		? [
				// Passo 79: como na trilha, o que se escreve e a sala do documento ficam sob Documentos.
				{
					...tela(`/comite/${sigla}/documentos`, t('Documentos'), t('DPO, projetos, cartas e caderno'), FileText),
					abrange: [...['dpo', 'cartas', 'caderno'].map((p) => `/comite/${sigla}/${p}`), '/documento']
				},
				...(acompanhado ? [] : [tela(`/comite/${sigla}/mensagens`, t('Mensagens'), t('Bilhetes e conversa com a mesa'), MessagesSquare)]),
				// Passo 107: a Crise depois de Mensagens; os quatro primeiros itens são a barra do celular.
				...(acompanhado ? [] : crise),
				tela(`/comite/${sigla}`, t('Comitê'), t('Tópicos, blocos, delegações e regras'), Landmark),
				...(acompanhado ? crise : [])
			]
		: [];
	const press = tela('/press', t('Press'), t('As notícias dos veículos'), Newspaper, 'evento');
	const geral = [
		tela('/cronograma', t('Cronograma'), t('Os horários do evento'), CalendarDays, 'evento'),
		tela('/avisos', t('Avisos'), t('Os avisos da organização'), Megaphone, 'evento')
	];
	const secretaria: Omit<Tela, 'mais'>[] = papeis.has('secretaria')
		? [
				// Passo 73: a primeira tela da secretaria, com todos os comitês ao vivo.
				tela('/secretaria', t('Sala de controle'), t('Todos os comitês ao vivo, numa tela só'), LayoutDashboard, 'secretaria'),
				{
					...tela('/secretaria/participantes', t('Participantes'), t('Convites, check-in e dados'), Users, 'secretaria'),
					abrange: ['checkin', 'importar', 'dados', 'certificados'].map((p) => `/secretaria/${p}`)
				},
				// Passo 71: montar a edição (comitês, tópicos e países).
				tela('/secretaria/comites', t('Comitês'), t('Comitês, tópicos e países da edição'), Globe, 'secretaria')
			]
		: [];

	const agora = tela('/', t('Agora'), t('O que acontece e o que precisa de você'), House);
	const ordem =
		principal === 'press'
			? [agora, press, tela('/press/escrever', t('Escrever'), t('Escrever uma notícia'), PenLine, 'evento'), ...comite.slice(1, 2), ...(sessao ? [sessao] : []), comite[0], comite[2], ...geral]
			: principal === 'secretaria'
				? [agora, ...(sessao ? [sessao] : []), ...comite, ...secretaria, press, ...geral]
				: [agora, ...(sessao ? [sessao] : []), ...comite, press, ...geral, ...secretaria];
	const telas = ordem.filter((x) => !!x);
	return telas.map((x, i) => ({ ...x, mais: i >= NA_BARRA }));
}

const dentro = (caminho: string, h: string) => caminho === h || (h !== '/' && caminho.startsWith(`${h}/`));

/** O item do menu mais específico que contém a tela atual (as regras do comitê ficam sob "Comitê"). */
export const telaMarcada = (telas: Pick<Tela, 'href' | 'abrange'>[], caminho: string) =>
	telas
		.flatMap(({ href, abrange = [] }) => [href, ...abrange].filter((h) => dentro(caminho, h)).map((h) => ({ href, h })))
		.sort((a, b) => b.h.length - a.h.length)[0]?.href;
