import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Passo 95: os blocos moram na aba Comitê; o endereço antigo leva a eles.
export const load: PageLoad = ({ params }) => redirect(307, `/comite/${params.sigla}#blocos`);
