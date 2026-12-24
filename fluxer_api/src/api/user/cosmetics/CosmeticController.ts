// SPDX-License-Identifier: AGPL-3.0-or-later

import {createCosmeticItemID} from '@app/api/BrandedTypes';
import {DefaultUserOnly, LoginRequired} from '@app/api/middleware/AuthMiddleware';
import {RateLimitMiddleware} from '@app/api/middleware/RateLimitMiddleware';
import {OpenAPI} from '@app/api/middleware/ResponseTypeMiddleware';
import {RateLimitConfigs} from '@app/api/RateLimitConfig';
import type {HonoApp} from '@app/api/types/HonoEnv';
import type {CosmeticService} from '@app/api/user/cosmetics/CosmeticService';
import {Validator} from '@app/api/Validator';
import {
	CosmeticItemBatchQuery,
	CosmeticItemCreateRequest,
	CosmeticItemListResponse,
	CosmeticItemParam,
	CosmeticItemResponse,
	CosmeticItemUpdateRequest,
} from '@fluxer/schema/src/domains/user/CosmeticSchemas';

const security: Array<'bearerToken' | 'sessionToken'> = ['bearerToken', 'sessionToken'];
const tags = ['Users'];

export function CosmeticController(app: HonoApp) {
	app.get(
		'/cosmetics',
		RateLimitMiddleware(RateLimitConfigs.USER_COSMETIC_LIST),
		LoginRequired,
		OpenAPI({
			operationId: 'list_cosmetics',
			summary: 'List profile cosmetics',
			description: 'Lists the approved catalog plus the cosmetics the current user uploaded.',
			responseSchema: CosmeticItemListResponse,
			statusCode: 200,
			security,
			tags,
		}),
		async (ctx) => {
			const service: CosmeticService = ctx.get('cosmeticService');
			const rows = await service.listForViewer(ctx.get('user'));
			return ctx.json({items: rows.map((row) => service.toResponse(row))}, 200);
		},
	);
	app.get(
		'/cosmetics/items',
		RateLimitMiddleware(RateLimitConfigs.USER_COSMETIC_LIST),
		LoginRequired,
		Validator('query', CosmeticItemBatchQuery),
		OpenAPI({
			operationId: 'get_cosmetics_by_ids',
			summary: 'Get profile cosmetics by ID',
			description: 'Resolves the cosmetics worn by other users so they can be rendered. Unknown IDs are left out.',
			responseSchema: CosmeticItemListResponse,
			statusCode: 200,
			security,
			tags,
		}),
		async (ctx) => {
			const service: CosmeticService = ctx.get('cosmeticService');
			const ids = ctx.req
				.valid('query')
				.ids.split(',')
				.map((id) => BigInt(id));
			const rows = await service.getMany(ids);
			return ctx.json({items: rows.map((row) => service.toResponse(row))}, 200);
		},
	);
	app.post(
		'/cosmetics',
		RateLimitMiddleware(RateLimitConfigs.USER_COSMETIC_UPLOAD),
		LoginRequired,
		DefaultUserOnly,
		Validator('json', CosmeticItemCreateRequest),
		OpenAPI({
			operationId: 'create_cosmetic',
			summary: 'Upload a profile cosmetic',
			description:
				'Uploads an avatar decoration, profile effect or nameplate. It stays private to the uploader until the instance owner approves it.',
			requestSchema: CosmeticItemCreateRequest,
			responseSchema: CosmeticItemResponse,
			statusCode: 200,
			security,
			tags,
		}),
		async (ctx) => {
			const service: CosmeticService = ctx.get('cosmeticService');
			const row = await service.create(ctx.get('user'), ctx.req.valid('json'));
			return ctx.json(service.toResponse(row), 200);
		},
	);
	app.patch(
		'/cosmetics/:item_id',
		RateLimitMiddleware(RateLimitConfigs.USER_COSMETIC_MUTATE),
		LoginRequired,
		DefaultUserOnly,
		Validator('param', CosmeticItemParam),
		Validator('json', CosmeticItemUpdateRequest),
		OpenAPI({
			operationId: 'update_cosmetic',
			summary: 'Update a profile cosmetic',
			description:
				'Renames an uploaded cosmetic. The instance owner can also approve it for the catalog or change its order.',
			requestSchema: CosmeticItemUpdateRequest,
			responseSchema: CosmeticItemResponse,
			statusCode: 200,
			security,
			tags,
		}),
		async (ctx) => {
			const service: CosmeticService = ctx.get('cosmeticService');
			const itemId = createCosmeticItemID(BigInt(ctx.req.valid('param').item_id));
			const row = await service.update(ctx.get('user'), itemId, ctx.req.valid('json'));
			return ctx.json(service.toResponse(row), 200);
		},
	);
	app.delete(
		'/cosmetics/:item_id',
		RateLimitMiddleware(RateLimitConfigs.USER_COSMETIC_MUTATE),
		LoginRequired,
		DefaultUserOnly,
		Validator('param', CosmeticItemParam),
		OpenAPI({
			operationId: 'delete_cosmetic',
			summary: 'Delete a profile cosmetic',
			description: 'Removes an uploaded cosmetic. The uploader or the instance owner can remove it.',
			responseSchema: null,
			statusCode: 204,
			security,
			tags,
		}),
		async (ctx) => {
			const service: CosmeticService = ctx.get('cosmeticService');
			const itemId = createCosmeticItemID(BigInt(ctx.req.valid('param').item_id));
			await service.delete(ctx.get('user'), itemId);
			return ctx.body(null, 204);
		},
	);
}
