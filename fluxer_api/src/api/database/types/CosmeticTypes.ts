// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F1): the instance catalog of profile cosmetics. The catalog is small, so
// every row lives in one partition (bucket 0) and is read whole.

export const COSMETIC_CATALOG_BUCKET = 0;

export interface CosmeticItemRow {
	bucket: number;
	item_id: bigint;
	kind: string;
	name: string;
	category: string | null;
	asset_hash: string;
	asset_ext: string;
	width: number;
	height: number;
	size_bytes: number;
	animated: boolean;
	owner_user_id: bigint | null;
	status: string;
	position: number;
	created_at: Date;
	version: number;
}

export const COSMETIC_ITEM_COLUMNS = [
	'bucket',
	'item_id',
	'kind',
	'name',
	'category',
	'asset_hash',
	'asset_ext',
	'width',
	'height',
	'size_bytes',
	'animated',
	'owner_user_id',
	'status',
	'position',
	'created_at',
	'version',
] as const satisfies ReadonlyArray<keyof CosmeticItemRow>;

/** Cosmetic columns shared by `users` and `guild_members` (a null member column falls back to the user). */
export interface ProfileCosmeticRowFields {
	avatar_decoration_id?: bigint | null;
	profile_effect_id?: bigint | null;
	nameplate_id?: bigint | null;
	display_name_font?: number | null;
	display_name_effect?: number | null;
	display_name_color_1?: number | null;
	display_name_color_2?: number | null;
	display_name_color_3?: number | null;
	display_name_color_4?: number | null;
	theme_color_primary?: number | null;
	theme_color_accent?: number | null;
}

export const PROFILE_COSMETIC_COLUMNS = [
	'avatar_decoration_id',
	'profile_effect_id',
	'nameplate_id',
	'display_name_font',
	'display_name_effect',
	'display_name_color_1',
	'display_name_color_2',
	'display_name_color_3',
	'display_name_color_4',
	'theme_color_primary',
	'theme_color_accent',
] as const satisfies ReadonlyArray<keyof ProfileCosmeticRowFields>;

export const EMPTY_PROFILE_COSMETIC_ROW: Required<ProfileCosmeticRowFields> = {
	avatar_decoration_id: null,
	profile_effect_id: null,
	nameplate_id: null,
	display_name_font: null,
	display_name_effect: null,
	display_name_color_1: null,
	display_name_color_2: null,
	display_name_color_3: null,
	display_name_color_4: null,
	theme_color_primary: null,
	theme_color_accent: null,
};

/** Model-side view of the cosmetic columns. */
export interface ProfileCosmetics {
	readonly avatarDecorationId: bigint | null;
	readonly profileEffectId: bigint | null;
	readonly nameplateId: bigint | null;
	readonly displayNameFont: number | null;
	readonly displayNameEffect: number | null;
	readonly displayNameColors: ReadonlyArray<number>;
	readonly themeColors: ReadonlyArray<number>;
}

export function profileCosmeticsFromRow(row: ProfileCosmeticRowFields): ProfileCosmetics {
	return {
		avatarDecorationId: row.avatar_decoration_id ?? null,
		profileEffectId: row.profile_effect_id ?? null,
		nameplateId: row.nameplate_id ?? null,
		displayNameFont: row.display_name_font ?? null,
		displayNameEffect: row.display_name_effect ?? null,
		displayNameColors: [
			row.display_name_color_1,
			row.display_name_color_2,
			row.display_name_color_3,
			row.display_name_color_4,
		].filter((c): c is number => c != null),
		themeColors: [row.theme_color_primary, row.theme_color_accent].filter((c): c is number => c != null),
	};
}

export function profileCosmeticsToRow(cosmetics: ProfileCosmetics): Required<ProfileCosmeticRowFields> {
	return {
		avatar_decoration_id: cosmetics.avatarDecorationId,
		profile_effect_id: cosmetics.profileEffectId,
		nameplate_id: cosmetics.nameplateId,
		display_name_font: cosmetics.displayNameFont,
		display_name_effect: cosmetics.displayNameEffect,
		display_name_color_1: cosmetics.displayNameColors[0] ?? null,
		display_name_color_2: cosmetics.displayNameColors[1] ?? null,
		display_name_color_3: cosmetics.displayNameColors[2] ?? null,
		display_name_color_4: cosmetics.displayNameColors[3] ?? null,
		theme_color_primary: cosmetics.themeColors[0] ?? null,
		theme_color_accent: cosmetics.themeColors[1] ?? null,
	};
}
