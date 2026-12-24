// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F1): wire shape of the profile cosmetics. Partials (messages, member list)
// omit unset fields so the common case adds no bytes; profiles carry every field.

import type {ProfileCosmetics} from '@app/api/database/types/CosmeticTypes';
import type {DisplayNameStyles} from '@fluxer/schema/src/domains/user/CosmeticSchemas';

export interface PartialCosmeticWire {
	avatar_decoration_id?: string | null;
	nameplate_id?: string | null;
	display_name_styles?: DisplayNameStyles | null;
}

export interface ProfileCosmeticWire {
	avatar_decoration_id: string | null;
	profile_effect_id: string | null;
	nameplate_id: string | null;
	display_name_styles: DisplayNameStyles | null;
	theme_colors: Array<number> | null;
}

export function displayNameStylesOf(cosmetics: ProfileCosmetics): DisplayNameStyles | null {
	if (
		cosmetics.displayNameFont == null &&
		cosmetics.displayNameEffect == null &&
		cosmetics.displayNameColors.length === 0
	) {
		return null;
	}
	return {
		font_id: cosmetics.displayNameFont ?? 0,
		effect_id: cosmetics.displayNameEffect ?? 0,
		colors: [...cosmetics.displayNameColors],
	};
}

export function partialCosmeticWire(cosmetics: ProfileCosmetics): PartialCosmeticWire {
	const wire: PartialCosmeticWire = {};
	if (cosmetics.avatarDecorationId != null) wire.avatar_decoration_id = cosmetics.avatarDecorationId.toString();
	if (cosmetics.nameplateId != null) wire.nameplate_id = cosmetics.nameplateId.toString();
	const styles = displayNameStylesOf(cosmetics);
	if (styles) wire.display_name_styles = styles;
	return wire;
}

export function profileCosmeticWire(cosmetics: ProfileCosmetics): ProfileCosmeticWire {
	return {
		avatar_decoration_id: cosmetics.avatarDecorationId?.toString() ?? null,
		profile_effect_id: cosmetics.profileEffectId?.toString() ?? null,
		nameplate_id: cosmetics.nameplateId?.toString() ?? null,
		display_name_styles: displayNameStylesOf(cosmetics),
		theme_colors: cosmetics.themeColors.length === 2 ? [...cosmetics.themeColors] : null,
	};
}

export const EMPTY_PROFILE_COSMETIC_WIRE: ProfileCosmeticWire = {
	avatar_decoration_id: null,
	profile_effect_id: null,
	nameplate_id: null,
	display_name_styles: null,
	theme_colors: null,
};

/** Keys that hide along with the avatar when a profile is hidden or restricted. */
export const PARTIAL_COSMETIC_KEYS = ['avatar_decoration_id', 'nameplate_id', 'display_name_styles'] as const;

export function withoutPartialCosmetics<T extends PartialCosmeticWire>(value: T): T {
	const copy = {...value};
	for (const key of PARTIAL_COSMETIC_KEYS) delete copy[key];
	return copy;
}

export function samePartialCosmetics(left: PartialCosmeticWire, right: PartialCosmeticWire): boolean {
	return (
		left.avatar_decoration_id === right.avatar_decoration_id &&
		left.nameplate_id === right.nameplate_id &&
		JSON.stringify(left.display_name_styles ?? null) === JSON.stringify(right.display_name_styles ?? null)
	);
}
