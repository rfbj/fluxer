// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F1): admin import of a user's profile from another platform.

import {CosmeticItemCreateRequest} from '@fluxer/schema/src/domains/user/CosmeticSchemas';
import {UserUpdateRequest} from '@fluxer/schema/src/domains/user/UserRequestSchemas';
import {z} from 'zod';

export const AdminUserProfileImportRequest = UserUpdateRequest.pick({
	global_name: true,
	accent_color: true,
	avatar: true,
	banner: true,
	display_name_styles: true,
	theme_colors: true,
})
	.extend({
		source: z.enum(['discord']).describe('Platform the profile comes from, kept in the audit log'),
		cosmetics: z
			.array(CosmeticItemCreateRequest)
			.max(3)
			.optional()
			.describe('Cosmetic items to create as the user and wear, at most one per kind'),
	})
	.strict();
export type AdminUserProfileImportRequest = z.infer<typeof AdminUserProfileImportRequest>;
