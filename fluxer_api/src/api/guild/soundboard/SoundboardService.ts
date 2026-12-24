// SPDX-License-Identifier: AGPL-3.0-or-later

import crypto from 'node:crypto';
import {
	type ChannelID,
	createSoundboardSoundID,
	createUserID,
	type GuildID,
	type SoundboardSoundID,
	type UserID,
} from '@app/api/BrandedTypes';
import type {ChannelRepository} from '@app/api/channel/ChannelRepository';
import {Config} from '@app/api/Config';
import type {GuildSoundboardSoundRow} from '@app/api/database/types/GuildTypes';
import type {SoundboardRepository} from '@app/api/guild/soundboard/SoundboardRepository';
import type {IGatewayService} from '@app/api/infrastructure/IGatewayService';
import type {IMediaService} from '@app/api/infrastructure/IMediaService';
import type {IStorageService} from '@app/api/infrastructure/IStorageService';
import {Logger} from '@app/api/Logger';
import {requirePermission} from '@app/api/utils/PermissionUtils';
import {Permissions} from '@fluxer/constants/src/ChannelConstants';
import {
	ENTRANCE_SOUND_EXT_TO_MIME,
	entranceSoundExtensionFromFormat,
	entranceSoundExtensionFromMime,
} from '@fluxer/constants/src/EntranceSoundConstants';
import {
	SOUNDBOARD_DEFAULT_VOLUME,
	SOUNDBOARD_MAX_SOUNDS_PER_GUILD,
	SOUNDBOARD_SOUND_MAX_BYTES,
	SOUNDBOARD_SOUND_MAX_DURATION_MS,
	SOUNDBOARD_SOUND_MIN_DURATION_MS,
} from '@fluxer/constants/src/SoundboardConstants';
import {ValidationErrorCodes} from '@fluxer/constants/src/ValidationErrorCodes';
import {InputValidationError} from '@fluxer/errors/src/domains/core/InputValidationError';
import type {GuildSoundboardSoundResponse} from '@fluxer/schema/src/domains/guild/GuildSoundboardSchemas';
import {generateSnowflake} from '@fluxer/snowflake/src/Snowflake';

// Same path layout as entrance sounds (`entrance-sounds/{snowflake}/{hash}.{ext}`) so the media proxy
// serves guild sounds without a new route; guild and user snowflakes never collide.
const SOUND_PATH_PREFIX = 'entrance-sounds';

function storageKey(guildId: GuildID, hash: string, extension: string): string {
	return `${SOUND_PATH_PREFIX}/${guildId}/${hash}.${extension}`;
}

function normalizeEmoji(value: string | null | undefined): string | null {
	if (value == null) return null;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

export class SoundboardService {
	constructor(
		private readonly repository: SoundboardRepository,
		private readonly storageService: IStorageService,
		private readonly mediaService: IMediaService,
		private readonly gatewayService: IGatewayService,
		private readonly channelRepository: ChannelRepository,
	) {}

	urlFor(row: GuildSoundboardSoundRow): string {
		return `${Config.endpoints.media}/${storageKey(row.guild_id, row.hash, row.extension)}`;
	}

	toResponse(row: GuildSoundboardSoundRow): GuildSoundboardSoundResponse {
		return {
			sound_id: row.sound_id.toString(),
			guild_id: row.guild_id.toString(),
			name: row.name,
			emoji_name: row.emoji_name,
			volume: row.volume,
			hash: row.hash,
			extension: row.extension as GuildSoundboardSoundResponse['extension'],
			content_type: row.content_type,
			duration_ms: row.duration_ms,
			size_bytes: row.size_bytes,
			user_id: row.user_id.toString(),
			url: this.urlFor(row),
			available: true,
		};
	}

	async list(userId: UserID, guildId: GuildID): Promise<Array<GuildSoundboardSoundRow>> {
		await this.gatewayService.getGuildData({userId, guildId});
		return this.repository.listSounds(guildId);
	}

	async create(params: {
		userId: UserID;
		guildId: GuildID;
		name: string;
		emojiName?: string | null;
		volume?: number;
		base64Audio: string;
	}): Promise<GuildSoundboardSoundRow> {
		const {userId, guildId} = params;
		await this.gatewayService.getGuildData({userId, guildId});
		await requirePermission(this.gatewayService, {guildId, userId, permission: Permissions.CREATE_EXPRESSIONS});
		const existing = await this.repository.listSounds(guildId);
		if (existing.length >= SOUNDBOARD_MAX_SOUNDS_PER_GUILD) {
			throw InputValidationError.fromCode('sound', ValidationErrorCodes.ENTRANCE_SOUND_QUOTA_REACHED, {
				max: SOUNDBOARD_MAX_SOUNDS_PER_GUILD,
			});
		}
		const {bytes, extension, durationMs} = await this.validateAudio(params.base64Audio);
		const hash = crypto.createHash('md5').update(bytes).digest('hex').slice(0, 16);
		const contentType = ENTRANCE_SOUND_EXT_TO_MIME[extension];
		const key = storageKey(guildId, hash, extension);
		try {
			await this.storageService.uploadObject({
				bucket: Config.s3.buckets.cdn,
				key,
				body: new Uint8Array(bytes),
				contentType,
			});
		} catch (error) {
			Logger.error({error, guildId: guildId.toString(), key}, 'Failed to upload soundboard sound');
			throw InputValidationError.fromCode('sound', ValidationErrorCodes.FAILED_TO_UPLOAD_IMAGE);
		}
		const row: GuildSoundboardSoundRow = {
			guild_id: guildId,
			sound_id: createSoundboardSoundID(generateSnowflake()),
			name: params.name.trim(),
			emoji_name: normalizeEmoji(params.emojiName),
			volume: params.volume ?? SOUNDBOARD_DEFAULT_VOLUME,
			hash,
			extension,
			content_type: contentType,
			duration_ms: durationMs,
			size_bytes: bytes.length,
			user_id: userId,
			created_at: new Date(),
			version: 1,
		};
		await this.repository.upsertSound(row);
		await this.dispatchUpdate(guildId);
		return row;
	}

	async update(params: {
		userId: UserID;
		guildId: GuildID;
		soundId: SoundboardSoundID;
		name?: string;
		emojiName?: string | null;
		volume?: number;
	}): Promise<GuildSoundboardSoundRow> {
		const {userId, guildId, soundId} = params;
		const existing = await this.requireSound(userId, guildId, soundId);
		await this.checkModify(userId, guildId, existing);
		const next: GuildSoundboardSoundRow = {
			...existing,
			name: params.name !== undefined ? params.name.trim() : existing.name,
			emoji_name: params.emojiName !== undefined ? normalizeEmoji(params.emojiName) : existing.emoji_name,
			volume: params.volume ?? existing.volume,
			version: existing.version + 1,
		};
		await this.repository.upsertSound(next);
		await this.dispatchUpdate(guildId);
		return next;
	}

	async delete(userId: UserID, guildId: GuildID, soundId: SoundboardSoundID): Promise<void> {
		const existing = await this.requireSound(userId, guildId, soundId);
		await this.checkModify(userId, guildId, existing);
		await this.repository.deleteSound(guildId, soundId);
		const stillReferenced = (await this.repository.listSounds(guildId)).some(
			(row) => row.hash === existing.hash && row.extension === existing.extension,
		);
		if (!stillReferenced) {
			const key = storageKey(guildId, existing.hash, existing.extension);
			await this.storageService.deleteObject(Config.s3.buckets.cdn, key).catch((error) => {
				Logger.error({error, key}, 'Failed to delete soundboard sound object');
			});
		}
		await this.dispatchUpdate(guildId);
	}

	async play(params: {
		userId: UserID;
		channelId: ChannelID;
		soundId: SoundboardSoundID;
		sourceGuildId?: GuildID;
	}): Promise<void> {
		const {userId, channelId, soundId} = params;
		const channel = await this.channelRepository.channelData.findUnique(channelId);
		const guildId = channel?.guildId ?? null;
		if (!channel || !guildId) {
			throw InputValidationError.fromCode('channel_id', ValidationErrorCodes.ENTRANCE_SOUND_INVALID_SCOPE);
		}
		const {voiceStates} = await this.gatewayService.getVoiceStatesForChannel({guildId, channelId});
		const sender = userId.toString();
		if (!voiceStates.some((state) => state.userId === sender)) {
			throw InputValidationError.fromCode('channel_id', ValidationErrorCodes.ENTRANCE_SOUND_INVALID_SCOPE);
		}
		await requirePermission(this.gatewayService, {guildId, userId, permission: Permissions.SPEAK, channelId});
		const sourceGuildId = params.sourceGuildId ?? guildId;
		if (sourceGuildId !== guildId) {
			// Sounds from another guild: the sender must belong to that guild.
			await this.gatewayService.getGuildData({userId, guildId: sourceGuildId});
		}
		const sound = await this.repository.getSound(sourceGuildId, soundId);
		if (!sound) {
			throw InputValidationError.fromCode('sound_id', ValidationErrorCodes.ENTRANCE_SOUND_NOT_FOUND);
		}
		const data = {
			channel_id: channelId.toString(),
			guild_id: guildId.toString(),
			user_id: sender,
			sound_id: sound.sound_id.toString(),
			source_guild_id: sound.guild_id.toString(),
			sound_volume: sound.volume,
			emoji_name: sound.emoji_name,
			hash: sound.hash,
			url: this.urlFor(sound),
			content_type: sound.content_type,
			duration_ms: sound.duration_ms,
		};
		const delivered = new Set<string>();
		for (const state of voiceStates) {
			if (delivered.has(state.userId)) continue;
			delivered.add(state.userId);
			try {
				await this.gatewayService.dispatchPresence({
					userId: createUserID(BigInt(state.userId)),
					event: 'VOICE_CHANNEL_EFFECT_SEND',
					data,
				});
			} catch (error) {
				Logger.warn({error, recipient: state.userId}, 'Failed to dispatch VOICE_CHANNEL_EFFECT_SEND');
			}
		}
	}

	private async requireSound(
		userId: UserID,
		guildId: GuildID,
		soundId: SoundboardSoundID,
	): Promise<GuildSoundboardSoundRow> {
		await this.gatewayService.getGuildData({userId, guildId});
		const sound = await this.repository.getSound(guildId, soundId);
		if (!sound) {
			throw InputValidationError.fromCode('sound_id', ValidationErrorCodes.ENTRANCE_SOUND_NOT_FOUND);
		}
		return sound;
	}

	private async checkModify(userId: UserID, guildId: GuildID, sound: GuildSoundboardSoundRow): Promise<void> {
		const permission = sound.user_id === userId ? Permissions.CREATE_EXPRESSIONS : Permissions.MANAGE_EXPRESSIONS;
		await requirePermission(this.gatewayService, {guildId, userId, permission});
	}

	private async dispatchUpdate(guildId: GuildID): Promise<void> {
		const sounds = await this.repository.listSounds(guildId);
		await this.gatewayService
			.dispatchGuild({
				guildId,
				event: 'GUILD_SOUNDBOARD_SOUNDS_UPDATE',
				data: {guild_id: guildId.toString(), soundboard_sounds: sounds.map((row) => this.toResponse(row))},
			})
			.catch((error) => Logger.warn({error, guildId: guildId.toString()}, 'Failed to dispatch soundboard update'));
	}

	private async validateAudio(
		base64Audio: string,
	): Promise<{bytes: Buffer; extension: keyof typeof ENTRANCE_SOUND_EXT_TO_MIME; durationMs: number}> {
		const trimmed = base64Audio.includes(',') ? (base64Audio.split(',')[1] ?? '') : base64Audio;
		const bytes = Buffer.from(trimmed, 'base64');
		if (bytes.length === 0) {
			throw InputValidationError.fromCode('sound', ValidationErrorCodes.INVALID_BASE64_FORMAT);
		}
		if (bytes.length > SOUNDBOARD_SOUND_MAX_BYTES) {
			throw InputValidationError.fromCode('sound', ValidationErrorCodes.ENTRANCE_SOUND_SIZE_EXCEEDS_LIMIT, {
				max_bytes: SOUNDBOARD_SOUND_MAX_BYTES,
			});
		}
		const metadata = await this.mediaService.getMetadata({type: 'base64', base64: trimmed, version: 2, nsfw: 'allow'});
		if (!metadata) {
			throw InputValidationError.fromCode('sound', ValidationErrorCodes.ENTRANCE_SOUND_INVALID_FORMAT);
		}
		const extension =
			entranceSoundExtensionFromFormat(metadata.format) ?? entranceSoundExtensionFromMime(metadata.content_type);
		if (!extension) {
			throw InputValidationError.fromCode('sound', ValidationErrorCodes.ENTRANCE_SOUND_INVALID_FORMAT, {
				format: metadata.format ?? metadata.content_type ?? 'unknown',
			});
		}
		const metaSeconds =
			typeof metadata.duration === 'number' && Number.isFinite(metadata.duration) && metadata.duration > 0
				? metadata.duration
				: null;
		const seconds = (await this.mediaService.getAudioDurationSeconds(trimmed)) ?? metaSeconds;
		if (seconds == null) {
			throw InputValidationError.fromCode('sound', ValidationErrorCodes.ENTRANCE_SOUND_INVALID_FORMAT);
		}
		const durationMs = Math.round(seconds * 1000);
		if (durationMs > SOUNDBOARD_SOUND_MAX_DURATION_MS || durationMs < SOUNDBOARD_SOUND_MIN_DURATION_MS) {
			throw InputValidationError.fromCode('sound', ValidationErrorCodes.ENTRANCE_SOUND_DURATION_EXCEEDS_LIMIT, {
				max_ms: SOUNDBOARD_SOUND_MAX_DURATION_MS,
			});
		}
		return {bytes, extension, durationMs};
	}
}

