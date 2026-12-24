// SPDX-License-Identifier: AGPL-3.0-or-later

import {ProfileEffect} from '@app/features/cosmetics/components/ProfileEffect';
import type {UserCosmetics} from '@app/features/cosmetics/models/UserCosmetics';
import {themeBackground} from '@app/features/cosmetics/utils/CosmeticMedia';
import styles from '@app/features/user/components/profile/profile_card/ProfileCardLayout.module.css';
import {Trans} from '@lingui/react/macro';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useMemo} from 'react';

interface ProfileCardLayoutProps {
	borderColor: string;
	showPreviewLabel?: boolean;
	hoverRef?: (instance: HTMLDivElement | null) => void;
	className?: string;
	style?: React.CSSProperties;
	children: React.ReactNode;
	/** Fork RFBJ (PRD-001 F2): profile effect and theme colors of the card. */
	cosmetics?: UserCosmetics | null;
}

export const ProfileCardLayout: React.FC<ProfileCardLayoutProps> = observer(
	({borderColor, showPreviewLabel = false, hoverRef, className, style, children, cosmetics}) => {
		const themeImage = themeBackground(cosmetics?.themeColors);
		const cardStyle = useMemo<React.CSSProperties>(
			() => (themeImage ? {...style, borderColor, backgroundImage: themeImage} : {...style, borderColor}),
			[borderColor, style, themeImage],
		);
		return (
			<div data-flx="user.profile.profile-card.profile-card-layout.div">
				{showPreviewLabel && (
					<div className={styles.previewLabel} data-flx="user.profile.profile-card.profile-card-layout.preview-label">
						<Trans>Profile preview</Trans>
					</div>
				)}
				<div
					ref={hoverRef}
					className={clsx(styles.profileCard, className)}
					style={cardStyle}
					data-flx="user.profile.profile-card.profile-card-layout.profile-card"
				>
					{children}
					{cosmetics?.profileEffectId && (
						<ProfileEffect
							itemId={cosmetics.profileEffectId}
							data-flx="user.profile.profile-card.profile-card-layout.profile-effect"
						/>
					)}
				</div>
			</div>
		);
	},
);
