<script lang="ts">
	// Os projetos na fase de ação (passo 101): o consenso, a votação e a divisão da questão. No centro
	// do Painel, os que esperam a sala; no modal, também os já decididos.
	import Check from '@lucide/svelte/icons/check';
	import Vote from '@lucide/svelte/icons/vote';
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { nomeDoDocumento, situacaoDoDocumento } from '#lib/formatacao.ts';
	import type { PageData } from './$types';

	/** No centro, a pergunta à sala já está na linha "Agora". */
	type Props = { data: PageData; projetos: PageData['projetos']; tela: Acoes; centro?: boolean };
	let { data, projetos, tela, centro = false }: Props = $props();
	// A divisão da questão: as operativas marcadas para votar em separado.
	let parte = $state<string[]>([]);
</script>

<ul class="lista">
	{#each projetos as p (p.id)}
		<li>
			<span>
				<a href={`/documento/${p.id}/sala`} {@attach dica(t('Abre o texto do projeto.'))}>{nomeDoDocumento(p)}</a>
				<span class="detalhe">
					<span class="selo {situacaoDoDocumento(p).selo}">{situacaoDoDocumento(p).rotulo}</span>
					{#if p.status === 'aprovado_mesa' && (p.aprovacao || !centro)}
						<!-- Passo 63: no projeto da sala, ninguém escolhe antes; o consenso vem primeiro. -->
						· {p.aprovacao === 'consenso'
							? t('os signatários pedem consenso')
							: p.aprovacao === 'votacao'
								? t('os signatários pedem votação')
								: t('pergunte se alguma delegação se opõe: sem objeção, consenso; com objeção, votação')}
					{/if}
				</span>
			</span>
			{#if p.status === 'aprovado_mesa' || (p.status === 'em_votacao' && !data.votacao?.aberta)}
				<span class="acoes">
					{#if p.status === 'aprovado_mesa'}
						<button
							class="botao botao--pequeno"
							type="button"
							aria-label={`Aprovar por consenso: ${nomeDoDocumento(p)}`}
							{@attach dica(t('Sem objeção na sala, o projeto é aprovado sem votação.'))}
							onclick={() => tela.rpc('aprovar_por_consenso', { p_documento: p.id })}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Aprovar por consenso')}</button
						>
						<button
							class="botao botao--secundario botao--pequeno"
							type="button"
							aria-label={`Iniciar a votação (sala fechada): ${nomeDoDocumento(p)}`}
							{@attach dica(t('Fecha a sala para votar; dá para dividir a questão antes.'))}
							onclick={() => tela.rpc('iniciar_votacao_projeto', { p_documento: p.id })}><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Iniciar a votação')}</button
						>
					{/if}
					<button
						class={['botao botao--pequeno', p.status === 'aprovado_mesa' && 'botao--secundario']}
						type="button"
						aria-label={`Abrir a votação: ${nomeDoDocumento(p)}`}
						{@attach dica(t('As delegações votam o projeto inteiro agora.'))}
						onclick={() => tela.rpc('abrir_votacao_projeto', { p_documento: p.id })}
						><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {p.status === 'em_votacao' ? t('Abrir a votação final') : t('Abrir votação')}</button
					>
				</span>
			{/if}
		</li>
		{#if p.status === 'em_votacao' && !data.votacao?.aberta}
			{@const ops = data.operativas.filter((o) => o.documento_id === p.id)}
			<li>
				<fieldset class="opcoes">
					<legend>{t('Divisão da questão: operativas votadas em separado')}</legend>
					{#each ops as o, i (o.id)}
						<label class="opcao"><input type="checkbox" value={o.id} bind:group={parte} /> {i + 1}. {o.texto}</label>
					{/each}
					<button
						class="botao botao--secundario botao--pequeno"
						type="button"
						{@attach dica(parte.length ? t('As delegações votam só as operativas marcadas.') : t('Marque as operativas desta parte primeiro.'), !parte.length)}
						onclick={() => tela.rpc('abrir_votacao_parte', { p_documento: p.id, p_clausulas: parte }).then(() => (parte = []))}
						><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Votar esta parte')}</button
					>
				</fieldset>
			</li>
		{/if}
	{/each}
</ul>
