// O que a apresentação e a sessão guiada têm em comum (passos 87 e 89): os países de exemplo e o
// e-mail de contato, que já vem com o que é preciso saber para combinar uma sessão de teste.
import { locale, t } from '#lib/i18n.svelte.ts';
import { ENCARREGADO } from '#lib/titulo.svelte.ts';

export const RESOLUCAO = 'CSNU/RES/3';

export const pais = (codigo: string) => ({
	id: codigo,
	nome: new Intl.DisplayNames([locale()], { type: 'region' }).of(codigo.toUpperCase()) ?? codigo,
	bandeira: codigo
});

export const contato = () =>
	`mailto:${ENCARREGADO.email}?subject=${encodeURIComponent(t('Diplomacy no meu evento'))}&body=${encodeURIComponent(
		[t('Nome do evento:'), t('Data prevista:'), t('Quantas pessoas no teste:')].join('\r\n')
	)}`;
