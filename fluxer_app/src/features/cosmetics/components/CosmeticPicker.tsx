// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): grid to choose one cosmetic of a kind, or none. Thumbnails are still frames.

import {S} from '@app/features/cosmetics/CosmeticStrings';
import styles from '@app/features/cosmetics/components/CosmeticsEditor.module.css';
import CosmeticItems from '@app/features/cosmetics/state/CosmeticItems';
import {cosmeticAssetURL} from '@app/features/cosmetics/utils/CosmeticMedia';
import type {CosmeticKind} from '@fluxer/constants/src/CosmeticConstants';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';

interface CosmeticPickerProps {
	kind: CosmeticKind;
	label: string;
	value: string | null;
	onChange: (itemId: string | null) => void;
	'data-flx'?: string;
}

function emptyMessage(): string {
	if (CosmeticItems.catalogStatus === 'error') return S.loadError;
	if (CosmeticItems.catalogStatus === 'success') return S.emptyKind;
	return S.loading;
}

export const CosmeticPicker = observer(function CosmeticPicker({kind, label, value, onChange}: CosmeticPickerProps) {
	const items = CosmeticItems.catalog.filter((item) => item.kind === kind);
	const wide = kind === 'nameplate';
	return (
		<div className={styles.group} role="radiogroup" aria-label={label} data-flx={`cosmetics.picker.${kind}`}>
			<p className={styles.label} data-flx="cosmetics.cosmetic-picker.label">
				{label}
			</p>
			{items.length === 0 && (
				<p className={styles.hint} data-flx="cosmetics.picker.empty">
					{emptyMessage()}
				</p>
			)}
			<div className={clsx(styles.grid, wide && styles.gridWide)} data-flx="cosmetics.picker.grid">
				<button
					type="button"
					role="radio"
					aria-checked={value === null}
					className={clsx(styles.option, value === null && styles.optionSelected)}
					onClick={() => onChange(null)}
					data-flx="cosmetics.picker.none"
				>
					{S.none}
				</button>
				{items.map((item) => (
					<button
						key={item.id}
						type="button"
						role="radio"
						aria-checked={value === item.id}
						aria-label={item.status === 'private' ? `${item.name} (${S.pending})` : item.name}
						className={clsx(styles.option, value === item.id && styles.optionSelected)}
						onClick={() => onChange(item.id)}
						data-flx="cosmetics.picker.option"
						data-flx-item-id={item.id}
					>
						<img
							className={styles.optionImage}
							src={cosmeticAssetURL(item.url, {pixels: wide ? 160 : 64, animated: false})}
							alt=""
							draggable={false}
							data-flx="cosmetics.picker.option-image"
						/>
						<span className={styles.optionName} data-flx="cosmetics.picker.option-name">
							{item.name}
						</span>
						{item.status === 'private' && (
							<span className={styles.pendingBadge} aria-hidden data-flx="cosmetics.picker.pending">
								{S.pending}
							</span>
						)}
					</button>
				))}
			</div>
		</div>
	);
});
