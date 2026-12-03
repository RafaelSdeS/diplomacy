import { error } from '@sveltejs/kit';
import type { Participacao } from './supabase.ts';

/**
 * O evento da secretaria logada; quem não é da secretaria recebe 403. Depois de copiar a
 * edição (passo 19), ela é de dois eventos: vale o mais recente (passo 71).
 */
export function eventoDaSecretaria(participacoes: Pick<Participacao, 'papel' | 'evento_id' | 'evento_ano'>[]) {
	const evento = participacoes
		.filter((p) => p.papel === 'secretaria')
		.sort((a, b) => (b.evento_ano ?? 0) - (a.evento_ano ?? 0))[0]?.evento_id;
	if (!evento) error(403, 'Só a secretaria do evento acessa esta página.');
	return evento;
}
