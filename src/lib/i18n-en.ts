// Traduções para o inglês, com o texto em português como chave (veja i18n.svelte.ts). Os
// comitês em inglês usam estas telas; as da secretaria ficam só em português. Cada área tem
// o seu arquivo em i18n-en/: o texto de mais de uma área fica em comum.ts, e o que só o
// banco diz, em banco.ts. O teste i18n.test.ts confere que todo texto marcado no código tem
// tradução, e que toda tradução é usada.
import { BANCO } from './i18n-en/banco.ts';
import { COMUM } from './i18n-en/comum.ts';
import { CONVERSAS } from './i18n-en/conversas.ts';
import { CRISE } from './i18n-en/crise.ts';
import { DOCUMENTOS } from './i18n-en/documentos.ts';
import { PRESS } from './i18n-en/press.ts';
import { SESSAO } from './i18n-en/sessao.ts';
import { SESSAO_GUIADA } from './i18n-en/sessao-guiada.ts';
import { TELAS } from './i18n-en/telas.ts';

export const EN: Record<string, string> = { ...COMUM, ...SESSAO, ...DOCUMENTOS, ...CONVERSAS, ...CRISE, ...PRESS, ...SESSAO_GUIADA, ...TELAS, ...BANCO };

export { EN_PADROES } from './i18n-en/banco.ts';
