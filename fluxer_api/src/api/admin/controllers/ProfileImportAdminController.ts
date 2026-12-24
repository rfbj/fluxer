// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F1): import a user's profile and cosmetics from another platform.

import {mapUserToAdminResponse} from '@app/api/admin/models/UserTypes';
import {createCosmeticItemID, createUserID} from '@app/api/BrandedTypes';
import type {CosmeticItemRow} from '@app/api/database/types/CosmeticTypes';
import {requireAdminACL} from '@app/api/middleware/AdminMiddleware';
import {RateLimitMiddleware} from '@app/api/middleware/RateLimitMiddleware';
import {OpenAPI} from '@app/api/middleware/ResponseTypeMiddleware';
import {getCosmeticService} from '@app/api/middleware/ServiceSingletons';
import {RateLimitConfigs} from '@app/api/RateLimitConfig';
import type {HonoApp} from '@app/api/types/HonoEnv';
import {Validator} from '@app/api/Validator';
import {AdminACLs} from '@fluxer/constants/src/AdminACLs';
import {ValidationErrorCodes} from '@fluxer/constants/src/ValidationErrorCodes';
import {InputValidationError} from '@fluxer/errors/src/domains/core/InputValidationError';
import {AdminUserProfileImportRequest} from '@fluxer/schema/src/domains/admin/AdminProfileImportSchemas';
import {UserMutationResponse} from '@fluxer/schema/src/domains/admin/AdminUserSchemas';
import {UserIdParam} from '@fluxer/schema/src/domains/common/CommonParamSchemas';

const SLOT_BY_KIND = {
	avatar_decoration: 'avatar_decoration_id',
	profile_effect: 'profile_effect_id',
	nameplate: 'nameplate_id',
} as const;

export function ProfileImportAdminController(app: HonoApp) {
	app.post(
		'/admin/users/:user_id/profile-import',
		RateLimitMiddleware(RateLimitConfigs.ADMIN_USER_MODIFY),
		requireAdminACL(AdminACLs.USER_UPDATE_PROFILE),
		Validator('param', UserIdParam),
		Validator('json', AdminUserProfileImportRequest),
		OpenAPI({
			operationId: 'import_admin_user_profile',
			summary: 'Import a user profile',
			responseSchema: UserMutationResponse,
			statusCode: 200,
			security: 'adminApiKey',
			tags: 'Admin',
			description:
				'Sets the avatar, banner, display name, colors and cosmetics of a user, as imported from another platform. Cosmetic items are created as the user. Requires the USER_UPDATE_PROFILE permission.',
		}),
		async (ctx) => {
			const userId = createUserID(ctx.req.valid('param').user_id);
			const {source, cosmetics = [], ...profile} = ctx.req.valid('json');
			const kinds = cosmetics.map((item) => item.kind);
			if (new Set(kinds).size !== kinds.length) {
				throw InputValidationError.fromCode('cosmetics', ValidationErrorCodes.COSMETIC_KIND_MISMATCH);
			}
			const {users, cache} = ctx.get('apiContext').services;
			const user = await users.findUniqueAssert(userId);
			const cosmeticService = getCosmeticService();
			const created: Array<CosmeticItemRow> = [];
			try {
				for (const item of cosmetics) created.push(await cosmeticService.create(user, item));
			} catch (error) {
				for (const row of created) await cosmeticService.delete(user, createCosmeticItemID(row.item_id));
				throw error;
			}
			const slots = Object.fromEntries(
				created.map((row) => [SLOT_BY_KIND[row.kind as keyof typeof SLOT_BY_KIND], row.item_id.toString()]),
			);
			let updated: typeof user;
			try {
				updated = await ctx.get('userService').accountService.importProfile(user, {...profile, ...slots});
			} catch (error) {
				for (const row of created) await cosmeticService.delete(user, createCosmeticItemID(row.item_id));
				throw error;
			}
			await ctx.get('adminService').auditService.createAuditLog({
				adminUserId: ctx.get('adminUserId'),
				targetType: 'user',
				targetId: BigInt(userId),
				action: 'import_profile',
				auditLogReason: ctx.get('auditLogReason'),
				metadata: new Map([
					['source', source],
					['fields', Object.keys(profile).join(',')],
					['cosmetics', created.map((row) => `${row.kind}:${row.item_id}`).join(',')],
				]),
			});
			return ctx.json({user: await mapUserToAdminResponse(updated, cache, ctx.get('adminUserAcls'))});
		},
	);
}
