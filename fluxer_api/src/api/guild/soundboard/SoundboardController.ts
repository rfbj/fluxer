// SPDX-License-Identifier: AGPL-3.0-or-later

import {createChannelID, createGuildID, createSoundboardSoundID} from '@app/api/BrandedTypes';
import type {SoundboardService} from '@app/api/guild/soundboard/SoundboardService';
import {DefaultUserOnly, LoginRequired} from '@app/api/middleware/AuthMiddleware';
import {RateLimitMiddleware} from '@app/api/middleware/RateLimitMiddleware';
import {OpenAPI} from '@app/api/middleware/ResponseTypeMiddleware';
import {RateLimitConfigs} from '@app/api/RateLimitConfig';
import type {HonoApp} from '@app/api/types/HonoEnv';
import {Validator} from '@app/api/Validator';
import {ChannelIdParam, GuildIdParam} from '@fluxer/schema/src/domains/common/CommonParamSchemas';
import {
	GuildSoundboardSoundCreateRequest,
	GuildSoundboardSoundListResponse,
	GuildSoundboardSoundParam,
	GuildSoundboardSoundResponse,
	GuildSoundboardSoundUpdateRequest,
	SendSoundboardSoundRequest,
} from '@fluxer/schema/src/domains/guild/GuildSoundboardSchemas';

const security: Array<'bearerToken' | 'sessionToken'> = ['bearerToken', 'sessionToken'];

export function SoundboardController(app: HonoApp) {
	app.get(
		'/guilds/:guild_id/soundboard-sounds',
		RateLimitMiddleware(RateLimitConfigs.GUILD_SOUNDBOARD_LIST),
		LoginRequired,
		Validator('param', GuildIdParam),
		OpenAPI({
			operationId: 'list_guild_soundboard_sounds',
			summary: 'List guild soundboard sounds',
			description: 'Lists the soundboard sounds of a guild.',
			responseSchema: GuildSoundboardSoundListResponse,
			statusCode: 200,
			security,
			tags: ['Guilds'],
		}),
		async (ctx) => {
			const service: SoundboardService = ctx.get('soundboardService');
			const guildId = createGuildID(BigInt(ctx.req.valid('param').guild_id));
			const rows = await service.list(ctx.get('user').id, guildId);
			return ctx.json({items: rows.map((row) => service.toResponse(row))}, 200);
		},
	);
	app.post(
		'/guilds/:guild_id/soundboard-sounds',
		RateLimitMiddleware(RateLimitConfigs.GUILD_SOUNDBOARD_CREATE),
		LoginRequired,
		DefaultUserOnly,
		Validator('param', GuildIdParam),
		Validator('json', GuildSoundboardSoundCreateRequest),
		OpenAPI({
			operationId: 'create_guild_soundboard_sound',
			summary: 'Create a guild soundboard sound',
			description: 'Uploads a short MP3/OGG clip to the guild soundboard.',
			requestSchema: GuildSoundboardSoundCreateRequest,
			responseSchema: GuildSoundboardSoundResponse,
			statusCode: 200,
			security,
			tags: ['Guilds'],
		}),
		async (ctx) => {
			const service: SoundboardService = ctx.get('soundboardService');
			const guildId = createGuildID(BigInt(ctx.req.valid('param').guild_id));
			const body = ctx.req.valid('json');
			const row = await service.create({
				userId: ctx.get('user').id,
				guildId,
				name: body.name,
				emojiName: body.emoji_name,
				volume: body.volume,
				base64Audio: body.sound,
			});
			return ctx.json(service.toResponse(row), 200);
		},
	);
	app.patch(
		'/guilds/:guild_id/soundboard-sounds/:sound_id',
		RateLimitMiddleware(RateLimitConfigs.GUILD_SOUNDBOARD_MODIFY),
		LoginRequired,
		DefaultUserOnly,
		Validator('param', GuildSoundboardSoundParam),
		Validator('json', GuildSoundboardSoundUpdateRequest),
		OpenAPI({
			operationId: 'update_guild_soundboard_sound',
			summary: 'Update a guild soundboard sound',
			description: 'Renames a soundboard sound or changes its emoji or volume.',
			requestSchema: GuildSoundboardSoundUpdateRequest,
			responseSchema: GuildSoundboardSoundResponse,
			statusCode: 200,
			security,
			tags: ['Guilds'],
		}),
		async (ctx) => {
			const service: SoundboardService = ctx.get('soundboardService');
			const param = ctx.req.valid('param');
			const body = ctx.req.valid('json');
			const row = await service.update({
				userId: ctx.get('user').id,
				guildId: createGuildID(BigInt(param.guild_id)),
				soundId: createSoundboardSoundID(BigInt(param.sound_id)),
				name: body.name,
				emojiName: body.emoji_name,
				volume: body.volume,
			});
			return ctx.json(service.toResponse(row), 200);
		},
	);
	app.delete(
		'/guilds/:guild_id/soundboard-sounds/:sound_id',
		RateLimitMiddleware(RateLimitConfigs.GUILD_SOUNDBOARD_MODIFY),
		LoginRequired,
		DefaultUserOnly,
		Validator('param', GuildSoundboardSoundParam),
		OpenAPI({
			operationId: 'delete_guild_soundboard_sound',
			summary: 'Delete a guild soundboard sound',
			description: 'Removes a sound from the guild soundboard.',
			responseSchema: null,
			statusCode: 204,
			security,
			tags: ['Guilds'],
		}),
		async (ctx) => {
			const service: SoundboardService = ctx.get('soundboardService');
			const param = ctx.req.valid('param');
			await service.delete(
				ctx.get('user').id,
				createGuildID(BigInt(param.guild_id)),
				createSoundboardSoundID(BigInt(param.sound_id)),
			);
			return ctx.body(null, 204);
		},
	);
	app.post(
		'/channels/:channel_id/send-soundboard-sound',
		RateLimitMiddleware(RateLimitConfigs.VOICE_SOUNDBOARD_PLAY),
		LoginRequired,
		DefaultUserOnly,
		Validator('param', ChannelIdParam),
		Validator('json', SendSoundboardSoundRequest),
		OpenAPI({
			operationId: 'send_soundboard_sound',
			summary: 'Play a soundboard sound in a voice channel',
			description: 'Plays a soundboard sound for everyone connected to the voice channel.',
			requestSchema: SendSoundboardSoundRequest,
			responseSchema: null,
			statusCode: 204,
			security,
			tags: ['Voice'],
		}),
		async (ctx) => {
			const service: SoundboardService = ctx.get('soundboardService');
			const body = ctx.req.valid('json');
			await service.play({
				userId: ctx.get('user').id,
				channelId: createChannelID(BigInt(ctx.req.valid('param').channel_id)),
				soundId: createSoundboardSoundID(BigInt(body.sound_id)),
				sourceGuildId: body.source_guild_id !== undefined ? createGuildID(BigInt(body.source_guild_id)) : undefined,
			});
			return ctx.body(null, 204);
		},
	);
}
