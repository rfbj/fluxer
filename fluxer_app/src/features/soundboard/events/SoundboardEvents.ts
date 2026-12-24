// SPDX-License-Identifier: AGPL-3.0-or-later

import Authentication from '@app/features/auth/state/Authentication';
import type {GatewayHandlerContext} from '@app/features/gateway/events/EventRouter';
import type {SoundboardSound} from '@app/features/soundboard/commands/SoundboardCommands';
import Soundboard from '@app/features/soundboard/state/Soundboard';
import EntranceSoundPlaybackEngine from '@app/features/voice/engine/EntranceSoundPlaybackEngine';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';

interface VoiceChannelEffectSendPayload {
	channel_id: string;
	guild_id: string;
	user_id: string;
	sound_id: string;
	source_guild_id: string;
	sound_volume: number;
	emoji_name: string | null;
	hash: string;
	url: string;
	content_type: string;
	duration_ms: number;
}

export function handleVoiceChannelEffectSend(
	data: VoiceChannelEffectSendPayload,
	_context: GatewayHandlerContext,
): void {
	if (!VoiceRuntime.connected || VoiceRuntime.channelId !== data.channel_id) return;
	const isSelf = data.user_id === Authentication.currentUserId;
	if (Soundboard.muted && !isSelf) return;
	void EntranceSoundPlaybackEngine.play({
		userId: data.user_id,
		hash: data.hash,
		url: data.url,
		durationMs: data.duration_ms,
		volume: Math.max(0, Math.min(1, data.sound_volume)) * (Soundboard.volume / 100),
		ignoreListenerPrefs: true,
	});
}

export function handleGuildSoundboardSoundsUpdate(
	data: {guild_id: string; soundboard_sounds: Array<SoundboardSound>},
	_context: GatewayHandlerContext,
): void {
	Soundboard.setSounds(data.guild_id, data.soundboard_sounds);
}
