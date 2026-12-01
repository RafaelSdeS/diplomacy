import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:blocos');
	const { comite } = await parent();
	// A RLS mostra os documentos do bloco da pessoa, os enviados à mesa (para a mesa)
	// e os aprovados (para todo o comitê).
	const [blocos, documentos] = await Promise.all([
		supabase
			.from('bloco')
			.select('id, nome, membros:bloco_membro(redator, delegacao(id, nome, bandeira, situacao))')
			.eq('comite_id', comite.id)
			.order('criado_em'),
		supabase
			.from('documento')
			.select('id, tipo, numero, titulo, status, bloco_id, assinaturas:assinatura(count)')
			.eq('comite_id', comite.id)
			.order('criado_em', { ascending: false })
	]);
	for (const r of [blocos, documentos]) if (r.error) throw r.error;

	return {
		blocos: blocos.data!,
		documentos: documentos.data!
	};
};
