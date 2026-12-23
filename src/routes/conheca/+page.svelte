<script lang="ts">
	// Passo 85: a página de apresentação, para quem chega sem conta (o "/" sem sessão traz para cá).
	// Passo 87: por que trocar o que já se usa e como testar. As ilustrações são as peças do próprio
	// app com dados de exemplo, não capturas: seguem o tema e o idioma, e não pesam no aparelho.
	import '@fontsource/spectral/latin-400.css';
	import '@fontsource/spectral/latin-400-italic.css';
	import { tituloDaAba, ENCARREGADO } from '#lib/titulo.svelte.ts';
	import { locale, t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { SELO_NOTA, STATUS_NOTA, type StatusNota } from '#lib/crise.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import LogIn from '@lucide/svelte/icons/log-in';
	import Mail from '@lucide/svelte/icons/mail';
	import Check from '@lucide/svelte/icons/check';
	import Hand from '@lucide/svelte/icons/hand';
	import Experimente from './Experimente.svelte';

	const regioes = $derived(new Intl.DisplayNames([locale()], { type: 'region' }));
	const pais = (codigo: string) => regioes.of(codigo.toUpperCase()) ?? codigo;

	const RESOLUCAO = 'CSNU/RES/3';
	const SIGNATARIOS = ['br', 'mz', 'ec'];

	// O e-mail já vem com o que é preciso saber para combinar uma sessão de teste.
	const contato = $derived(
		`mailto:${ENCARREGADO.email}?subject=${encodeURIComponent(t('Diplomacy no meu evento'))}&body=${encodeURIComponent(
			[t('Nome do evento:'), t('Data prevista:'), t('Quantas pessoas no teste:')].join('\r\n')
		)}`
	);

	const trocas = $derived([
		[t('O tempo passa e o comitê não decide.'), t('Cada proposta mostra quem apoia e quem é contra, e quem preside decide.')],
		[t('Muita gente edita o mesmo arquivo ao mesmo tempo.'), t('Um documento por item da agenda, com propostas no lugar de edições soltas.')],
		[t('A nota de crise em papel se perde.'), t('As notas chegam à mesa numa fila, e cada delegação recebe a resposta da sua.')],
		[t('Avisos no WhatsApp, no Drive e no Instagram.'), t('Avisos, bilhetes e matérias num lugar só, sem sair do papel de delegado.')],
		[t('Países, presença e certificados feitos à mão.'), t('Inscrições importadas, países distribuídos, crachás e certificados prontos.')],
		[t('Cada edição começa do zero.'), t('O arquivo da edição fica para a próxima equipe.')]
	]);
	const notas = $derived<[string, string, StatusNota][]>([
		['ec', t('Pede barcos para retirar as famílias'), 'aprovada'],
		['jp', t('Oferece engenheiros para conter a água'), 'em_analise'],
		['br', t('Propõe uma reunião com os dois países'), 'pendente']
	]);
	const papeis = $derived([
		[t('Mesa'), t('Chamada, quórum, pontos e moções e votações num painel só. A ata de cada sessão sai pronta para imprimir.')],
		[t('Presidência'), t('O painel mostra quem levantou a placa, os relógios e só o que está em ordem. Quem nunca presidiu não se perde no procedimento.')],
		[t('Delegações'), t('Placa, votos, bilhetes e documentos no celular, sem sair da cadeira. Cada uma sabe quem preside e o que acontece agora.')],
		[t('Press'), t('Matérias, entrevistas e coletiva no mesmo lugar, com o plantão no telão.')],
		[t('Organização'), t('Inscrições, distribuição dos países, crachás com QR, check-in e certificados. Durante o evento, todos os comitês ao vivo numa tela.')]
	]);
	const duvidas = $derived([
		[t('Quanto custa?'), t('Nada para o evento. Num evento grande, o banco de dados pode precisar do plano pago naquele mês, e isso se combina antes.')],
		[t('Precisa instalar alguma coisa?'), t('Não. É um site: abre no navegador do celular, do notebook e do projetor.')],
		[t('E se a internet cair?'), t('O que a pessoa envia fica guardado no aparelho e sai sozinho quando a conexão volta. Para uma queda longa, há um roteiro para seguir em papel.')],
		[t('Serve para as regras do meu comitê?'), t('Veto, unanimidade, maiorias e número de assinaturas se ajustam em cada comitê.')],
		[t('Funciona em inglês?'), t('Sim, para delegações, mesa e press. As telas da secretaria são só em português.')],
		[t('O que acontece com os dados das pessoas?'), t('Cada pessoa vê só o que o papel dela permite. As contas e tudo o que é privado são apagados depois do evento, como pede a LGPD.')]
	]);

	const irAoTeste = () => document.getElementById('experimente')?.focus();
</script>

<svelte:head>
	<title>{tituloDaAba(t('Conheça o app'))}</title>
</svelte:head>

{#snippet levar()}
	<a class="botao botao--secundario botao--grande" href={contato} {@attach dica(t('Abre um e-mail para quem faz o Diplomacy.'))}
		><Mail aria-hidden="true" size={20} strokeWidth={1.75} /> {t('Levar para o meu evento')}</a
	>
{/snippet}
{#snippet entrar()}
	<a class="botao botao--grande" href="/entrar" {@attach dica(t('Para quem já tem conta no evento.'))}
		><LogIn aria-hidden="true" size={20} strokeWidth={1.75} /> {t('Entrar')}</a
	>
{/snippet}

<div class="conheca">
	<div class="conheca-abertura">
		<div>
			<h1>{t('Da placa levantada à resolução aprovada')}</h1>
			<p class="conheca-resumo">
				{t('Numa simulação da ONU, o tempo some em contagem de votos, notas de crise em papel e documentos que ninguém fecha. O Diplomacy cuida do procedimento, e o comitê fica com o debate.')}
			</p>
			<p class="conheca-resumo"><strong>{t('Gratuito para o evento.')}</strong></p>
			<div class="acoes">{@render entrar()}{@render levar()}</div>
		</div>
		<Experimente {contato} />
	</div>

	<section class="conheca-secao" aria-labelledby="t-trocar">
		<h2 id="t-trocar">{t('Por que trocar o que você já usa')}</h2>
		<table class="conheca-trocas">
			<thead>
				<tr><th scope="col">{t('Hoje')}</th><th scope="col">{t('Com o Diplomacy')}</th></tr>
			</thead>
			<tbody>
				{#each trocas as [hoje, depois] (hoje)}
					<tr><td>{hoje}</td><td>{depois}</td></tr>
				{/each}
			</tbody>
		</table>
	</section>

	<section class="conheca-secao" aria-labelledby="t-documentos">
		<h2 id="t-documentos">{t('Do debate ao texto, sem papel perdido')}</h2>
		<div class="conheca-pecas">
			<article>
				<h3>{t('Um documento só, escrito pela sala')}</h3>
				<p>{t('Os blocos propõem e cada delegação marca a sua posição. Quando quem preside aceita, a mudança entra no texto, e o projeto sai montado com as assinaturas.')}</p>
				<figure>
					<div class="folha">
						<p class="rotulo">{t('Projeto de resolução')} · {RESOLUCAO}</p>
						<p class="linha-do-comite">{t('O Conselho de Segurança,')}</p>
						<p class="preambular">{t('Recordando que o acesso à água é condição para a paz,')}</p>
						<p class="preambular">{t('Preocupado com as secas que atingem mais de um país ao mesmo tempo,')}</p>
						<p class="diferenca"><span class="numero">1.</span> {t('Solicita aos Estados-membros um relatório')} <del>{t('anual')}</del> <ins>{t('semestral')}</ins> {t('sobre as bacias que atravessam fronteiras;')}</p>
						<p class="conheca-proposta">
							<span class="com-bandeira"><Bandeira codigo="mz" /> {t('Proposta de {delegacao}', { delegacao: pais('mz') })}</span>
							<span class="selo selo--ok"><Check aria-hidden="true" size={16} /> {t('Com consenso')}</span>
						</p>
						<p><span class="numero">2.</span> {t('Convida os países vizinhos a partilhar os dados de chuva e de vazão;')}</p>
						<p><span class="numero">3.</span> {t('Decide continuar a tratar da questão.')}</p>
						<p class="signatarios">
							{t('Assinaturas')}:
							<span class="bandeiras">{#each SIGNATARIOS as codigo (codigo)}<Bandeira {codigo} />{/each}</span>
							{new Intl.ListFormat(locale()).format(SIGNATARIOS.map(pais))}
						</p>
					</div>
					<figcaption>{t('Uma proposta em debate, com o que sai e o que entra.')}</figcaption>
				</figure>
			</article>

			<article>
				<h3>{t('A crise com prazo e resposta')}</h3>
				<p>{t('A mesa lança a crise com um toque. As notas das delegações chegam numa fila, e nenhuma se perde.')}</p>
				<figure>
					<div class="cartao alerta-crise">
						<p class="rotulo">{t('Crise · urgente')}</p>
						<p class="destaque">{t('Barragem rompida na fronteira')}</p>
						<p class="alerta-crise-prazo">14:20</p>
						<p>{t('O comitê tem até o fim do prazo para responder.')}</p>
					</div>
					<ul class="conheca-notas">
						{#each notas as [codigo, texto, status] (codigo)}
							<li>
								<span><strong><Bandeira {codigo} /> {pais(codigo)}</strong> {texto}</span>
								<span class={['selo', SELO_NOTA[status]]}>{STATUS_NOTA[status]}</span>
							</li>
						{/each}
					</ul>
					<figcaption>{t('O alerta que o comitê vê e a fila de notas da mesa.')}</figcaption>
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

	<section class="conheca-secao" aria-labelledby="t-testar">
		<h2 id="t-testar">{t('Como testar')}</h2>
		<ol class="conheca-etapas">
			<li>
				<h3>{t('Agora, nesta página')}</h3>
				<p>{t('Levante a placa, receba a palavra e vote. Leva um minuto e não pede conta.')}</p>
				<button class="botao botao--secundario" type="button" onclick={irAoTeste} {@attach dica(t('Volta ao teste, no começo da página.'))}
					><Hand aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Fazer o teste')}</button
				>
			</li>
			<li>
				<h3>{t('Com a sua equipe, em até 2 horas')}</h3>
				<p>{t('Um comitê de treino com seis delegações e um cenário pronto, da chamada à votação. Basta um celular por pessoa e um projetor.')}</p>
				<a class="botao" href={contato} {@attach dica(t('Abre um e-mail já escrito: complete o evento, a data e o número de pessoas.'))}
					><Mail aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Combinar uma sessão de teste')}</a
				>
			</li>
			<li>
				<h3>{t('Na sua edição')}</h3>
				<p>{t('A organização monta os comitês, importa as inscrições e entrega os crachás. Cada pessoa entra lendo o QR do seu.')}</p>
			</li>
		</ol>
	</section>

	<section class="conheca-secao" aria-labelledby="t-duvidas">
		<h2 id="t-duvidas">{t('Dúvidas de quem organiza')}</h2>
		<div class="conheca-duvidas">
			{#each duvidas as [pergunta, resposta] (pergunta)}
				<details>
					<summary>{pergunta}</summary>
					<p>{resposta}</p>
				</details>
			{/each}
		</div>
	</section>

	<section class="conheca-fim" aria-labelledby="t-fim">
		<h2 id="t-fim">{t('Leve o Diplomacy para a sua simulação')}</h2>
		<p>{t('É gratuito para o evento. Não há cadastro aberto: a organização monta a edição e cria as contas. Escreva para combinar uma sessão de teste.')}</p>
		<div class="acoes">{@render entrar()}{@render levar()}</div>
		<p class="conheca-links"><a href="/sobre">{t('Sobre o Diplomacy')}</a> · <a href="/privacidade">{t('Aviso de privacidade')}</a></p>
	</section>
</div>
