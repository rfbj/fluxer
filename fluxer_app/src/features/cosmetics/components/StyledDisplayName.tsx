// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): display name with the font, effect and colors the user chose.
// Fonts 1–12 are bundled ('Fluxer Name N'); other ids keep the app font. Effects the app does
// not know fall back to a gradient (2+ colors) or solid color, so imported profiles still render.

import styles from '@app/features/cosmetics/components/StyledDisplayName.module.css';
import {intToCssColor} from '@app/features/cosmetics/utils/CosmeticMedia';
import type {DisplayNameStyles} from '@fluxer/schema/src/domains/user/CosmeticSchemas';
import {clsx} from 'clsx';
import type React from 'react';

const BUNDLED_FONTS = 12;
const EFFECT_CLASS: Record<number, string | undefined> = {
	1: undefined,
	2: styles.gradient,
	3: styles.neon,
	4: styles.toon,
	5: styles.pop,
	6: styles.glow,
};

export function displayNameStyleProps(nameStyles: DisplayNameStyles | null | undefined): {
	className?: string;
	style?: React.CSSProperties;
} {
	if (!nameStyles) return {};
	const colors = nameStyles.colors.map(intToCssColor);
	const style: Record<string, string> = {};
	if (nameStyles.font_id >= 1 && nameStyles.font_id <= BUNDLED_FONTS) {
		style.fontFamily = `'Fluxer Name ${nameStyles.font_id}', var(--font-sans, sans-serif)`;
	}
	colors.forEach((color, index) => {
		style[`--dn-c${index + 1}`] = color;
	});
	if (colors.length > 0) style['--dn-stops'] = colors.length === 1 ? `${colors[0]}, ${colors[0]}` : colors.join(', ');
	const known = Object.hasOwn(EFFECT_CLASS, nameStyles.effect_id);
	const fallback = nameStyles.effect_id > 0 && colors.length >= 2 ? styles.gradient : undefined;
	const effect = known ? EFFECT_CLASS[nameStyles.effect_id] : fallback;
	return {className: clsx(colors.length > 0 && styles.styled, colors.length > 0 && effect), style};
}

interface StyledDisplayNameProps {
	nameStyles: DisplayNameStyles | null | undefined;
	children: React.ReactNode;
	className?: string;
	'data-flx'?: string;
}

/** Wraps the name text; without styles it renders the text as is. */
export function StyledDisplayName({nameStyles, children, className}: StyledDisplayNameProps) {
	if (!nameStyles) return <>{children}</>;
	const props = displayNameStyleProps(nameStyles);
	return (
		<span className={clsx(props.className, className)} style={props.style} data-flx="cosmetics.styled-display-name">
			{children}
		</span>
	);
}
