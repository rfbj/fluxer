// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): avatar decoration drawn over the avatar. It never takes pointer events,
// so clicks and hover keep reaching the avatar below.

import styles from '@app/features/cosmetics/components/AvatarDecoration.module.css';
import CosmeticItems from '@app/features/cosmetics/state/CosmeticItems';
import {cosmeticAssetURL} from '@app/features/cosmetics/utils/CosmeticMedia';
import {observer} from 'mobx-react-lite';

interface AvatarDecorationProps {
	itemId: string | null;
	size: number;
	animate: boolean;
	'data-flx'?: string;
}

export const AvatarDecoration = observer(function AvatarDecoration({itemId, size, animate}: AvatarDecorationProps) {
	const item = CosmeticItems.get(itemId);
	if (!item || item.kind !== 'avatar_decoration') return null;
	const src = cosmeticAssetURL(item.url, {pixels: size * 1.2, animated: animate && item.animated});
	return (
		<img
			className={styles.decoration}
			src={src}
			alt=""
			aria-hidden
			draggable={false}
			data-flx="cosmetics.avatar-decoration"
			data-flx-item-id={item.id}
		/>
	);
});
