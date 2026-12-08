import { error, redirect } from '@sveltejs/kit';
import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

// Passo 74: a secretaria confirma a sessão com o código do aplicativo autenticador (ou ativa
// as duas etapas, na primeira vez) e volta para a tela que pediu.
export const load: PageLoad = async ({ parent, url }) => {
	const { participacoes, duasEtapas } = await parent();
	if (!participacoes.some((p) => p.papel === 'secretaria')) error(403, 'Só a secretaria do evento acessa esta página.');
	const volta = url.searchParams.get('volta') ?? '';
	// Só um caminho do próprio app (nada de //outro-site).
	const destino = /^\/(?!\/)/.test(volta) ? volta : '/secretaria';
	if (duasEtapas) redirect(307, destino);
	const fatores = await supabase.auth.mfa.listFactors();
	if (fatores.error) throw fatores.error;
	return {
		destino,
		fator: fatores.data.totp[0]?.id ?? null,
		// Uma ativação que não foi até o fim: sai antes de começar outra.
		pendentes: fatores.data.all.filter((f) => f.factor_type === 'totp' && f.status === 'unverified').map((f) => f.id)
	};
};
