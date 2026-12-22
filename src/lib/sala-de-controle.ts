// Passo 73: a sala de controle da secretaria. A função pura `alertas` é testada em
// sala-de-controle.test.ts; a tela fica em routes/secretaria (só em português).
import { ESPERA_MAXIMA_MIN, minutosDesde, prazoEsgotado } from './crise.ts';
import { bureauPreside } from './sessao.ts';

type Delegacao = { id: string; nome: string; bandeira: string | null };

/** Um comitê como `sala_de_controle` devolve. */
export type ComiteNaSala = {
	id: string;
	sigla: string;
	nome: string;
	crise_ligada: boolean;
	/** O número da sessão aberta; null sem sessão aberta. */
	numero: number | null;
	fase: string;
	etapa_plenaria: string | null;
	topico_atual: number | null;
	topico: string | null;
	mesa_assumiu: boolean;
	motivo_mesa: string | null;
	orador: Delegacao | null;
	presidencia: Delegacao | null;
	presidencia_ausente: boolean;
	votacao: string | null;
	crise: { titulo: string; prazo: string } | null;
	notas: number;
	nota_mais_antiga: string | null;
	presentes: number;
	delegacoes: number;
	enviados: number;
};

export type SalaDeControle = { checkins_hoje: number; comites: ComiteNaSala[] };

/** O que a sala relê quando muda: as tabelas que avisam o canal `secretaria:<evento>`. */
export const TABELAS_SALA = ['estado_sessao', 'presenca', 'votacao', 'documento', 'incidente_comite', 'nota_crise'];

/** O que está parado no comitê, em frases curtas; vazio quando está tudo andando. */
export function alertas(c: ComiteNaSala, agoraMs: number): string[] {
	const a: string[] = [];
	const espera = c.nota_mais_antiga ? minutosDesde(c.nota_mais_antiga, agoraMs) : 0;
	if (espera >= ESPERA_MAXIMA_MIN) a.push(`Nota de crise esperando há ${espera} min`);
	if (c.crise && prazoEsgotado({ prazo: c.crise.prazo, encerrado_em: null }, agoraMs)) a.push(`Prazo da crise esgotado: ${c.crise.titulo}`);
	// Presidência vazia, plenária ou mesa assumida: quem preside é a mesa, então não é problema.
	if (c.presidencia_ausente && !bureauPreside(c.fase, c.mesa_assumiu, c.presidencia?.id))
		a.push(`${c.presidencia?.nome} preside e não está na chamada`);
	return a;
}

/** Passo 84: quem precisa de ajuda primeiro (com sessão ou não), depois os que estão em sessão e os outros. */
export function agrupar(comites: ComiteNaSala[], agoraMs: number) {
	const todos = comites.map((c) => ({ c, parado: alertas(c, agoraMs) }));
	const andando = todos.filter((x) => !x.parado.length).map((x) => x.c);
	return {
		ajuda: todos.filter((x) => x.parado.length),
		emSessao: andando.filter((c) => c.numero !== null),
		semSessao: andando.filter((c) => c.numero === null)
	};
}
