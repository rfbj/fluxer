// SPDX-License-Identifier: AGPL-3.0-or-later

import {getLatencySignalState, type LatencySignalSample} from '@app/features/voice/utils/VoiceLatencySignal';

export type VoiceChannelStatusTone = 'green' | 'yellow' | 'red';

interface VoiceChannelStatusToneInput {
	isConnecting: boolean;
	isConnected: boolean;
	latency: number | null;
	latencyHistory: ReadonlyArray<LatencySignalSample>;
}

// Cor do nome do canal no painel de voz (fork rfbj): verde = conectado e estável,
// amarelo = conectando ou latência acima do normal, vermelho = desconectado ou latência ruim.
// Reaproveita a mesma régua das ondas de sinal (getLatencySignalState).
export function getVoiceChannelStatusTone({
	isConnecting,
	isConnected,
	latency,
	latencyHistory,
}: VoiceChannelStatusToneInput): VoiceChannelStatusTone {
	if (isConnecting) return 'yellow';
	if (!isConnected) return 'red';
	const signal = getLatencySignalState(latency, latencyHistory);
	if (signal.kind === 'loading') return 'green';
	if (signal.tone === 'green') return 'green';
	if (signal.tone === 'red') return 'red';
	return 'yellow';
}
