<script lang="ts">
	// A ata da sessão guiada, com as mesmas partes da ata do app (imprimir/ata) e o que a pessoa fez.
	import { locale, t } from '#lib/i18n.svelte.ts';
	import { descreverPonto, SITUACAO_PONTO } from '#lib/sessao.ts';
	import { textoResultado } from '#lib/votacao.ts';
	import ListaVotos from '#lib/ui/ListaVotos.svelte';
	import { pais, RESOLUCAO } from '../exemplo.ts';
	import { contar, PRESIDE, SALA, type Guia } from './guia.svelte.ts';

	let { guia }: { guia: Guia } = $props();
	const quando = (e: keyof Guia['horas']) => new Date(guia.horas[e]!).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
</script>

<article class="folha guia-ata" aria-label={t('Ata da sessão')}>
	<p class="rotulo">{t('Conselho de Segurança')}</p>
	<h3>{t('Ata da sessão {n}', { n: 3 })}</h3>
	<p>{new Date(guia.horas.inicio!).toLocaleDateString(locale(), { dateStyle: 'full' })} · {quando('inicio')}–{quando('votacao')} · {t('Presidência')}: {pais(PRESIDE).nome}</p>

	<h4>{t('Presença')}</h4>
	<p>{t('{n} de {total} presentes', { n: guia.presentes.length, total: SALA.length })}: {SALA.map((d) => pais(d).nome).join(', ')}.</p>

	<h4>{t('Pontos e moções')}</h4>
	<p>
		{quando('mocao')} · {pais('fr').nome} · {descreverPonto({ tipo: 'informal_informal', minutos: 10 })} · {SITUACAO_PONTO[guia.mocao === 'aceita' ? 'aceito' : 'recusado']}
	</p>

	<h4>{t('Propostas decididas nos working papers')}</h4>
	<p>
		{quando('proposta')} · {pais('br').nome} · {t('anual')} → {t('semestral')} · <strong>{guia.aceita ? t('aceita') : t('recusada')}</strong>
	</p>

	<h4>{t('Votações')}</h4>
	<p>{quando('votacao')} · {RESOLUCAO}. {textoResultado(contar(guia.votos))}</p>
	<ListaVotos delegacoes={SALA.map(pais)} votos={Object.entries(guia.votos).map(([delegacao_id, escolha]) => ({ delegacao_id, escolha }))} tipo="substantiva" presentes={new Set(SALA)} />
</article>
