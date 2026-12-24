// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F1): profile cosmetics. Nested objects are strict, so unknown fields are rejected.

import {
	COSMETIC_CATEGORY_MAX_LENGTH,
	COSMETIC_KINDS,
	COSMETIC_MAX_BYTES,
	COSMETIC_NAME_MAX_LENGTH,
	COSMETIC_NAME_MIN_LENGTH,
	COSMETIC_STATUSES,
	DISPLAY_NAME_EFFECT_COUNT,
	DISPLAY_NAME_FONT_COUNT,
	DISPLAY_NAME_MAX_COLORS,
} from '@fluxer/constants/src/CosmeticConstants';
import {createBase64StringType} from '@fluxer/schema/src/primitives/FileValidators';
import {
	ColorType,
	createStringType,
	SnowflakeStringType,
	SnowflakeType,
} from '@fluxer/schema/src/primitives/SchemaPrimitives';
import {z} from 'zod';

const COSMETIC_BASE64_MAX_CHARS = Math.ceil((COSMETIC_MAX_BYTES * 4) / 3) + 64;

export const CosmeticKindSchema = z.enum(COSMETIC_KINDS);
export const CosmeticStatusSchema = z.enum(COSMETIC_STATUSES);

export const DisplayNameStylesSchema = z.strictObject({
	font_id: z
		.number()
		.int()
		.min(0)
		.max(DISPLAY_NAME_FONT_COUNT - 1)
		.describe('Display name font, 0 is the default font'),
	effect_id: z
		.number()
		.int()
		.min(0)
		.max(DISPLAY_NAME_EFFECT_COUNT - 1)
		.describe('Display name effect: 0 solid, 1 gradient, 2 glow, 3 neon, 4 toon'),
	colors: z.array(ColorType).max(DISPLAY_NAME_MAX_COLORS).describe('Up to four colors as integers'),
});
export type DisplayNameStyles = z.infer<typeof DisplayNameStylesSchema>;

export const ThemeColorsSchema = z
	.array(ColorType)
	.length(2)
	.describe('Profile theme colors: primary and accent, as integers');

/** Fields accepted by PATCH /users/@me and PATCH /guilds/:id/members/@me. null clears the field. */
export const ProfileCosmeticsUpdateFields = {
	avatar_decoration_id: SnowflakeType.nullish().describe('Catalog item used as avatar decoration'),
	profile_effect_id: SnowflakeType.nullish().describe('Catalog item used as profile effect'),
	nameplate_id: SnowflakeType.nullish().describe('Catalog item used as nameplate'),
	display_name_styles: DisplayNameStylesSchema.nullish().describe('Font, effect and colors of the display name'),
	theme_colors: ThemeColorsSchema.nullish(),
};

/** Fields carried by partial users (messages, member list). Omitted when unset. */
export const PartialUserCosmeticFields = {
	avatar_decoration_id: SnowflakeStringType.optional().describe('Catalog item used as avatar decoration'),
	nameplate_id: SnowflakeStringType.optional().describe('Catalog item used as nameplate'),
	display_name_styles: DisplayNameStylesSchema.optional().describe('Font, effect and colors of the display name'),
};

/** Fields carried by profiles (profile card and modal). Omitted when unset. */
export const ProfileCosmeticFields = {
	avatar_decoration_id: SnowflakeStringType.nullable().optional(),
	profile_effect_id: SnowflakeStringType.nullable().optional(),
	nameplate_id: SnowflakeStringType.nullable().optional(),
	display_name_styles: DisplayNameStylesSchema.nullable().optional(),
	theme_colors: z.array(ColorType).nullable().optional(),
};

export const CosmeticItemResponse = z.object({
	id: SnowflakeStringType,
	kind: CosmeticKindSchema,
	name: z.string(),
	category: z.string().nullable(),
	url: z.url().describe('Asset URL; animated assets also serve a static frame with ?animated=false'),
	animated: z.boolean(),
	width: z.number().int(),
	height: z.number().int(),
	status: CosmeticStatusSchema,
	owner_id: SnowflakeStringType.nullable().describe('Uploader, or null for items of the instance'),
	position: z.number().int(),
});
export type CosmeticItemResponse = z.infer<typeof CosmeticItemResponse>;

export const CosmeticItemListResponse = z.object({
	items: z.array(CosmeticItemResponse),
});
export type CosmeticItemListResponse = z.infer<typeof CosmeticItemListResponse>;

const CosmeticNameType = createStringType(COSMETIC_NAME_MIN_LENGTH, COSMETIC_NAME_MAX_LENGTH);
const CosmeticCategoryType = createStringType(1, COSMETIC_CATEGORY_MAX_LENGTH);

export const CosmeticItemCreateRequest = z.strictObject({
	kind: CosmeticKindSchema,
	name: CosmeticNameType,
	category: CosmeticCategoryType.nullish(),
	image: createBase64StringType(1, COSMETIC_BASE64_MAX_CHARS).describe(
		'Base64-encoded PNG, WebP or GIF (animated WebP or GIF for motion) with the exact size of its kind',
	),
});
export type CosmeticItemCreateRequest = z.infer<typeof CosmeticItemCreateRequest>;

export const CosmeticItemUpdateRequest = z.strictObject({
	name: CosmeticNameType.optional(),
	category: CosmeticCategoryType.nullish(),
	status: CosmeticStatusSchema.optional().describe('Only the instance owner can change it'),
	position: z.number().int().min(0).max(100000).optional().describe('Only the instance owner can change it'),
});
export type CosmeticItemUpdateRequest = z.infer<typeof CosmeticItemUpdateRequest>;

export const CosmeticItemParam = z.object({
	item_id: SnowflakeType.describe('The ID of the cosmetic item'),
});
export type CosmeticItemParam = z.infer<typeof CosmeticItemParam>;

export const CosmeticItemBatchQuery = z.object({
	ids: z
		.string()
		.regex(/^\d{1,20}(,\d{1,20}){0,99}$/)
		.describe('Comma-separated item IDs, up to 100'),
});
export type CosmeticItemBatchQuery = z.infer<typeof CosmeticItemBatchQuery>;
