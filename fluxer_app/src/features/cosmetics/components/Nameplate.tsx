// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): nameplate drawn behind a row. It shows a still frame and plays while
// the pointer is over the row, unless reduced motion or the animation settings say otherwise.

import {useShouldAnimate} from '@app/features/app/hooks/useShouldAnimate';
import styles from '@app/features/cosmetics/components/Nameplate.module.css';
import CosmeticItems from '@app/features/cosmetics/state/CosmeticItems';
import {cosmeticAssetURL} from '@app/features/cosmetics/utils/CosmeticMedia';
import {useHostHover} from '@app/features/cosmetics/utils/useHostHover';
import {observer} from 'mobx-react-lite';
import {useRef} from 'react';

export const nameplateHostClassName = styles.host;

interface NameplateProps {
	itemId: string | null | undefined;
	/** Width of the row in CSS pixels, used to pick the asset size. */
	width?: number;
	'data-flx'?: string;
}

export const Nameplate = observer(function Nameplate({itemId, width = 240}: NameplateProps) {
	const ref = useRef<HTMLSpanElement | null>(null);
	const item = CosmeticItems.get(itemId);
	const hovering = useHostHover(ref, item != null);
	const animate = useShouldAnimate({
		kind: 'avatar',
		isAnimated: item?.animated === true,
		isHovering: hovering,
	});
	if (!item || item.kind !== 'nameplate') return null;
	return (
		<span ref={ref} className={styles.nameplate} aria-hidden data-flx="cosmetics.nameplate">
			<img
				className={styles.image}
				src={cosmeticAssetURL(item.url, {pixels: width, animated: animate && item.animated})}
				alt=""
				draggable={false}
				data-flx="cosmetics.nameplate.image"
			/>
		</span>
	);
});
