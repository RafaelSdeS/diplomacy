// Uma ação no banco a partir de uma tela: limpa os avisos, roda, mostra o erro ou a
// confirmação e recarrega os dados da tela (a dependência do load, como 'app:agenda').
import { invalidate } from '$app/navigation';
import type { Database } from './database.types.ts';
import { t, traduzirMensagem } from './i18n.svelte.ts';
import { supabase } from './supabase.ts';

type Funcoes = Database['public']['Functions'];
type Resposta = PromiseLike<{ error: { code?: string; message?: string } | null }>;

/**
 * Mensagem para mostrar quando uma ação falha. As regras do banco já explicam o
 * motivo em português (exceções com código P0001, 42501, 22023, 23505, 23514, P0002);
 * o resto vira uma mensagem genérica.
 */
export function mensagemDeErro(erro: { code?: string; message?: string } | null, padrao = 'Não foi possível. Tente de novo.') {
	if (!erro) return '';
	return ['P0001', 'P0002', '42501', '22023', '23505', '23514'].includes(erro.code ?? '') && erro.message
		? traduzirMensagem(erro.message)
		: t(padrao);
}

export class Acoes {
	erro = $state('');
	mensagem = $state('');
	#dependencia: string;

	constructor(dependencia: string) {
		this.#dependencia = dependencia;
	}

	/** Roda a ação; `ok` é a confirmação e `falha`, a mensagem quando o banco não explica. Devolve se deu certo. */
	executar = async (acao: Resposta, ok = '', falha?: string) => {
		this.erro = this.mensagem = '';
		const { error } = await acao;
		if (error) this.erro = mensagemDeErro(error, falha);
		else this.mensagem = ok;
		await invalidate(this.#dependencia);
		return !error;
	};

	/** Uma função do banco, com o nome e os argumentos checados pelos tipos gerados. */
	rpc = <F extends keyof Funcoes>(funcao: F, args: Funcoes[F]['Args'], ok = '') => this.executar(supabase.rpc(funcao, args), ok);
}
