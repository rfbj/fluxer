// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): cosmetics section of Settings → Profile. Edits are a local draft with a
// live preview; Save sends one PATCH (account or the selected server) and Cancel restores the draft.

import {S} from '@app/features/cosmetics/CosmeticStrings';
import * as CosmeticCommands from '@app/features/cosmetics/commands/CosmeticCommands';
import {CosmeticModeration, CosmeticUpload} from '@app/features/cosmetics/components/CosmeticLibrary';
import {CosmeticPicker} from '@app/features/cosmetics/components/CosmeticPicker';
import styles from '@app/features/cosmetics/components/CosmeticsEditor.module.css';
import {Nameplate, nameplateHostClassName} from '@app/features/cosmetics/components/Nameplate';
import {NameStyleEditor} from '@app/features/cosmetics/components/NameStyleEditor';
import {ProfileEffect} from '@app/features/cosmetics/components/ProfileEffect';
import {StyledDisplayName} from '@app/features/cosmetics/components/StyledDisplayName';
import {NO_COSMETICS, type UserCosmetics} from '@app/features/cosmetics/models/UserCosmetics';
import CosmeticItems from '@app/features/cosmetics/state/CosmeticItems';
import {apiErrorMessage} from '@app/features/cosmetics/utils/CosmeticErrors';
import {themeBackground} from '@app/features/cosmetics/utils/CosmeticMedia';
import GuildMembers from '@app/features/member/state/GuildMembers';
import {Button} from '@app/features/ui/button/Button';
import {Avatar} from '@app/features/ui/components/Avatar';
import {ColorPickerField} from '@app/features/ui/components/form/ColorPickerField';
import Users from '@app/features/user/state/Users';
import * as NicknameUtils from '@app/features/user/utils/NicknameUtils';
import type {DisplayNameStyles} from '@fluxer/schema/src/domains/user/CosmeticSchemas';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {useEffect, useState} from 'react';

const DEFAULT_THEME: [number, number] = [0x5865f2, 0x202225];

interface Draft {
	decoration: string | null;
	nameplate: string | null;
	effect: string | null;
	nameStyles: DisplayNameStyles | null;
	theme: [number, number] | null;
}

function toDraft(source: UserCosmetics): Draft {
	const theme = source.themeColors;
	return {
		decoration: source.avatarDecorationId,
		nameplate: source.nameplateId,
		effect: source.profileEffectId ?? null,
		nameStyles: source.displayNameStyles,
		theme: theme && theme.length >= 2 ? [theme[0], theme[1]] : null,
	};
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function patchOf(base: Draft, draft: Draft): CosmeticCommands.CosmeticPatchBody {
	const body: CosmeticCommands.CosmeticPatchBody = {};
	if (base.decoration !== draft.decoration) body.avatar_decoration_id = draft.decoration;
	if (base.nameplate !== draft.nameplate) body.nameplate_id = draft.nameplate;
	if (base.effect !== draft.effect) body.profile_effect_id = draft.effect;
	if (!same(base.nameStyles, draft.nameStyles)) {
		body.display_name_styles = draft.nameStyles ? {...draft.nameStyles, colors: [...draft.nameStyles.colors]} : null;
	}
	if (!same(base.theme, draft.theme)) body.theme_colors = draft.theme ? [...draft.theme] : null;
	return body;
}

interface CosmeticsEditorProps {
	guildId: string | null;
	'data-flx'?: string;
}

export const CosmeticsEditor = observer(function CosmeticsEditor({guildId}: CosmeticsEditorProps) {
	const user = Users.getCurrentUser();
	const member = guildId && user ? GuildMembers.getMember(guildId, user.id) : null;
	const source = guildId ? (member?.cosmetics ?? NO_COSMETICS) : (user?.cosmetics ?? NO_COSMETICS);
	const base = toDraft(source);
	const baseKey = `${guildId ?? 'global'}:${JSON.stringify(base)}`;
	const [draft, setDraft] = useState<Draft>(base);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [saved, setSaved] = useState(false);
	useEffect(() => {
		setDraft(base);
		setError(null);
	}, [baseKey]);
	useEffect(() => {
		void CosmeticItems.loadCatalog();
	}, []);
	if (!user) return null;
	const dirty = !same(base, draft);
	const update = (patch: Partial<Draft>) => {
		setSaved(false);
		setDraft({...draft, ...patch});
	};
	const handleSave = async () => {
		setSaving(true);
		setError(null);
		try {
			await CosmeticCommands.savePatch(guildId, patchOf(base, draft));
			setSaved(true);
		} catch (saveError) {
			setError(apiErrorMessage(saveError, S.saveFailed));
		} finally {
			setSaving(false);
		}
	};
	const status = CosmeticItems.catalogStatus;
	return (
		<div className={styles.layout} data-flx="cosmetics.editor">
			<div className={styles.column} data-flx="cosmetics.editor.controls">
				<p className={styles.hint} data-flx="cosmetics.cosmetics-editor.hint">
					{guildId ? S.descriptionGuild : S.description}
				</p>
				{status === 'pending' && (
					<p className={styles.status} data-flx="cosmetics.cosmetics-editor.status">
						{S.loading}
					</p>
				)}
				{status === 'error' && (
					<div className={styles.actions} data-flx="cosmetics.editor.load-error">
						<p className={styles.error} data-flx="cosmetics.cosmetics-editor.error">
							{S.loadFailed}
						</p>
						<Button
							small
							variant="secondary"
							onClick={() => CosmeticItems.loadCatalog(true)}
							data-flx="cosmetics.editor.retry"
						>
							{S.retry}
						</Button>
					</div>
				)}
				<CosmeticPicker
					kind="avatar_decoration"
					label={S.decoration}
					value={draft.decoration}
					onChange={(decoration) => update({decoration})}
					data-flx="cosmetics.editor.decoration"
				/>
				<CosmeticPicker
					kind="nameplate"
					label={S.nameplate}
					value={draft.nameplate}
					onChange={(nameplate) => update({nameplate})}
					data-flx="cosmetics.editor.nameplate"
				/>
				<CosmeticPicker
					kind="profile_effect"
					label={S.profileEffect}
					value={draft.effect}
					onChange={(effect) => update({effect})}
					data-flx="cosmetics.editor.profile-effect"
				/>
				<NameStyleEditor
					value={draft.nameStyles}
					onChange={(nameStyles) => update({nameStyles})}
					data-flx="cosmetics.editor.name-style"
				/>
				<div className={styles.group} data-flx="cosmetics.editor.theme">
					<p className={styles.label} data-flx="cosmetics.cosmetics-editor.label">
						{S.theme}
					</p>
					<div className={styles.colorRow} data-flx="cosmetics.editor.theme-row">
						<button
							type="button"
							aria-pressed={draft.theme === null}
							className={clsx(styles.chip, draft.theme === null && styles.chipSelected)}
							onClick={() => update({theme: draft.theme ? null : DEFAULT_THEME})}
							data-flx="cosmetics.editor.theme-toggle"
						>
							{S.clearTheme}
						</button>
						{draft.theme && (
							<>
								<ColorPickerField
									label={S.themePrimary}
									value={draft.theme[0]}
									onChange={(color) => update({theme: [color, draft.theme?.[1] ?? DEFAULT_THEME[1]]})}
									data-flx="cosmetics.editor.theme-primary"
								/>
								<ColorPickerField
									label={S.themeAccent}
									value={draft.theme[1]}
									onChange={(color) => update({theme: [draft.theme?.[0] ?? DEFAULT_THEME[0], color]})}
									data-flx="cosmetics.editor.theme-accent"
								/>
							</>
						)}
					</div>
				</div>
				<div className={styles.actions} data-flx="cosmetics.editor.actions">
					<Button disabled={!dirty || saving} submitting={saving} onClick={handleSave} data-flx="cosmetics.editor.save">
						{saving ? S.saving : S.save}
					</Button>
					<Button
						variant="secondary"
						disabled={!dirty || saving}
						onClick={() => {
							setDraft(base);
							setError(null);
						}}
						data-flx="cosmetics.editor.cancel"
					>
						{S.cancel}
					</Button>
					{saved && !dirty && (
						<p className={styles.status} role="status" data-flx="cosmetics.cosmetics-editor.status--2">
							{S.saved}
						</p>
					)}
				</div>
				{error && (
					<p className={styles.error} role="alert" data-flx="cosmetics.editor.error">
						{error}
					</p>
				)}
				<CosmeticUpload data-flx="cosmetics.editor.upload" />
				<CosmeticModeration data-flx="cosmetics.editor.moderation" />
			</div>
			<section className={styles.preview} aria-label={S.preview} data-flx="cosmetics.editor.preview">
				<p className={styles.label} data-flx="cosmetics.cosmetics-editor.label--2">
					{S.preview}
				</p>
				<div
					className={styles.previewCard}
					style={{backgroundImage: themeBackground(draft.theme)}}
					data-flx="cosmetics.editor.preview-card"
				>
					<Avatar
						user={user}
						size={80}
						decorationOverride={draft.decoration}
						forceAnimate
						data-flx="cosmetics.editor.preview-avatar"
					/>
					<span className={styles.previewName} data-flx="cosmetics.editor.preview-name">
						<StyledDisplayName nameStyles={draft.nameStyles} data-flx="cosmetics.editor.preview-styled-name">
							{NicknameUtils.getNickname(user, guildId)}
						</StyledDisplayName>
					</span>
					{draft.effect && <ProfileEffect itemId={draft.effect} data-flx="cosmetics.editor.preview-effect" />}
				</div>
				<div
					className={clsx(styles.previewRow, draft.nameplate && nameplateHostClassName)}
					data-flx="cosmetics.editor.preview-row"
				>
					{draft.nameplate && <Nameplate itemId={draft.nameplate} data-flx="cosmetics.editor.preview-nameplate" />}
					<Avatar
						user={user}
						size={32}
						decorationOverride={draft.decoration}
						data-flx="cosmetics.editor.preview-row-avatar"
					/>
					<StyledDisplayName nameStyles={draft.nameStyles} data-flx="cosmetics.editor.preview-row-name">
						{NicknameUtils.getNickname(user, guildId)}
					</StyledDisplayName>
				</div>
			</section>
		</div>
	);
});
