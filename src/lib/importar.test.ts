import { describe, expect, it } from 'vitest';
import { adivinharColunas, distribuir, lerCarimbo, lerCsv, montarConvites, resumir, trocar, type Contexto, type Pessoa, type Vagas } from './importar.ts';

const CSV = `Carimbo de data/hora,Nome completo,Endereço de e-mail,Comitê,País representado
2027-05-01 10:00,"Silva, Ana",ana@exemplo.test,CSNU-T,Brasil

2027-05-01 10:05,Beto,BETO@exemplo.test,conselho de segurança (teste),eua
2027-05-01 10:06,Caio,caio@exemplo,CSNU-T,Brasil
2027-05-01 10:07,Ana de novo,ana@exemplo.test,CSNU-T,Brasil
2027-05-01 10:08,Duda,duda@exemplo.test,XYZ,Brasil
2027-05-01 10:09,Eva,eva@exemplo.test,CSNU-T,Atlântida
2027-05-01 10:10,Fábio,fabio@exemplo.test,CSNU-T,Brasil
`;

const ctx: Contexto = {
	evento: 'e1',
	comites: [{ id: 'c1', sigla: 'CSNU-T', nome: 'Conselho de Segurança (teste)' }],
	delegacoes: [
		{ id: 'd1', nome: 'Brasil', comite_id: 'c1', vagas: 2, livres: 2 },
		{ id: 'd2', nome: 'EUA', comite_id: 'c1', vagas: 1, livres: 1 }
	],
	existentes: new Set(['fabio@exemplo.test|delegado|c1'])
};

describe('importação do CSV', () => {
	it('lê aspas, vírgulas dentro de campos e ignora linhas vazias', () => {
		const linhas = lerCsv(CSV);
		expect(linhas).toHaveLength(8);
		expect(linhas[1][1]).toBe('Silva, Ana');
		expect(lerCsv('a;b\r\n"x;y";"dito ""assim"""\r\n')).toEqual([
			['a', 'b'],
			['x;y', 'dito "assim"']
		]);
	});

	it('adivinha as colunas pelo cabeçalho do Google Forms', () => {
		expect(adivinharColunas(lerCsv(CSV)[0])).toEqual({ nome: 1, email: 2, papel: -1, comite: 3, delegacao: 4, opcao1: -1, opcao2: -1, opcao3: -1, inscricao: 0 });
	});

	it('monta os convites e aponta e-mails inválidos, repetidos e nomes desconhecidos', () => {
		const [cabecalho, ...linhas] = lerCsv(CSV);
		const { convites, problemas } = montarConvites(linhas, adivinharColunas(cabecalho), ctx);
		expect(convites).toEqual([
			{ email: 'ana@exemplo.test', nome: 'Silva, Ana', papel: 'delegado', evento_id: 'e1', comite_id: 'c1', delegacao_id: 'd1' },
			{ email: 'beto@exemplo.test', nome: 'Beto', papel: 'delegado', evento_id: 'e1', comite_id: 'c1', delegacao_id: 'd2' }
		]);
		expect(problemas.map((p) => p.mensagem)).toEqual([
			'e-mail inválido: "caio@exemplo"',
			'repetida no arquivo: ana@exemplo.test',
			'comitê desconhecido: "XYZ"',
			'delegação desconhecida em CSNU-T: "Atlântida"',
			'já convidado: fabio@exemplo.test'
		]);
	});

	it('o país fixo ocupa a vaga, e o país cheio só avisa (passo 72)', () => {
		const cheio = { ...ctx, existentes: new Set<string>() };
		const linhas = [
			['a@exemplo.test', 'CSNU-T', 'EUA'],
			['b@exemplo.test', 'CSNU-T', 'eua']
		];
		const mapa = { ...adivinharColunas(['E-mail', 'Comitê', 'País']) };
		const { convites, avisos, vagas } = montarConvites(linhas, mapa, cheio);
		expect(convites.map((c) => c.email)).toEqual(['a@exemplo.test', 'b@exemplo.test']);
		expect(avisos[0].mensagem).toBe('passa das vagas em CSNU-T: EUA já tem 1 de 1');
		expect(vagas.get('d2')!.livres).toBe(-1);
	});
});

describe('pistas de papel (passo 72)', () => {
	const papelDe = (texto: string) => {
		const r = montarConvites([['x@exemplo.test', texto, 'CSNU-T', 'Brasil']], adivinharColunas(['E-mail', 'Papel', 'Comitê', 'País']), ctx);
		return r.convites[0]?.papel ?? r.problemas[0]?.mensagem;
	};
	it('"Diretoria da Press" é diretoria da press, sem comitê; "Mesa" é mesa; "diretor" solto não é mesa', () => {
		expect(papelDe('Diretoria da Press')).toBe('diretoria_press');
		expect(papelDe('Mesa diretora')).toBe('mesa');
		expect(papelDe('Imprensa')).toBe('press');
		expect(papelDe('Diretor')).toBe('papel desconhecido: "Diretor"');
	});
});

describe('as opções e o carimbo do Forms (passo 72)', () => {
	const CABECALHO = ['Carimbo de data/hora', 'Nome', 'E-mail', 'Comitê', '1ª opção de país', '2ª opção de país', '3ª opção de país'];
	it('adivinha as três opções antes da delegação, e o carimbo', () => {
		expect(adivinharColunas(CABECALHO)).toMatchObject({ inscricao: 0, opcao1: 4, opcao2: 5, opcao3: 6, delegacao: -1 });
		expect(adivinharColunas(['Primeira opção', 'Segunda opção', 'Terceira opção'])).toMatchObject({ opcao1: 0, opcao2: 1, opcao3: 2 });
	});
	it('lê o carimbo em português e em ISO, e recusa o ilegível', () => {
		expect(lerCarimbo('03/12/2026 10:00:05')).toBe(Date.UTC(2026, 11, 3, 10, 0, 5));
		expect(lerCarimbo('2026-12-03 10:00')).toBe(Date.UTC(2026, 11, 3, 10, 0));
		expect(lerCarimbo('31/02/2026 10:00')).toBeNull();
		expect(lerCarimbo('ontem')).toBeNull();
	});
	it('casa a opção sem acento nem maiúscula, avisa a que não casa e manda a pessoa à distribuição', () => {
		const linhas = [['03/12/2026 10:00', 'Ana', 'ana@exemplo.test', 'CSNU-T', 'BRASÍL', 'Atlântida', '']];
		const ctxAcento = { ...ctx, delegacoes: [{ id: 'd1', nome: 'Brasíl', comite_id: 'c1', vagas: 1, livres: 1 }] };
		const r = montarConvites(linhas, adivinharColunas(CABECALHO), ctxAcento);
		expect(r.convites).toEqual([]);
		expect(r.pessoas).toEqual([{ linha: 2, email: 'ana@exemplo.test', nome: 'Ana', comite_id: 'c1', opcoes: ['d1', null, null], carimbo: Date.UTC(2026, 11, 3, 10) }]);
		expect(r.avisos.map((a) => a.mensagem)).toEqual(['2ª opção ignorada, sem par em CSNU-T: "Atlântida"']);
		const ilegivel = montarConvites([['quando?', 'Bia', 'bia@exemplo.test', 'CSNU-T', 'Brasíl', '', '']], adivinharColunas(CABECALHO), ctxAcento);
		expect(ilegivel.problemas[0].mensagem).toBe('carimbo ilegível: "quando?"');
	});
});

describe('distribuir e trocar (passo 72)', () => {
	// Brasil em dupla (B), Chile (C), Peru (P) e México (M), num comitê; Japão (J) em outro.
	const vagas: Vagas = new Map([
		['B', { comite_id: 'c1', livres: 2 }],
		['C', { comite_id: 'c1', livres: 1 }],
		['P', { comite_id: 'c1', livres: 1 }],
		['M', { comite_id: 'c1', livres: 1 }],
		['J', { comite_id: 'c2', livres: 0 }]
	]);
	const pessoa = (linha: number, carimbo: number, opcoes: (string | null)[], comite_id = 'c1'): Pessoa => ({
		linha,
		email: `p${linha}@exemplo.test`,
		nome: `P${linha}`,
		comite_id,
		opcoes,
		carimbo
	});
	// As linhas fora da ordem de chegada.
	const pessoas = [
		pessoa(2, 20, ['B', 'C', 'P']),
		pessoa(3, 10, ['B', 'C', 'P']),
		pessoa(4, 30, ['B', 'P', 'C']),
		pessoa(5, 40, ['P', 'B', 'C']),
		pessoa(6, 50, ['C', 'P', 'B']),
		pessoa(7, 60, ['B', 'C', 'P']),
		pessoa(8, 5, ['J', null, null], 'c2')
	];
	const recebido = (linhas: ReturnType<typeof distribuir>) => linhas.map((l) => `${l.linha}:${l.delegacao_id ?? '-'}:${l.origem}`);

	it('pela ordem de inscrição: a dupla recebe duas pessoas, a próxima opção entra, a sobra só depois de todos, e sem vaga vai à espera', () => {
		const linhas = distribuir(pessoas, vagas, 'ordem', () => 0);
		expect(recebido(linhas)).toEqual(['2:B:1', '3:B:1', '4:P:2', '5:C:3', '6:M:sobra', '7:-:espera', '8:-:espera']);
		expect(resumir(linhas)).toBe('2 de 7 com a 1ª opção, 1 com a 2ª, 1 com a 3ª, 1 fora das opções, 2 na lista de espera');
	});
	it('a sobra de um não toma a opção de quem vem depois', () => {
		const v: Vagas = new Map([
			['B', { comite_id: 'c1', livres: 1 }],
			['C', { comite_id: 'c1', livres: 1 }]
		]);
		// A linha 2 chega antes da 3, mas só quer o Peru, que não está entre as vagas: ela é tratada
		// depois de todos, e por isso não toma o Chile da 3 como sobra. Sem sobra, espera.
		const linhas = distribuir([pessoa(2, 1, ['P', null, null]), pessoa(3, 2, ['C', null, null]), pessoa(4, 0, ['B', null, null])], v, 'ordem', () => 0);
		expect(recebido(linhas)).toEqual(['2:-:espera', '3:C:1', '4:B:1']);
	});
	it('sem carimbo vale a ordem das linhas, e o país já ocupado não é dado de novo', () => {
		const semCarimbo = [pessoa(2, 2, ['C', null, null]), pessoa(3, 3, ['C', null, null])];
		const ocupado: Vagas = new Map([...vagas, ['C', { comite_id: 'c1', livres: 1 }], ['M', { comite_id: 'c1', livres: 0 }]]);
		expect(recebido(distribuir(semCarimbo, ocupado, 'ordem', () => 0))).toEqual(['2:C:1', '3:B:sobra']);
	});
	it('o mesmo aleatório dá o mesmo sorteio', () => {
		const semente = () => {
			let x = 7;
			return () => (x = (x * 16807) % 2147483647) / 2147483647;
		};
		const a = distribuir(pessoas, vagas, 'sorteio', semente());
		expect(distribuir(pessoas, vagas, 'sorteio', semente())).toEqual(a);
		expect(a.filter((l) => l.delegacao_id).length).toBe(5);
	});
	it('a troca move para o país com vaga, ou troca as duas pessoas', () => {
		const linhas = distribuir(pessoas, vagas, 'ordem', () => 0);
		// A espera (linha 7) pega o Peru, ocupado pela linha 4: a 4 vai à espera.
		const trocadas = trocar(linhas, 5, 'P', vagas);
		expect(recebido(trocadas).slice(2, 6)).toEqual(['4:-:espera', '5:C:3', '6:M:sobra', '7:P:3']);
		// O México (sobra da linha 6) troca com o Chile (linha 5): os dois mudam de origem.
		expect(recebido(trocar(linhas, 3, 'M', vagas)).slice(3, 5)).toEqual(['5:M:sobra', '6:C:1']);
		// O Japão está ocupado só por quem já participava: nada muda.
		expect(trocar(linhas, 6, 'J', vagas)).toBe(linhas);
	});
});

