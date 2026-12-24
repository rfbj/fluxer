// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F2): profile cosmetics carried by users, members and profiles.

import type {DisplayNameStyles} from '@fluxer/schema/src/domains/user/CosmeticSchemas';

export interface CosmeticWire {
	avatar_decoration_id?: string | null;
	nameplate_id?: string | null;
	display_name_styles?: DisplayNameStyles | null;
	profile_effect_id?: string | null;
	theme_colors?: Array<number> | null;
}

export interface UserCosmetics {
	readonly avatarDecorationId: string | null;
	readonly nameplateId: string | null;
	readonly displayNameStyles: DisplayNameStyles | null;
	/** Only in private users and profiles; undefined when the payload did not carry it. */
	readonly profileEffectId: string | null | undefined;
	readonly themeColors: ReadonlyArray<number> | null | undefined;
}

export const NO_COSMETICS: UserCosmetics = Object.freeze({
	avatarDecorationId: null,
	nameplateId: null,
	displayNameStyles: null,
	profileEffectId: undefined,
	themeColors: undefined,
});

const has = (obj: object, key: string): boolean => Object.hasOwn(obj, key);

function freezeStyles(styles: DisplayNameStyles | null | undefined): DisplayNameStyles | null {
	if (!styles) return null;
	return Object.freeze({font_id: styles.font_id, effect_id: styles.effect_id, colors: [...styles.colors]});
}

function freezeColors(colors: ReadonlyArray<number> | null | undefined): ReadonlyArray<number> | null {
	return colors ? Object.freeze([...colors]) : null;
}

/** Reads cosmetics from a wire object. Partial fields are omitted by the server when unset. */
export function readCosmetics(wire: CosmeticWire): UserCosmetics {
	return Object.freeze({
		avatarDecorationId: wire.avatar_decoration_id ?? null,
		nameplateId: wire.nameplate_id ?? null,
		displayNameStyles: freezeStyles(wire.display_name_styles),
		profileEffectId: has(wire, 'profile_effect_id') ? (wire.profile_effect_id ?? null) : undefined,
		themeColors: has(wire, 'theme_colors') ? freezeColors(wire.theme_colors) : undefined,
	});
}

/**
 * Merges an update into the current cosmetics, as wire fields. A full partial user (it carries
 * `username`) states every partial cosmetic: a missing key means none. A local patch keeps the
 * fields it does not name.
 */
export function mergeCosmeticWire(current: UserCosmetics, update: CosmeticWire & {username?: unknown}): CosmeticWire {
	const full = has(update, 'username');
	const pick = <T>(key: keyof CosmeticWire, value: T): T | null => {
		if (has(update, key)) return (update[key] as T | null | undefined) ?? null;
		return full ? null : value;
	};
	const out: CosmeticWire = {};
	const decoration = pick('avatar_decoration_id', current.avatarDecorationId);
	if (decoration) out.avatar_decoration_id = decoration;
	const nameplate = pick('nameplate_id', current.nameplateId);
	if (nameplate) out.nameplate_id = nameplate;
	const styles = pick('display_name_styles', current.displayNameStyles);
	if (styles) out.display_name_styles = styles;
	const effect = has(update, 'profile_effect_id') ? (update.profile_effect_id ?? null) : current.profileEffectId;
	if (effect !== undefined) out.profile_effect_id = effect;
	const theme = has(update, 'theme_colors') ? (update.theme_colors ?? null) : current.themeColors;
	if (theme !== undefined) out.theme_colors = theme ? [...theme] : null;
	return out;
}

export function cosmeticsToWire(cosmetics: UserCosmetics): CosmeticWire {
	return mergeCosmeticWire(cosmetics, {});
}

function sameColors(a: ReadonlyArray<number> | null | undefined, b: ReadonlyArray<number> | null | undefined) {
	if (a === b) return true;
	if (!a || !b || a.length !== b.length) return false;
	return a.every((value, index) => value === b[index]);
}

export function sameCosmetics(a: UserCosmetics, b: UserCosmetics): boolean {
	if (a === b) return true;
	const sa = a.displayNameStyles;
	const sb = b.displayNameStyles;
	return (
		a.avatarDecorationId === b.avatarDecorationId &&
		a.nameplateId === b.nameplateId &&
		a.profileEffectId === b.profileEffectId &&
		sameColors(a.themeColors, b.themeColors) &&
		(sa === sb ||
			(!!sa && !!sb && sa.font_id === sb.font_id && sa.effect_id === sb.effect_id && sameColors(sa.colors, sb.colors)))
	);
}

/** Per-server cosmetics win over the account's; a field the member leaves empty falls back. */
export function effectiveCosmetics(user: UserCosmetics, member: UserCosmetics | null | undefined): UserCosmetics {
	if (!member) return user;
	return {
		avatarDecorationId: member.avatarDecorationId ?? user.avatarDecorationId,
		nameplateId: member.nameplateId ?? user.nameplateId,
		displayNameStyles: member.displayNameStyles ?? user.displayNameStyles,
		profileEffectId: member.profileEffectId ?? user.profileEffectId,
		themeColors: member.themeColors ?? user.themeColors,
	};
}
