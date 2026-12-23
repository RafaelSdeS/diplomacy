<script lang="ts">
	// O aparelho de quem age em cada etapa: o que fazer e o que aconteceu depois. Os textos e as
	// dicas são os das telas do app.
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { respostasProntas, SELO_NOTA, STATUS_NOTA } from '#lib/crise.ts';
	import { descreverPonto } from '#lib/sessao.ts';
	import { situacaoDaDelegacao } from '#lib/situacao.ts';
	import { ESCOLHAS, textoResultado, type Escolha } from '#lib/votacao.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import Check from '@lucide/svelte/icons/check';
	import Hand from '@lucide/svelte/icons/hand';
	import Minus from '@lucide/svelte/icons/minus';
	import Send from '@lucide/svelte/icons/send';
	import Siren from '@lucide/svelte/icons/siren';
	import X from '@lucide/svelte/icons/x';
	import { pais, RESOLUCAO } from '../exemplo.ts';
	import { contar, NECESSARIO, SALA, type Guia, type Posicao } from './guia.svelte.ts';

	type Props = { guia: Guia; /** Faz a ação e cuida do foco, se o botão sair da tela. */ agir: (acao: () => void) => void; notas: string[] };
	let { guia, agir, notas }: Props = $props();

	let notaEscolhida = $state(0);
	const moderado = { fase: 'debate', noComite: { etapa: t('Debate'), agora: t('A França discursa. Você quer falar em seguida.') } };
	const POSICOES = $derived<{ posicao: Posicao; nome: string; selo: string; outras: number; dica: string }[]>([
		{ posicao: 'apoio', nome: t('Apoio'), selo: 'selo--ok', outras: 3, dica: t('Sua delegação concorda com esta proposta.') },
		{ posicao: 'ressalva', nome: t('Ressalva'), selo: 'selo--alerta', outras: 1, dica: t('Sua delegação aceita, mas com reservas.') },
		{ posicao: 'contra', nome: t('Contra'), selo: 'selo--erro', outras: 0, dica: t('Sua delegação não aceita esta proposta.') }
	]);
	const VOTOS = $derived<{ escolha: Escolha; Icone: typeof Check; dica: string }[]>([
		{ escolha: 'a_favor', Icone: Check, dica: t('Registra o voto da delegação a favor da proposta.') },
		{ escolha: 'contra', Icone: X, dica: t('Registra o voto da delegação contra a proposta.') },
		{ escolha: 'abstencao', Icone: Minus, dica: t('Registra que a delegação não vota nem a favor nem contra.') }
	]);

	/** O que mudou na sala por causa da ação, dito também ao leitor de tela. */
	const resposta = $derived.by((): { texto: string; detalhe?: string; tom?: string } | null => {
		if (guia.etapa === 'placa') return situacaoDaDelegacao({ ...moderado, placa: guia.placa });
		if (!guia.feita) return null;
		switch (guia.etapa) {
			case 'chamada':
				return { texto: t('Todas presentes'), detalhe: t('Há quórum, e a sessão pode começar.') };
			case 'palavra':
				return guia.orador
					? { texto: t('{delegacao} está com a palavra', { delegacao: pais(guia.orador).nome }), detalhe: t('O relógio anda no telão e no celular de todos.') }
					: { texto: t('Fala encerrada'), detalhe: t('Dê a palavra à próxima, ou siga em frente.') };
			case 'mocao':
				return guia.mocao === 'aceita'
					? { texto: t('A sala aprovou a moção'), detalhe: textoResultado(contar(guia.votosDaMocao)) }
					: { texto: t('Moção fora de ordem'), detalhe: t('O debate continua como estava, e o pedido fica na ata.') };
			case 'crise':
				return { texto: t('Crise lançada'), detalhe: t('O alerta chegou ao telão e a todos os celulares, com o prazo.') };
			case 'nota':
				return guia.nota?.respondida
					? { texto: t('A mesa respondeu'), detalhe: respostasProntas()[1] }
					: { texto: t('Nota enviada'), detalhe: t('Ela entrou na fila da mesa. Nenhuma se perde.') };
			case 'proposta':
				return !guia.decidida
					? { texto: t('Posição marcada'), detalhe: t('Quem preside ouve a sala e decide.') }
					: guia.aceita
						? { texto: t('A Noruega aceitou a proposta'), detalhe: t('A mudança já está no texto, para todos.') }
						: { texto: t('A Noruega não aceitou a proposta'), detalhe: t('Com uma delegação contra, não há consenso: o texto fica como estava.') };
			case 'votacao':
				return { texto: `${t('Voto da sua delegação:')} ${ESCOLHAS[guia.voto!]}`, detalhe: textoResultado(contar(guia.votos)) };
			default:
				return null;
		}
	});
</script>

{#if guia.etapa === 'chamada'}
	<ul class="chamada">
		{#each SALA as d (d)}
			{@const presente = guia.presentes.includes(d)}
			<li>
				<button class="chamada-item" type="button" aria-pressed={presente} onclick={() => guia.marcar(d)} {@attach dica(t('Um toque alterna entre presente e ausente.'))}>
					<span><Bandeira codigo={d} /> {pais(d).nome}</span>
					<span class={['selo', presente && 'selo--ok']} aria-hidden="true">{presente ? t('Presente') : t('Ausente')}</span>
				</button>
			</li>
		{/each}
	</ul>
	<p>
		{t('Presentes: {n} de {total}', { n: guia.presentes.length, total: SALA.length })} · {t('Quórum')}: {NECESSARIO}
		<span class={['selo', guia.presentes.length >= NECESSARIO ? 'selo--ok' : 'selo--alerta']}>{guia.presentes.length >= NECESSARIO ? t('Há quórum') : t('Sem quórum')}</span>
	</p>
{:else if guia.etapa === 'placa'}
	<div class="acoes-da-delegacao">
		<button
			class={['botao', guia.placa && 'botao--secundario']}
			type="button"
			onclick={() => (guia.placa = !guia.placa)}
			{@attach dica(guia.placa ? t('Retira o pedido de palavra da delegação.') : t('Pede a palavra; a presidência escolhe quem fala entre as placas.'))}
			><Hand aria-hidden="true" size={20} strokeWidth={1.75} /> {guia.placa ? t('Baixar placa') : t('Levantar placa')}</button
		>
	</div>
{:else if guia.etapa === 'palavra'}
	<div class="guia-lista" role="group" aria-label={t('Placas levantadas')}>
		{#each guia.placas as d (d)}
			<button class="botao botao--secundario" type="button" onclick={() => agir(() => guia.darPalavra(d))} {@attach dica(t('Esta delegação passa a falar, e o cronômetro começa.'))}
				><Bandeira codigo={d} /> {t('Dar a palavra a {delegacao}', { delegacao: pais(d).nome })}</button
			>
		{/each}
		{#if guia.orador}
			<button class="botao botao--secundario" type="button" onclick={() => agir(() => guia.darPalavra(null))} {@attach dica(t('A delegação deixa de falar, e o cronômetro para.'))}
				><X aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Encerrar fala')}</button
			>
		{/if}
	</div>
{:else if guia.etapa === 'mocao'}
	<div class="cartao">
		<p class="destaque">{descreverPonto({ tipo: 'informal_informal', minutos: 10 })}</p>
		<p class="suave"><Bandeira codigo="fr" /> {pais('fr').nome} · {t('Debate livre, sem o bureau, por alguns minutos.')}</p>
		{#if guia.mocao === 'aberta'}
			<div class="acoes">
				<button class="botao" type="button" onclick={() => agir(() => guia.decidirMocao(true))} {@attach dica(t('A sala vota esta moção agora.'))}
					><Check aria-hidden="true" size={18} strokeWidth={2} /> {t('Votar')}</button
				>
				<button class="botao botao--secundario" type="button" onclick={() => agir(() => guia.decidirMocao(false))} {@attach dica(t('A presidência não concede o pedido.'))}
					><X aria-hidden="true" size={18} strokeWidth={2} /> {t('Fora de ordem')}</button
				>
			</div>
		{/if}
	</div>
{:else if guia.etapa === 'crise'}
	<div class="cartao alerta-crise">
		<p class="rotulo">{t('Crise · urgente')}</p>
		<p class="destaque">{t('Barragem rompida na fronteira')}</p>
		<p>{t('A água desce para Moçambique. O comitê tem 15 minutos para responder.')}</p>
		{#if !guia.crise}
			<button class="botao" type="button" onclick={() => agir(() => guia.lancarCrise())} {@attach dica(t('O alerta aparece agora no telão e no aparelho de cada delegação.'))}
				><Siren aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Lançar crise')}</button
			>
		{/if}
	</div>
{:else if guia.etapa === 'nota'}
	{#if guia.nota}
		{@const status = guia.nota.respondida ? 'aprovada' : 'pendente'}
		<ul class="conheca-notas guia-nota">
			<li>
				<span><strong><Bandeira codigo="mz" /> {pais('mz').nome}</strong> {notas[guia.nota.texto]}</span>
				<span class={['selo', SELO_NOTA[status]]}>{STATUS_NOTA[status]}</span>
			</li>
		</ul>
	{:else}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				agir(() => guia.enviarNota(notaEscolhida));
			}}
		>
			<fieldset class="opcoes">
				<legend>{t('O que Moçambique faz')}</legend>
				{#each notas as texto, n (texto)}
					<label class="opcao"><input type="radio" name="nota" value={n} bind:group={notaEscolhida} /> {texto}</label>
				{/each}
			</fieldset>
			<button class="botao" {@attach dica(t('A nota vai para a fila da mesa, e a resposta volta para cá.'))}
				><Send aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Enviar à crise')}</button
			>
		</form>
	{/if}
{:else if guia.etapa === 'proposta'}
	<div class="folha guia-folha">
		<p class="rotulo">{t('Working paper')} · {RESOLUCAO}</p>
		<p class={[!guia.decidida && 'diferenca']}>
			<span class="numero">1.</span>
			{t('Solicita aos Estados-membros um relatório')}
			{#if !guia.decidida}<del>{t('anual')}</del> <ins>{t('semestral')}</ins>{:else}<strong>{guia.aceita ? t('semestral') : t('anual')}</strong>{/if}
			{t('sobre as bacias que atravessam fronteiras;')}
		</p>
		<p class="conheca-proposta">
			<span><Bandeira codigo="br" /> {t('Proposta de {delegacao}', { delegacao: pais('br').nome })}</span>
			<span>
				{#each POSICOES as p (p.posicao)}
					{@const n = p.outras + (guia.posicao === p.posicao ? 1 : 0)}
					{#if n}<span class={['selo', p.selo]}>{p.nome} {n}</span>{' '}{/if}
				{/each}
			</span>
		</p>
	</div>
	{#if !guia.decidida}
		<div class="acoes-da-delegacao" role="group" aria-label={t('A posição da sua delegação')}>
			{#each POSICOES as p (p.posicao)}
				<button
					class={['botao', guia.posicao !== p.posicao && 'botao--secundario']}
					type="button"
					aria-pressed={guia.posicao === p.posicao}
					onclick={() => guia.marcarPosicao(p.posicao)}
					{@attach dica(p.dica)}>{p.nome}</button
				>
			{/each}
		</div>
	{/if}
{:else if guia.etapa === 'votacao' && !guia.voto}
	<div class="acoes-da-delegacao">
		{#each VOTOS as v (v.escolha)}
			<button class="botao" type="button" onclick={() => agir(() => guia.votar(v.escolha))} {@attach dica(v.dica)}
				><v.Icone aria-hidden="true" size={18} strokeWidth={2} /> {ESCOLHAS[v.escolha]}</button
			>
		{/each}
	</div>
{/if}

<div class={['guia-resposta', resposta?.tom && `minha-vez--${resposta.tom}`]} aria-live="polite">
	{#if resposta}
		<p class="minha-vez-frase">{resposta.texto}</p>
		{#if resposta.detalhe}<p class="suave">{resposta.detalhe}</p>{/if}
	{/if}
</div>
