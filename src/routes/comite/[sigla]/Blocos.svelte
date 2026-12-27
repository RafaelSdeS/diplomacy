<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import LogOut from '@lucide/svelte/icons/log-out';
	import LogIn from '@lucide/svelte/icons/log-in';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Check from '@lucide/svelte/icons/check';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	// Passo 95: os blocos na aba Comitê (eram uma tela sob Documentos): ver, criar, entrar e sair.
	import { t } from '#lib/i18n.svelte.ts';
	import { nomeDoDocumento, STATUS_DOCUMENTO } from '#lib/formatacao.ts';
	import { Acoes } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import { dica } from '#lib/dica.ts';
	import Escolha from '#lib/ui/Escolha.svelte';
	import Users from '@lucide/svelte/icons/users';
	import Modal from '#lib/ui/Modal.svelte';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import type { PageProps } from './$types';

	let { data }: Pick<PageProps, 'data'> = $props();
	let novoBloco = $state<AcaoEmModal>();
	// Passo 51: trocar o redator. Quem entra vem antes de quem sai (o bloco precisa de um redator).
	type Bloco = (typeof data.blocos)[number];
	const redatoresDe = (b: Bloco) => b.membros.filter((m) => m.redator && m.delegacao).map((m) => m.delegacao!.id);
	const souRedator = (b: Bloco) => !!eu?.delegacao_id && redatoresDe(b).includes(eu.delegacao_id);
	let redatores = $state<Record<string, string[]>>({});
	async function salvarRedatores(b: Bloco) {
		const novos = redatores[b.id];
		if (!novos) return;
		const antes = redatoresDe(b);
		for (const id of novos.filter((x) => !antes.includes(x)))
			if (!(await executar(supabase.rpc('definir_redator', { p_bloco: b.id, p_delegacao: id, p_redator: true })))) break;
		for (const id of antes.filter((x) => !novos.includes(x)))
			if (!(await executar(supabase.rpc('definir_redator', { p_bloco: b.id, p_delegacao: id, p_redator: false })))) break;
		delete redatores[b.id];
	}
	// Passo 51 (lote dos blocos): o redator passa a redação a outro membro e deixa de ser redator.
	let passando = $state<Bloco | null>(null);
	let para = $state('');
	async function passarRedacao() {
		if (!passando || !para || !eu?.delegacao_id) return;
		const b = passando;
		if (
			(await executar(supabase.rpc('definir_redator', { p_bloco: b.id, p_delegacao: para, p_redator: true }))) &&
			(await executar(supabase.rpc('definir_redator', { p_bloco: b.id, p_delegacao: eu.delegacao_id, p_redator: false })))
		)
			passando = null;
	}

	const eu = $derived(data.participacoes.find((p) => p.comite_id === data.comite.id && p.papel === 'delegado'));
	const souDo = (bloco: (typeof data.blocos)[number]) => bloco.membros.some((m) => m.delegacao?.id === eu?.delegacao_id);
	const meuBloco = $derived(data.blocos.find(souDo)); // um bloco por vez (passo 62)
	// Passo 81: o bloco da delegação vem primeiro.
	const blocos = $derived([...data.blocos].sort((a, b) => Number(souDo(b)) - Number(souDo(a))));

	let nomeBloco = $state('');
	const tela = new Acoes('app:blocos');
	const { executar } = tela;

	async function criarBloco(evento: SubmitEvent) {
		evento.preventDefault();
		if (await executar(supabase.rpc('criar_bloco', { p_comite: data.comite.id, p_nome: nomeBloco }))) {
			nomeBloco = '';
			novoBloco?.fechar();
		}
	}
</script>

<section id="blocos" aria-labelledby="t-blocos">
	<div class="cartao-timbre">
		<h2 id="t-blocos">{t('Blocos')} <span class="selo">{blocos.length}</span></h2>
		{#if eu}
			<AcaoEmModal bind:this={novoBloco} rotulo={t('Novo bloco')} icone={Users} secundario={!!meuBloco} descricao={t('Um grupo de delegações que negocia junto. O redator propõe as mudanças nos textos por todas; quem cria o bloco é o primeiro redator.')}>
				<form class="formulario" onsubmit={criarBloco} aria-label={t('Novo bloco')}>
					<label class="campo">
						{t('Nome do novo bloco')}
						<input required maxlength="80" bind:value={nomeBloco} placeholder={t('Aliança dos Estados do Sahel')} />
					</label>
					{#if meuBloco}<p class="suave">{t('Sua delegação sai do bloco {nome}: cada delegação fica num bloco por vez.', { nome: meuBloco.nome })}</p>{/if}
					{#if tela.erro}<p class="erro">{tela.erro}</p>{/if}
					<div class="acoes">
						<button class="botao"><Plus aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Criar bloco')}</button>
						<button class="botao botao--secundario" type="button" onclick={() => novoBloco?.fechar()}>{t('Cancelar')}</button>
					</div>
				</form>
			</AcaoEmModal>
		{/if}
	</div>
	{#if tela.erro}<p class="erro" role="alert">{tela.erro}</p>{/if}
	<div class="propostas">
		{#each blocos as bloco (bloco.id)}
			{@const membro = souDo(bloco)}
			<article class={['cartao', membro && 'cartao--destaque']} aria-label={`Bloco ${bloco.nome}`}>
				<h3>{bloco.nome}{#if membro}{' '}<span class="selo selo--ok">{t('Seu bloco')}</span>{/if}</h3>
				<ul class="membros-do-bloco">
					{#each bloco.membros as m (m.delegacao?.id)}
						<li>
							<NomeDelegacao sigla={data.comite.sigla} delegacao={m.delegacao} />
							{#if m.redator}<span class="selo selo--info">{t('Redator')}</span>{/if}
						</li>
					{/each}
				</ul>
				{#each data.documentos.filter((d) => d.bloco_id === bloco.id) as d (d.id)}
					<p>
						<a href={`/documento/${d.id}`}>{nomeDoDocumento(d)}</a>
						<span class="selo {STATUS_DOCUMENTO[d.status].selo}">{STATUS_DOCUMENTO[d.status].rotulo}</span>
						<!-- Passo 57: a contagem das assinaturas, como na faixa do documento. -->
						<span class="detalhe">{(d.assinaturas[0]?.count ?? 0) === 1 ? t('1 assinatura') : t('{n} assinaturas', { n: d.assinaturas[0]?.count ?? 0 })}</span>
					</p>
				{/each}
				{#if eu}
					<div class="acoes">
						{#if membro}
							<!-- Passo 62: o bloco nunca fica sem redator (o banco passa a redação a quem está há mais tempo). -->
							{@const unicoRedator = souRedator(bloco) && redatoresDe(bloco).length === 1 && bloco.membros.length > 1}
							<!-- Passo 63: a conversa do bloco, só dos membros, na tela de mensagens. -->
							<a
								class="botao botao--pequeno"
								href={`/comite/${data.comite.sigla}/mensagens?conversa=bl:${bloco.id}`}
								{@attach dica(t('Mensagens só entre as delegações deste bloco.'))}><MessagesSquare aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Conversa do bloco')}</a
							>
							<!-- Passo 81: o que se faz de vez em quando fica num menu. -->
							<details class="mais-opcoes">
								<summary class="botao botao--secundario botao--pequeno" {@attach dica(t('Os redatores do bloco e a saída da sua delegação.'))}><Ellipsis aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Opções do bloco')}</summary>
								<div class="mais-opcoes-corpo">
									<!-- Passo 51: o redator passa ou divide a redação (definir_redator, passo 09). -->
									{#if souRedator(bloco)}
										<Escolha
											rotulo={t('Redatores')}
											botao={t('Mudar')}
											opcoes={bloco.membros.flatMap((m) => (m.delegacao ? [{ id: m.delegacao.id, nome: m.delegacao.nome, bandeira: m.delegacao.bandeira }] : []))}
											bind:escolhidos={() => redatores[bloco.id] ?? redatoresDe(bloco), (v) => (redatores[bloco.id] = v)}
											onpronto={() => salvarRedatores(bloco)}
										/>
										{#if bloco.membros.length > 1}
											<button
												class="botao botao--secundario botao--pequeno"
												type="button"
												{@attach dica(t('Escolher outra delegação do bloco para propor no lugar da sua.'))}
												onclick={() => {
													tela.erro = '';
													para = '';
													passando = bloco;
												}}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Passar a redação')}</button
											>
										{/if}
									{/if}
									<button
										class="botao botao--secundario botao--pequeno"
										type="button"
										{@attach dica(
											unicoRedator
												? t('Sua delegação deixa o bloco. A redação passa à delegação que está no bloco há mais tempo.')
												: t('Sua delegação deixa o bloco e volta a propor por conta própria.')
										)}
										onclick={() => executar(supabase.rpc('sair_bloco', { p_bloco: bloco.id }))}><LogOut aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Sair do bloco')}</button
									>
								</div>
							</details>
						{:else}
							<button
								class={['botao botao--pequeno', meuBloco && 'botao--secundario']}
								type="button"
								aria-label={`Entrar no bloco ${bloco.nome}`}
								{@attach dica(
									meuBloco
										? t('Sua delegação sai do bloco {nome}: cada delegação fica num bloco por vez.', { nome: meuBloco.nome })
										: t('Sua delegação entra no bloco, e o redator dele passa a propor por ela.')
								)}
								onclick={() => executar(supabase.rpc('entrar_bloco', { p_bloco: bloco.id }))}><LogIn aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Entrar no bloco')}</button
							>
						{/if}
					</div>
				{/if}
			</article>
		{:else}
			<p class="suave">
				{eu
					? t('Ainda não há blocos. Um bloco reúne delegações que negociam juntas, e o redator propõe por todas. Crie um em "Novo bloco" ou entre num bloco quando ele aparecer aqui.')
					: t('Ainda não há blocos.')}
			</p>
		{/each}
	</div>

	<Modal aberto={!!passando} rotulo="t-passar" classe="modal-acao" onclose={() => (passando = null)}>
		{#if passando}
			<h3 id="t-passar">{t('Passar a redação')} · {passando.nome}</h3>
			<p class="suave">{t('A delegação escolhida passa a propor pelo bloco, e a sua deixa de ser redatora.')}</p>
			<fieldset class="opcoes">
				<legend>{t('Para quem')}</legend>
				{#each passando.membros.filter((m) => m.delegacao && m.delegacao.id !== eu?.delegacao_id) as m (m.delegacao!.id)}
					<label class="opcao"
						><input type="radio" name="para" value={m.delegacao!.id} bind:group={para} />
						<span class="com-bandeira"><Bandeira codigo={m.delegacao!.bandeira} /> {m.delegacao!.nome}</span></label
					>
				{/each}
			</fieldset>
			{#if tela.erro}<p class="erro" role="alert">{tela.erro}</p>{/if}
			<div class="acoes">
				<button class="botao" type="button" onclick={passarRedacao} {@attach dica(para ? t('A delegação escolhida passa a ser a redatora do bloco.') : t('Escolha a delegação que recebe a redação.'), !para)}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Confirmar: passar a redação')}</button>
				<button class="botao botao--secundario" type="button" onclick={() => (passando = null)}>{t('Cancelar')}</button>
			</div>
		{/if}
	</Modal>
</section>
