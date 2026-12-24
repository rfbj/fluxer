// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: grito de bruxa sintetizado (sem arquivo de áudio). O AudioContext nasce no clique
// "Ativar câmera" para o navegador permitir tocar som mais tarde, sem novo gesto.

const SCREAM_SECONDS = 2.6;
/** Teto do volume: assusta sem estourar o fone. */
const MASTER_GAIN = 0.55;

function distortionCurve(amount: number): Float32Array<ArrayBuffer> {
	const samples = 1024;
	const curve = new Float32Array(new ArrayBuffer(samples * 4));
	for (let i = 0; i < samples; i += 1) {
		const x = (i * 2) / samples - 1;
		curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
	}
	return curve;
}

export class WitchScream {
	private ctx: AudioContext | null = null;

	/** Chamar dentro de um gesto do usuário. */
	prime(): void {
		if (this.ctx != null) return;
		try {
			this.ctx = new AudioContext();
			void this.ctx.resume().catch(() => undefined);
		} catch {
			this.ctx = null;
		}
	}

	play(): void {
		const ctx = this.ctx;
		if (ctx == null) return;
		void ctx.resume().catch(() => undefined);
		const now = ctx.currentTime + 0.02;
		const end = now + SCREAM_SECONDS;

		const master = ctx.createGain();
		master.gain.setValueAtTime(0.0001, now);
		master.gain.exponentialRampToValueAtTime(MASTER_GAIN, now + 0.06);
		master.gain.setValueAtTime(MASTER_GAIN, end - 0.7);
		master.gain.exponentialRampToValueAtTime(0.0001, end);
		const shaper = ctx.createWaveShaper();
		shaper.curve = distortionCurve(60);
		shaper.oversample = '4x';
		const compressor = ctx.createDynamicsCompressor();
		shaper.connect(master).connect(compressor).connect(ctx.destination);

		// vozes desafinadas subindo de tom, com vibrato nervoso
		const voices = [
			{freq: 620, detune: -18, type: 'sawtooth' as OscillatorType},
			{freq: 640, detune: 22, type: 'sawtooth' as OscillatorType},
			{freq: 1250, detune: 7, type: 'square' as OscillatorType},
			{freq: 310, detune: 0, type: 'triangle' as OscillatorType},
		];
		for (const voice of voices) {
			const osc = ctx.createOscillator();
			osc.type = voice.type;
			osc.detune.value = voice.detune;
			osc.frequency.setValueAtTime(voice.freq * 0.7, now);
			osc.frequency.exponentialRampToValueAtTime(voice.freq * 1.35, now + 0.35);
			osc.frequency.exponentialRampToValueAtTime(voice.freq * 1.9, end - 0.4);
			osc.frequency.exponentialRampToValueAtTime(voice.freq * 0.8, end);
			const vibrato = ctx.createOscillator();
			vibrato.frequency.value = 9 + Math.random() * 4;
			const vibratoDepth = ctx.createGain();
			vibratoDepth.gain.value = voice.freq * 0.06;
			vibrato.connect(vibratoDepth).connect(osc.frequency);
			const gain = ctx.createGain();
			gain.gain.value = voice.type === 'square' ? 0.12 : 0.22;
			osc.connect(gain).connect(shaper);
			osc.start(now);
			vibrato.start(now);
			osc.stop(end);
			vibrato.stop(end);
		}

		// ar rasgado: ruído filtrado em formantes de "aaah"
		const noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * SCREAM_SECONDS), ctx.sampleRate);
		const data = noiseBuffer.getChannelData(0);
		for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
		for (const formant of [900, 1400, 2600]) {
			const noise = ctx.createBufferSource();
			noise.buffer = noiseBuffer;
			const band = ctx.createBiquadFilter();
			band.type = 'bandpass';
			band.Q.value = 8;
			band.frequency.setValueAtTime(formant * 0.8, now);
			band.frequency.exponentialRampToValueAtTime(formant * 1.4, end);
			const gain = ctx.createGain();
			gain.gain.value = 0.5;
			noise.connect(band).connect(gain).connect(shaper);
			noise.start(now);
			noise.stop(end);
		}
	}

	async dispose(): Promise<void> {
		const ctx = this.ctx;
		this.ctx = null;
		if (ctx != null) {
			// espera o grito terminar antes de fechar
			await new Promise((resolve) => setTimeout(resolve, (SCREAM_SECONDS + 0.3) * 1000));
			await ctx.close().catch(() => undefined);
		}
	}
}
