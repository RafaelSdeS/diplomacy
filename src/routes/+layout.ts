import { redirect } from '@sveltejs/kit';
import { carregarConta } from '#lib/conta.ts';
import { definirIdioma } from '#lib/i18n.svelte.ts';
import { supabase } from '#lib/supabase.ts';
import type { LayoutLoad } from './$types';

// SPA: o app é privado, atrás de login, e não precisa de renderização no servidor.
export const ssr = false;

// Telas que abrem sem login.
const PUBLICAS = new Set(['/conheca', '/conheca/sessao', '/entrar', '/entrar/cracha', '/estilo', '/privacidade', '/sobre']);
const ehPublica = (caminho: string) => PUBLICAS.has(caminho) || caminho.startsWith('/verificar/');
// Passo 74: as telas da secretaria pedem a sessão confirmada com o código do aplicativo
// autenticador (o banco recusa os poderes da secretaria sem ele).
const DA_SECRETARIA = /^\/(secretaria(?!\/duas-etapas)|imprimir\/(crachas|certificados|arquivo))(\/|$)/;

// Quem acabou de sair vai ao login, não à apresentação: um aviso ao vivo que recarrega a Agora no
// meio da saída passaria na frente do `goto('/entrar')`.
let tinhaSessao = false;

export const load: LayoutLoad = async ({ url, depends }) => {
	depends('app:sessao');
	const publica = ehPublica(url.pathname);

	const {
		data: { session }
	} = await supabase.auth.getSession();

	if (!session) {
		if (url.pathname === '/entrar') tinhaSessao = false;
		// Passo 85: o endereço do app, sem sessão, abre a apresentação. Um link de e-mail vencido ou
		// um login do Google recusado também volta ao "/", com o erro no endereço: esse segue para entrar.
		if (url.pathname === '/' && !tinhaSessao && !/[?#&]error=/.test(location.href)) redirect(307, '/conheca');
		if (!publica) redirect(307, '/entrar');
		return { usuario: null, nome: null, participacoes: [], duasEtapas: false };
	}
	tinhaSessao = true;
	if (url.pathname === '/entrar') redirect(307, '/');

	const { participacoes, nome, idioma } = await carregarConta(session.user);
	definirIdioma(idioma);

	// Conta sem convite não entra no app; quem tem convite não fica preso em /sem-acesso.
	if (participacoes.length === 0 && !publica && url.pathname !== '/sem-acesso') redirect(307, '/sem-acesso');
	if (participacoes.length > 0 && url.pathname === '/sem-acesso') redirect(307, '/');

	// Lido do token, sem ir à rede.
	const secretaria = participacoes.some((p) => p.papel === 'secretaria');
	const duasEtapas = secretaria && (await supabase.auth.mfa.getAuthenticatorAssuranceLevel()).data?.currentLevel === 'aal2';
	if (secretaria && !duasEtapas && DA_SECRETARIA.test(url.pathname)) {
		redirect(307, `/secretaria/duas-etapas?volta=${encodeURIComponent(url.pathname + url.search)}`);
	}

	return { usuario: session.user, nome, participacoes, duasEtapas };
};
