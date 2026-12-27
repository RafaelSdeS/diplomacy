import { error, redirect } from '@sveltejs/kit';
import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

// Passo 69: os documentos antigos dos blocos, só para leitura. A RLS só entrega o documento a quem
// pode vê-lo: o bloco (rascunho), a mesa (depois do envio) e o comitê (depois da aprovação da mesa).
export const load: PageLoad = async ({ params, depends }) => {
	depends('app:documento');
	const documento = await supabase
		.from('documento')
		.select('id, tipo, numero, titulo, status, topico, comite_id, ponto_pauta(texto), bloco(id, nome, comite(id, sigla, nome_oficial, idioma, topicos, crise_ligada))')
		.eq('id', params.id)
		.maybeSingle();
	if (documento.error) throw documento.error;
	if (!documento.data) error(404, 'Documento não encontrado.');
	const d = documento.data;
	// Passo 63: o documento da sala (sem bloco dono) tem a tela dele.
	if (!d.bloco) redirect(307, `/documento/${d.id}/sala`);

	const [clausulas, assinaturas] = await Promise.all([
		supabase.from('clausula').select('id, tipo, pai_id, ordem, texto').eq('documento_id', d.id).order('ordem'),
		supabase.from('assinatura').select('delegacao(id, nome, nome_oficial, bandeira)').eq('documento_id', d.id)
	]);
	for (const r of [clausulas, assinaturas]) if (r.error) throw r.error;

	return {
		documento: d,
		comite: d.bloco.comite!,
		clausulas: clausulas.data!,
		assinaturas: assinaturas.data!.map((a) => a.delegacao!).filter(Boolean)
	};
};
