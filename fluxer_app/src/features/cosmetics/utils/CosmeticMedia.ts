// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): URLs of cosmetic assets. Animated items serve a static first frame
// with ?animated=false, used whenever motion is not allowed.

import {resolveDesktopDisplayResourceURL} from '@app/features/messaging/utils/DesktopResourceUrl';
import {MEDIA_PROXY_IMAGE_SIZES} from '@fluxer/constants/src/MediaProxyImageSizes';

function closestSize(pixels: number): number {
	const wanted = Math.max(1, Math.ceil(pixels));
	const sizes = MEDIA_PROXY_IMAGE_SIZES.map(Number);
	return sizes.find((size) => size >= wanted) ?? sizes[sizes.length - 1];
}

export function cosmeticAssetURL(baseUrl: string, options: {pixels: number; animated: boolean}): string {
	if (!baseUrl) return baseUrl;
	try {
		const url = new URL(baseUrl);
		url.searchParams.set('size', String(closestSize(options.pixels * (window.devicePixelRatio || 1))));
		url.searchParams.set('animated', options.animated ? 'true' : 'false');
		return resolveDesktopDisplayResourceURL(url.toString());
	} catch {
		return baseUrl;
	}
}

/** 0xRRGGBB integer to a CSS color. */
export function intToCssColor(value: number): string {
	return `#${(value & 0xffffff).toString(16).padStart(6, '0')}`;
}
