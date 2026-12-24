// SPDX-License-Identifier: AGPL-3.0-or-later

import {ENTRANCE_SOUND_EXTENSIONS} from '@fluxer/constants/src/EntranceSoundConstants';
import {
	SOUNDBOARD_SOUND_EMOJI_MAX_LENGTH,
	SOUNDBOARD_SOUND_MAX_BYTES,
	SOUNDBOARD_SOUND_MAX_DURATION_MS,
	SOUNDBOARD_SOUND_NAME_MAX_LENGTH,
	SOUNDBOARD_SOUND_NAME_MIN_LENGTH,
} from '@fluxer/constants/src/SoundboardConstants';
import {createBase64StringType} from '@fluxer/schema/src/primitives/FileValidators';
import {createStringType, SnowflakeStringType, SnowflakeType} from '@fluxer/schema/src/primitives/SchemaPrimitives';
import {z} from 'zod';

const SOUNDBOARD_BASE64_MAX_CHARS = Math.ceil((SOUNDBOARD_SOUND_MAX_BYTES * 4) / 3) + 64;

const SoundNameType = createStringType(SOUNDBOARD_SOUND_NAME_MIN_LENGTH, SOUNDBOARD_SOUND_NAME_MAX_LENGTH).describe(
	'Display name of the sound',
);
const SoundEmojiType = z
	.string()
	.max(SOUNDBOARD_SOUND_EMOJI_MAX_LENGTH)
	.nullable()
	.describe('Unicode emoji shown next to the sound');
const SoundVolumeType = z.number().min(0).max(1).describe('Playback volume from 0 to 1');

export const GuildSoundboardSoundCreateRequest = z.object({
	name: SoundNameType,
	emoji_name: SoundEmojiType.optional(),
	volume: SoundVolumeType.optional(),
	sound: createBase64StringType(1, SOUNDBOARD_BASE64_MAX_CHARS).describe('Base64-encoded MP3/OGG audio'),
});
export type GuildSoundboardSoundCreateRequest = z.infer<typeof GuildSoundboardSoundCreateRequest>;

export const GuildSoundboardSoundUpdateRequest = z.object({
	name: SoundNameType.optional(),
	emoji_name: SoundEmojiType.optional(),
	volume: SoundVolumeType.optional(),
});
export type GuildSoundboardSoundUpdateRequest = z.infer<typeof GuildSoundboardSoundUpdateRequest>;

export const GuildSoundboardSoundResponse = z.object({
	sound_id: SnowflakeStringType,
	guild_id: SnowflakeStringType,
	name: z.string(),
	emoji_name: z.string().nullable(),
	volume: z.number(),
	hash: z.string(),
	extension: z.enum(ENTRANCE_SOUND_EXTENSIONS),
	content_type: z.string(),
	duration_ms: z.number().int().min(0).max(SOUNDBOARD_SOUND_MAX_DURATION_MS),
	size_bytes: z.number().int().min(0),
	user_id: SnowflakeStringType,
	url: z.url(),
	available: z.boolean(),
});
export type GuildSoundboardSoundResponse = z.infer<typeof GuildSoundboardSoundResponse>;

export const GuildSoundboardSoundListResponse = z.object({
	items: z.array(GuildSoundboardSoundResponse),
});
export type GuildSoundboardSoundListResponse = z.infer<typeof GuildSoundboardSoundListResponse>;

export const GuildSoundboardSoundParam = z.object({
	guild_id: SnowflakeType.describe('The ID of the guild'),
	sound_id: SnowflakeType.describe('The ID of the soundboard sound'),
});
export type GuildSoundboardSoundParam = z.infer<typeof GuildSoundboardSoundParam>;

export const SendSoundboardSoundRequest = z.object({
	sound_id: SnowflakeType.describe('The soundboard sound to play'),
	source_guild_id: SnowflakeType.optional().describe('Guild that owns the sound; defaults to the channel guild'),
});
export type SendSoundboardSoundRequest = z.infer<typeof SendSoundboardSoundRequest>;
