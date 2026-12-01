<script lang="ts">
	// A folha usa o peso 400 e o itálico; só esta rota baixa os arquivos.
	import '@fontsource/spectral/latin-400.css';
	import '@fontsource/spectral/latin-400-italic.css';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { formatarDocumento, nomeDoDocumento, STATUS_DOCUMENTO } from '#lib/formatacao.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import { dica } from '#lib/dica.ts';
	import { separarVerbo } from '#lib/verbos.ts';
	import Printer from '@lucide/svelte/icons/printer';
	import type { PageProps } from './$types';

	// Passo 69: nenhum documento é mais do bloco. O working paper, o projeto e a resposta à crise são
	// da sala (/documento/[id]/sala); os documentos antigos dos blocos ficam aqui, só para leitura.
	let { data }: PageProps = $props();

	const d = $derived(data.documento);
	const formatado = $derived(formatarDocumento(data.clausulas, data.comite, data.assinaturas.map((a) => a.nome_oficial)));
</script>

<svelte:head>
	<title>{tituloDaAba(nomeDoDocumento(d))}</title>
</svelte:head>

<p class="rotulo">
	<a href={`/comite/${data.comite.sigla}/blocos`}>{t('Comitê')} · {data.comite.sigla}</a> · {t('Bloco')} {d.bloco?.nome}
	<AoVivo comiteId={d.comite_id} documentoId={d.id} dependencia="app:documento" />
</p>
<h1>{nomeDoDocumento(d)}</h1>
<p class="cabecalho-documento">
	<span class="selo {STATUS_DOCUMENTO[d.status].selo}">{STATUS_DOCUMENTO[d.status].rotulo}</span>
	{#if d.ponto_pauta}<span class="suave">{t('Subtópico')}: {d.ponto_pauta.texto}</span>{/if}
</p>
<p class="aviso" role="note">{t('Documento antigo do bloco, só para leitura: o working paper, o projeto e a resposta à crise agora são da sala.')}</p>

<div class="acoes">
	<a class="botao botao--secundario" href={`/imprimir/documento/${d.id}`} {@attach dica(t('O documento formatado, pronto para imprimir ou guardar.'))}
		><Printer aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Imprimir ou salvar como PDF')}</a
	>
</div>

<section aria-labelledby="t-assinaturas">
	<h2 id="t-assinaturas">{t('Assinaturas')} <span class="selo">{data.assinaturas.length}</span></h2>
	<p>
		{#each data.assinaturas as a, i (a.id)}{#if i}, {/if}<NomeDelegacao sigla={data.comite.sigla} delegacao={a} />{:else}<span class="suave">{t('Ninguém assinou ainda.')}</span>{/each}
	</p>
</section>

<article class="cartao folha documento-vivo" aria-label={t('Documento formatado')}>
	<p class="rotulo">{data.comite.sigla}{d.topico ? ` · ${t('Tópico {n}', { n: d.topico })}` : ''}</p>
	<h2>{d.titulo}</h2>
	{#each formatado.textos as x (x.id)}{@render bloco(x.texto, 'texto')}{/each}
	{#each formatado.preambulares as x (x.id)}{@render bloco(x.texto, 'preambular')}{/each}
	{#if formatado.preambulares.length || formatado.operativas.length}<p class="linha-do-comite">{formatado.linhaDoComite}</p>{/if}
	{#each formatado.operativas as o (o.id)}
		{@render bloco(o.texto, 'operativa', `${o.numero}.`)}
		{#each o.subitens as s (s.id)}{@render bloco(s.texto, 'subitem', `${s.letra})`)}{/each}
	{/each}
	{#if !data.clausulas.length}<p class="suave">{t('Nenhuma cláusula.')}</p>{/if}
	{#if formatado.signatarios}<p class="signatarios">{formatado.signatarios}</p>{/if}
</article>

{#snippet bloco(texto: string, tipo: string, marca = '')}
	{@const partes = separarVerbo(texto, tipo, data.comite.idioma)}
	<p class={['bloco-clausula', `bloco-clausula--${tipo}`]}>
		{#if marca}<span class="bloco-marca" aria-hidden="true">{marca}</span>{/if}
		<span><span class="verbo">{partes[0]}</span>{partes[1]}</span>
	</p>
{/snippet}
