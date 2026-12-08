// Passo 74: a secretaria entra em duas etapas. O seed ativa um fator TOTP em cada conta
// da secretaria e grava o segredo aqui, fora do git; os testes leem o segredo e calculam
// o código (RFC 6238: HMAC-SHA1, 30 s, 6 dígitos).
// Para entrar à mão no Supabase local: `node scripts/totp.ts secretaria01@exemplo.test`.
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ARQUIVO_TOTP = fileURLToPath(new URL('../tests/segredos-totp.local.json', import.meta.url));

export function codigoTotp(segredo: string, agora = Date.now()) {
	const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
	const bits = [...segredo.replace(/=+$/, '').toUpperCase()].map((c) => alfabeto.indexOf(c).toString(2).padStart(5, '0')).join('');
	const chave = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
	const contador = Buffer.alloc(8);
	contador.writeBigUInt64BE(BigInt(Math.floor(agora / 30_000)));
	const h = createHmac('sha1', chave).update(contador).digest();
	return String((h.readUInt32BE(h[h.length - 1] & 0xf) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** O segredo da conta, se ela é da secretaria do seed. */
export function segredoTotp(email: string): string | undefined {
	return existsSync(ARQUIVO_TOTP) ? JSON.parse(readFileSync(ARQUIVO_TOTP, 'utf8'))[email] : undefined;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const segredo = segredoTotp(process.argv[2] ?? '');
	console.log(segredo ? codigoTotp(segredo) : `Sem segredo para "${process.argv[2]}" em ${ARQUIVO_TOTP}: rode o seed.`);
}
