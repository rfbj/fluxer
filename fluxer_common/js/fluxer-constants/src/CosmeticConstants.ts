// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F1): profile cosmetics, free for every user of the instance.

export const COSMETIC_KINDS = ['avatar_decoration', 'profile_effect', 'nameplate'] as const;
export type CosmeticKind = (typeof COSMETIC_KINDS)[number];

/** Exact pixel size every uploaded asset of a kind must have. */
export const COSMETIC_DIMENSIONS: Record<CosmeticKind, {readonly width: number; readonly height: number}> = {
	avatar_decoration: {width: 256, height: 256},
	profile_effect: {width: 450, height: 880},
	nameplate: {width: 512, height: 128},
};

export const COSMETIC_STATUSES = ['approved', 'private'] as const;
export type CosmeticStatus = (typeof COSMETIC_STATUSES)[number];

export const COSMETIC_MAX_BYTES = 512 * 1024;
export const COSMETIC_MAX_UPLOADS_PER_USER = 10;
export const COSMETIC_NAME_MIN_LENGTH = 2;
export const COSMETIC_NAME_MAX_LENGTH = 32;
export const COSMETIC_CATEGORY_MAX_LENGTH = 32;
export const COSMETIC_ALLOWED_CONTENT_TYPES = ['image/png', 'image/apng', 'image/webp', 'image/gif'] as const;

/** Display name fonts: 0 is the default font of the app. */
export const DISPLAY_NAME_FONT_COUNT = 8;
/** Display name effects: solid, gradient, glow, neon, toon. */
export const DISPLAY_NAME_EFFECTS = ['solid', 'gradient', 'glow', 'neon', 'toon'] as const;
export const DISPLAY_NAME_MAX_COLORS = 2;
export const COSMETIC_COLOR_MAX = 0xffffff;
