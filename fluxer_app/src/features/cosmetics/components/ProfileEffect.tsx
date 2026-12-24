// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): profile effect drawn over the profile card. Still frame by default;
// it plays while the pointer is over the card, within the animation and reduced motion settings.

import {useShouldAnimate} from '@app/features/app/hooks/useShouldAnimate';
import styles from '@app/features/cosmetics/components/ProfileEffect.module.css';
import CosmeticItems from '@app/features/cosmetics/state/CosmeticItems';
import {cosmeticAssetURL} from '@app/features/cosmetics/utils/CosmeticMedia';
import {useHostHover} from '@app/features/cosmetics/utils/useHostHover';
import {observer} from 'mobx-react-lite';
import {useRef} from 'react';

interface ProfileEffectProps {
	itemId: string | null | undefined;
	width?: number;
	'data-flx'?: string;
}

export const ProfileEffect = observer(function ProfileEffect({itemId, width = 300}: ProfileEffectProps) {
	const ref = useRef<HTMLSpanElement | null>(null);
	const item = CosmeticItems.get(itemId);
	const hovering = useHostHover(ref, item != null);
	const animate = useShouldAnimate({kind: 'banner', isAnimated: item?.animated === true, isHovering: hovering});
	if (!item || item.kind !== 'profile_effect') return null;
	return (
		<span ref={ref} className={styles.effect} aria-hidden data-flx="cosmetics.profile-effect">
			<img
				className={styles.image}
				src={cosmeticAssetURL(item.url, {pixels: width, animated: animate && item.animated})}
				alt=""
				draggable={false}
				data-flx="cosmetics.profile-effect.image"
			/>
		</span>
	);
});
