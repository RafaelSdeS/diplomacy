<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { goto } from '$app/navigation';
	import { supabase } from '#lib/supabase.ts';
	import { dica } from '#lib/dica.ts';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let codigo = $state('');
	let erro = $state('');
	let enviando = $state(false);
	let novo = $state<{ id: string; qr: string; chave: string } | null>(null);

	async function ativar() {
		erro = '';
		for (const id of data.pendentes) await supabase.auth.mfa.unenroll({ factorId: id });
		const { data: fator, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' });
		if (error) return (erro = 'Não foi possível ativar agora. Tente de novo em instantes.');
		novo = { id: fator.id, qr: fator.totp.qr_code, chave: fator.totp.secret };
	}

	async function confirmar(evento: SubmitEvent) {
		evento.preventDefault();
		const fator = novo?.id ?? data.fator;
		if (!fator) return;
		erro = '';
		enviando = true;
		const { data: sessao, error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator, code: codigo.trim() });
		enviando = false;
		if (error) {
			codigo = '';
			return (erro = 'Código errado ou vencido. Digite o código que o aplicativo mostra agora.');
		}
		// O supabase-js não passa o token confirmado ao tempo real (só no login e na renovação):
		// sem isto, os canais da secretaria seguiriam com o token sem o código até recarregar.
		await supabase.realtime.setAuth(sessao.access_token);
		await goto(data.destino, { invalidateAll: true });
	}
</script>

<svelte:head>
	<title>{tituloDaAba('Duas etapas', 'Secretaria')}</title>
</svelte:head>

<div class="formulario">
	<p class="rotulo">Secretaria</p>
	<h1>Duas etapas</h1>

	{#if data.fator || novo}
		{#if novo}
			<ol>
				<li>Instale um aplicativo autenticador no celular, como o Google Authenticator ou o Microsoft Authenticator.</li>
				<li>
					No aplicativo, leia este QR. Leia também num segundo aparelho, se puder: sem o celular, só outra pessoa da
					secretaria tira o bloqueio.
				</li>
				<li>Digite abaixo o código de 6 dígitos que o aplicativo mostra.</li>
			</ol>
			<img class="qr-duas-etapas" src={novo.qr} alt="QR para o aplicativo autenticador" width="200" height="200" />
			<p class="suave">Sem câmera? Digite esta chave no aplicativo: <code>{novo.chave}</code></p>
		{:else}
			<p>As telas da secretaria pedem, além da senha, o código de 6 dígitos do aplicativo autenticador do seu celular.</p>
		{/if}
		<form class="formulario" onsubmit={confirmar}>
			<label class="campo campo--curto">
				Código do aplicativo
				<input
					required
					inputmode="numeric"
					pattern={'[0-9]{6}'}
					maxlength="6"
					autocomplete="one-time-code"
					bind:value={codigo}
				/>
			</label>
			{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
			<div class="acoes">
				<button class="botao" disabled={enviando} {@attach dica('Confere o código e abre a tela da secretaria.')}
					><Check aria-hidden="true" size={18} strokeWidth={1.75} /> {enviando ? 'Conferindo…' : 'Confirmar'}</button
				>
			</div>
		</form>
	{:else}
		<p>
			Para usar as telas da secretaria, ative as duas etapas: além da senha, um código de 6 dígitos do aplicativo
			autenticador do celular. Assim, uma senha vazada não basta para mexer no evento.
		</p>
		{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
		<div class="acoes">
			<button class="botao" type="button" onclick={ativar} {@attach dica('Mostra o QR para ler no aplicativo autenticador do celular.')}
				><ShieldCheck aria-hidden="true" size={18} strokeWidth={1.75} /> Ativar as duas etapas</button
			>
		</div>
	{/if}

	<p class="suave">
		Perdeu o celular? Outra pessoa da secretaria remove o seu fator no painel do Supabase (Authentication → Users), e você
		ativa de novo.
	</p>
	<p><a href="/">Voltar à Agora</a></p>
</div>

<style>
	.qr-duas-etapas {
		background: #ffffff;
		padding: 0.5rem;
		border-radius: var(--raio);
	}
</style>
