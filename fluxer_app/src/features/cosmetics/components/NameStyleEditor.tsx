// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): font, effect and up to four colors of the display name.

import {S} from '@app/features/cosmetics/CosmeticStrings';
import styles from '@app/features/cosmetics/components/CosmeticsEditor.module.css';
import {Button} from '@app/features/ui/button/Button';
import {ColorPickerField} from '@app/features/ui/components/form/ColorPickerField';
import {DISPLAY_NAME_MAX_COLORS} from '@fluxer/constants/src/CosmeticConstants';
import type {DisplayNameStyles} from '@fluxer/schema/src/domains/user/CosmeticSchemas';
import {clsx} from 'clsx';

const BUNDLED_FONTS = 12;
// Each new color starts different from the previous ones, so a 2+ color effect is visible right away.
const NEW_COLORS = [0xffffff, 0x5865f2, 0xeb459e, 0xfee75c] as const;

interface NameStyleEditorProps {
	value: DisplayNameStyles | null;
	onChange: (value: DisplayNameStyles | null) => void;
	'data-flx'?: string;
}

function normalize(next: DisplayNameStyles): DisplayNameStyles | null {
	return next.font_id === 0 && next.effect_id === 0 && next.colors.length === 0 ? null : next;
}

export function NameStyleEditor({value, onChange}: NameStyleEditorProps) {
	const current: DisplayNameStyles = value ?? {font_id: 0, effect_id: 0, colors: []};
	const set = (patch: Partial<DisplayNameStyles>) => onChange(normalize({...current, ...patch}));
	const knownEffect = current.effect_id < S.effects.length;
	return (
		<div className={styles.group} data-flx="cosmetics.name-style">
			<p className={styles.label} data-flx="cosmetics.name-style-editor.label">
				{S.nameStyle}
			</p>
			<div className={styles.group} role="radiogroup" aria-label={S.font} data-flx="cosmetics.name-style.fonts">
				<p className={styles.hint} data-flx="cosmetics.name-style-editor.hint">
					{S.font}
				</p>
				<div className={styles.chips} data-flx="cosmetics.name-style.font-chips">
					{Array.from({length: BUNDLED_FONTS + 1}, (_, fontId) => (
						<button
							key={fontId}
							type="button"
							role="radio"
							aria-checked={current.font_id === fontId}
							aria-label={fontId === 0 ? S.defaultFont : `${S.font} ${fontId}`}
							className={clsx(styles.chip, current.font_id === fontId && styles.chipSelected)}
							style={fontId === 0 ? undefined : {fontFamily: `'Fluxer Name ${fontId}', sans-serif`}}
							onClick={() => set({font_id: fontId})}
							data-flx="cosmetics.name-style.font"
						>
							{fontId === 0 ? S.defaultFont : 'Aa'}
						</button>
					))}
				</div>
			</div>
			<div className={styles.group} role="radiogroup" aria-label={S.effect} data-flx="cosmetics.name-style.effects">
				<p className={styles.hint} data-flx="cosmetics.name-style-editor.hint--2">
					{S.effect}
				</p>
				<div className={styles.chips} data-flx="cosmetics.name-style.effect-chips">
					{S.effects.map((label, effectId) => (
						<button
							key={label}
							type="button"
							role="radio"
							aria-checked={current.effect_id === effectId}
							className={clsx(styles.chip, current.effect_id === effectId && styles.chipSelected)}
							onClick={() => set({effect_id: effectId})}
							data-flx="cosmetics.name-style.effect"
						>
							{label}
						</button>
					))}
					{!knownEffect && (
						<button
							type="button"
							role="radio"
							aria-checked
							className={clsx(styles.chip, styles.chipSelected)}
							data-flx="cosmetics.name-style.effect-imported"
						>
							{`${S.effect} ${current.effect_id}`}
						</button>
					)}
				</div>
			</div>
			<div className={styles.group} data-flx="cosmetics.name-style.colors">
				<p className={styles.hint} data-flx="cosmetics.name-style-editor.hint--3">
					{S.colors}
				</p>
				<div className={styles.colorRow} data-flx="cosmetics.name-style.color-row">
					{current.colors.map((color, index) => (
						<div key={`${index}-${color}`} className={styles.colorItem} data-flx="cosmetics.name-style.color">
							<ColorPickerField
								label={S.colorN(index + 1)}
								value={color}
								onChange={(next) => {
									const colors = [...current.colors];
									colors[index] = next;
									set({colors});
								}}
								data-flx="cosmetics.name-style.color-picker"
							/>
							<Button
								variant="ghost"
								small
								onClick={() => set({colors: current.colors.filter((_, i) => i !== index)})}
								data-flx="cosmetics.name-style.remove-color"
							>
								{S.removeColor}
							</Button>
						</div>
					))}
					{current.colors.length < DISPLAY_NAME_MAX_COLORS && (
						<Button
							variant="secondary"
							small
							onClick={() => set({colors: [...current.colors, NEW_COLORS[current.colors.length] ?? 0xffffff]})}
							data-flx="cosmetics.name-style.add-color"
						>
							{S.addColor}
						</Button>
					)}
				</div>
			</div>
		</div>
	);
}
