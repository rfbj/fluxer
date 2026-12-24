// SPDX-License-Identifier: AGPL-3.0-or-later

import {http} from '@app/features/platform/transport/RestTransport';
import type {GuildSoundboardSoundResponse} from '@fluxer/schema/src/domains/guild/GuildSoundboardSchemas';

export type SoundboardSound = GuildSoundboardSoundResponse;

const guildSounds = (guildId: string) => `/guilds/${guildId}/soundboard-sounds`;
const guildSound = (guildId: string, soundId: string) => `/guilds/${guildId}/soundboard-sounds/${soundId}`;

export async function list(guildId: string): Promise<Array<SoundboardSound>> {
	const response = await http.get<{items: Array<SoundboardSound>}>(guildSounds(guildId));
	return response.body.items;
}

export async function create(
	guildId: string,
	body: {name: string; emoji_name?: string | null; volume?: number; sound: string},
): Promise<SoundboardSound> {
	const response = await http.post<SoundboardSound>(guildSounds(guildId), {body});
	return response.body;
}

export async function update(
	guildId: string,
	soundId: string,
	body: {name?: string; emoji_name?: string | null; volume?: number},
): Promise<SoundboardSound> {
	const response = await http.patch<SoundboardSound>(guildSound(guildId, soundId), {body});
	return response.body;
}

export async function remove(guildId: string, soundId: string): Promise<void> {
	await http.delete(guildSound(guildId, soundId));
}

export async function play(channelId: string, soundId: string, sourceGuildId: string): Promise<void> {
	await http.post(`/channels/${channelId}/send-soundboard-sound`, {
		body: {sound_id: soundId, source_guild_id: sourceGuildId},
	});
}
