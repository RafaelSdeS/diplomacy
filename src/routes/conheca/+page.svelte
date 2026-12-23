<script lang="ts">
	// Passo 85: a página de apresentação, para quem chega sem conta (o "/" sem sessão traz para cá).
	// As ilustrações são as peças do próprio app com dados de exemplo, não capturas: seguem o tema e
	// o idioma, e não pesam no aparelho. São só para ver: nada nelas recebe clique.
	import '@fontsource/spectral/latin-400.css';
	import '@fontsource/spectral/latin-400-italic.css';
	import { tituloDaAba, ENCARREGADO } from '#lib/titulo.svelte.ts';
	import { locale, t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import type { Escolha } from '#lib/votacao.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import GradeVotos from '#lib/ui/GradeVotos.svelte';
	import LogIn from '@lucide/svelte/icons/log-in';
	import Mail from '@lucide/svelte/icons/mail';
	import Gavel from '@lucide/svelte/icons/gavel';
	import Check from '@lucide/svelte/icons/check';

	const regioes = $derived(new Intl.DisplayNames([locale()], { type: 'region' }));
	const pais = (codigo: string) => ({ id: codigo, nome: regioes.of(codigo.toUpperCase()) ?? codigo, bandeira: codigo });

	const RESOLUCAO = 'CSNU/RES/3';
	const FILA = ['jp', 'mz', 'ec'];
	const SIGNATARIOS = ['br', 'mz', 'ec'];
	const VOTOS: [string, Escolha][] = [
		['br', 'a_favor'],
		['fr', 'a_favor'],
		['jp', 'a_favor'],
		['mz', 'a_favor'],
		['no', 'abstencao'],
		['ec', 'a_favor']
	];

	const contato = $derived(`mailto:${ENCARREGADO.email}?subject=${encodeURIComponent(t('Diplomacy no meu evento'))}`);

	const papeis = $derived([
		[t('Mesa'), t('Chamada, quórum, pontos e moções e votações num painel só. A ata de cada sessão sai pronta para imprimir.')],
		[t('Presidência'), t('O painel mostra quem levantou a placa, os relógios e só o que está em ordem. Quem nunca presidiu não se perde no procedimento.')],
		[t('Delegações'), t('Placa, votos, bilhetes e documentos no celular, sem sair da cadeira. Cada uma sabe quem preside e o que acontece agora.')],
		[t('Press'), t('Matérias, entrevistas e coletiva no mesmo lugar, com o plantão no telão.')],
		[t('Organização'), t('Inscrições, distribuição dos países, crachás com QR, check-in e certificados. Durante o evento, todos os comitês ao vivo numa tela.')]
	]);
	const garantias = $derived([
		[t('Nada para instalar'), t('É um site: abre no navegador do celular, do notebook e do projetor.')],
		[t('Aguenta internet ruim'), t('O que a pessoa envia sem rede fica guardado no aparelho e sai sozinho quando a conexão volta.')],
		[t('As regras do seu comitê'), t('Veto, unanimidade, maiorias e número de assinaturas se ajustam em cada comitê.')],
		[t('Português e inglês'), t('Cada pessoa escolhe o idioma, o tema claro ou escuro e o tamanho do texto.')],
		[t('Cada um vê o que lhe cabe'), t('O próprio banco confere o papel de cada pessoa antes de mostrar ou gravar qualquer coisa.')],
		[t('Dados com prazo para sair'), t('As contas e tudo o que é privado são apagados depois do evento, como pede a LGPD.')]
	]);
</script>

<svelte:head>
	<title>{tituloDaAba(t('Conheça o app'))}</title>
</svelte:head>

{#snippet acoes()}
	<div class="acoes">
		<a class="botao botao--grande" href="/entrar" {@attach dica(t('Para quem já tem conta no evento.'))}
			><LogIn aria-hidden="true" size={20} strokeWidth={1.75} /> {t('Entrar')}</a
		>
		<a class="botao botao--secundario botao--grande" href={contato} {@attach dica(t('Abre um e-mail para quem faz o Diplomacy.'))}
			><Mail aria-hidden="true" size={20} strokeWidth={1.75} /> {t('Levar para o meu evento')}</a
		>
	</div>
{/snippet}

<div class="conheca">
	<section class="conheca-abertura" aria-labelledby="t-conheca">
		<div>
			<h1 id="t-conheca">{t('Da placa levantada à resolução aprovada')}</h1>
			<p class="conheca-resumo">
				{t('O Diplomacy é o app de uma simulação da ONU. A sessão, os documentos, as mensagens, a crise e a press ficam num lugar só, e ninguém precisa abrir o WhatsApp no meio do debate.')}
			</p>
			{@render acoes()}
		</div>

		<figure class="conheca-mostra">
			<div class="conheca-telao">
				<div class="conheca-telao-topo">
					<p><strong>{t('Conselho de Segurança')}</strong><br />{t('Sessão {n}', { n: 3 })}</p>
					<p><Gavel aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Preside')}: {pais('no').nome}</p>
				</div>
				<div class="conheca-telao-orador">
					<p class="rotulo">{t('Com a palavra')}</p>
					<p class="conheca-telao-nome"><Bandeira codigo="fr" /> {pais('fr').nome}</p>
					<p class="conheca-telao-tempo">0:47</p>
				</div>
				<div class="conheca-telao-fila">
					<p class="rotulo">{t('A seguir')}</p>
					<ol>
						{#each FILA as codigo (codigo)}
							<li><Bandeira {codigo} /> {pais(codigo).nome}</li>
						{/each}
					</ol>
				</div>
			</div>
			<figcaption>{t('O telão do comitê. Quem levanta a placa no celular entra na fila.')}</figcaption>
		</figure>
	</section>

	<section class="conheca-secao" aria-labelledby="t-documentos">
		<h2 id="t-documentos">{t('Do debate ao texto, sem papel perdido')}</h2>
		<div class="conheca-pecas">
			<article class="conheca-documento">
				<h3>{t('Um documento só, escrito pela sala')}</h3>
				<p>{t('Os blocos propõem e cada delegação marca a sua posição. Quando quem preside aceita, a mudança entra no texto, e o projeto sai montado com as assinaturas.')}</p>
				<figure class="conheca-mostra">
					<div class="folha">
						<p class="rotulo">{t('Projeto de resolução')} · {RESOLUCAO}</p>
						<p class="linha-do-comite">{t('O Conselho de Segurança,')}</p>
						<p class="preambular">{t('Recordando que o acesso à água é condição para a paz,')}</p>
						<p class="preambular">{t('Preocupado com as secas que atingem mais de um país ao mesmo tempo,')}</p>
						<p class="diferenca"><span class="numero">1.</span> {t('Solicita aos Estados-membros um relatório')} <del>{t('anual')}</del> <ins>{t('semestral')}</ins> {t('sobre as bacias que atravessam fronteiras;')}</p>
						<p class="conheca-proposta">
							<span class="com-bandeira"><Bandeira codigo="mz" /> {t('Proposta de {delegacao}', { delegacao: pais('mz').nome })}</span>
							<span class="selo selo--ok"><Check aria-hidden="true" size={16} /> {t('Com consenso')}</span>
						</p>
						<p><span class="numero">2.</span> {t('Convida os países vizinhos a partilhar os dados de chuva e de vazão;')}</p>
						<p><span class="numero">3.</span> {t('Decide continuar a tratar da questão.')}</p>
						<p class="signatarios">
							{t('Assinaturas')}:
							<span class="bandeiras">{#each SIGNATARIOS as codigo (codigo)}<Bandeira {codigo} />{/each}</span>
							{new Intl.ListFormat(locale()).format(SIGNATARIOS.map((c) => pais(c).nome))}
						</p>
					</div>
					<figcaption>{t('Uma proposta em debate, com o que sai e o que entra.')}</figcaption>
				</figure>
			</article>

			<article>
				<h3>{t('Votos contados na hora')}</h3>
				<p>{t('Cada delegação vota no celular, e o app aplica a maioria do comitê.')}</p>
				<figure class="conheca-mostra">
					<div class="cartao">
						<div class="cartao-timbre">
							<span class="codigo-doc">{RESOLUCAO}</span>
							<span class="carimbo">{t('Aprovada')}</span>
						</div>
						<GradeVotos delegacoes={VOTOS.map(([codigo]) => pais(codigo))} votos={VOTOS.map(([codigo, escolha]) => ({ delegacao_id: codigo, escolha }))} encerrada compacta />
					</div>
					<figcaption>{t('O resultado, com o voto de cada uma.')}</figcaption>
				</figure>
			</article>

			<article>
				<h3>{t('A crise com prazo e resposta')}</h3>
				<p>{t('A mesa lança a crise com um toque. As notas das delegações chegam numa fila, e nenhuma se perde.')}</p>
				<figure class="conheca-mostra">
					<div class="cartao alerta-crise">
						<p class="rotulo">{t('Crise · urgente')}</p>
						<p class="destaque">{t('Barragem rompida na fronteira')}</p>
						<p class="alerta-crise-prazo">14:20</p>
						<p>{t('O comitê tem até o fim do prazo para responder.')}</p>
					</div>
					<figcaption>{t('O alerta que aparece para todo o comitê.')}</figcaption>
				</figure>
			</article>
		</div>
	</section>

	<section class="conheca-secao" aria-labelledby="t-papeis">
		<h2 id="t-papeis">{t('O que muda para cada um')}</h2>
		<dl class="ficha">
			{#each papeis as [papel, texto] (papel)}
				<div>
					<dt>{papel}</dt>
					<dd>{texto}</dd>
				</div>
			{/each}
		</dl>
	</section>

	<section class="conheca-secao" aria-labelledby="t-garantias">
		<h2 id="t-garantias">{t('Pensado para o dia do evento')}</h2>
		<ul class="conheca-garantias">
			{#each garantias as [titulo, texto] (titulo)}
				<li><strong>{titulo}</strong> {texto}</li>
			{/each}
		</ul>
	</section>

	<section class="conheca-fim" aria-labelledby="t-fim">
		<h2 id="t-fim">{t('Leve o Diplomacy para a sua simulação')}</h2>
		<p>{t('Não há cadastro aberto: a organização monta a edição e cria as contas. Escreva para combinar uma sessão de teste.')}</p>
		{@render acoes()}
		<p class="conheca-links"><a href="/sobre">{t('Sobre o Diplomacy')}</a> · <a href="/privacidade">{t('Aviso de privacidade')}</a></p>
	</section>
</div>
