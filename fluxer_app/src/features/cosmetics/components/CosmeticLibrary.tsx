// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): upload of new cosmetics (private until approved) and the approval list
// for whoever holds the cosmetic:manage ACL. The server validates again; this only gives early errors.

import {S} from '@app/features/cosmetics/CosmeticStrings';
import * as CosmeticCommands from '@app/features/cosmetics/commands/CosmeticCommands';
import styles from '@app/features/cosmetics/components/CosmeticsEditor.module.css';
import CosmeticItems from '@app/features/cosmetics/state/CosmeticItems';
import {apiErrorMessage} from '@app/features/cosmetics/utils/CosmeticErrors';
import {cosmeticAssetURL} from '@app/features/cosmetics/utils/CosmeticMedia';
import {openFilePicker} from '@app/features/messaging/utils/FilePickerUtils';
import {Button} from '@app/features/ui/button/Button';
import {Input} from '@app/features/ui/components/form/FormInput';
import Users from '@app/features/user/state/Users';
import {
	COSMETIC_ALLOWED_CONTENT_TYPES,
	COSMETIC_DIMENSIONS,
	COSMETIC_MAX_BYTES,
	COSMETIC_NAME_MAX_LENGTH,
	COSMETIC_NAME_MIN_LENGTH,
	type CosmeticKind,
} from '@fluxer/constants/src/CosmeticConstants';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {useState} from 'react';

const MANAGE_ACL = 'cosmetic:manage';
const KIND_LABEL: Record<CosmeticKind, string> = {
	avatar_decoration: S.decoration,
	nameplate: S.nameplate,
	profile_effect: S.profileEffect,
};

function readAsDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}

function imageSize(dataUrl: string): Promise<{width: number; height: number}> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = () => resolve({width: image.naturalWidth, height: image.naturalHeight});
		image.onerror = () => reject(new Error('decode'));
		image.src = dataUrl;
	});
}

async function validate(kind: CosmeticKind, file: File): Promise<{dataUrl: string} | {error: string}> {
	if (!(COSMETIC_ALLOWED_CONTENT_TYPES as ReadonlyArray<string>).includes(file.type)) return {error: S.wrongType};
	if (file.size > COSMETIC_MAX_BYTES) return {error: S.tooBig};
	const dataUrl = await readAsDataUrl(file);
	const expected = COSMETIC_DIMENSIONS[kind];
	try {
		const {width, height} = await imageSize(dataUrl);
		if (width !== expected.width || height !== expected.height) {
			return {error: S.wrongSize(width, height, expected.width, expected.height)};
		}
	} catch {
		return {error: S.wrongType};
	}
	return {dataUrl};
}

export const CosmeticUpload = observer(function CosmeticUpload(_props: {'data-flx'?: string}) {
	const [kind, setKind] = useState<CosmeticKind>('avatar_decoration');
	const [name, setName] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const nameValid = name.trim().length >= COSMETIC_NAME_MIN_LENGTH;
	const handlePick = async () => {
		setError(null);
		const [file] = await openFilePicker({accept: COSMETIC_ALLOWED_CONTENT_TYPES.join(',')});
		if (!file) return;
		setBusy(true);
		try {
			const checked = await validate(kind, file);
			if ('error' in checked) {
				setError(checked.error);
				return;
			}
			const image = checked.dataUrl.slice(checked.dataUrl.indexOf(',') + 1);
			const item = await CosmeticCommands.create({kind, name: name.trim(), image});
			CosmeticItems.addToCatalog(item);
			setName('');
		} catch (uploadError) {
			setError(apiErrorMessage(uploadError, S.uploadFailed));
		} finally {
			setBusy(false);
		}
	};
	return (
		<div className={styles.group} data-flx="cosmetics.upload">
			<p className={styles.label} data-flx="cosmetics.cosmetic-library.cosmetic-upload.label">
				{S.upload}
			</p>
			<p className={styles.hint} data-flx="cosmetics.cosmetic-library.cosmetic-upload.hint">
				{S.uploadHint}
			</p>
			<div className={styles.chips} role="radiogroup" aria-label={S.uploadKind} data-flx="cosmetics.upload.kinds">
				{(Object.keys(KIND_LABEL) as Array<CosmeticKind>).map((option) => (
					<button
						key={option}
						type="button"
						role="radio"
						aria-checked={kind === option}
						className={clsx(styles.chip, kind === option && styles.chipSelected)}
						onClick={() => setKind(option)}
						data-flx="cosmetics.upload.kind"
					>
						{KIND_LABEL[option]}
					</button>
				))}
			</div>
			<Input
				type="text"
				value={name}
				maxLength={COSMETIC_NAME_MAX_LENGTH}
				placeholder={S.uploadName}
				aria-label={S.uploadName}
				onChange={(event) => setName(event.target.value)}
				data-flx="cosmetics.upload.name"
			/>
			<div className={styles.actions} data-flx="cosmetics.upload.actions">
				<Button
					variant="secondary"
					disabled={busy || !nameValid}
					submitting={busy}
					onClick={handlePick}
					data-flx="cosmetics.upload.pick"
				>
					{busy ? S.uploading : S.chooseFile}
				</Button>
			</div>
			{error && (
				<p className={styles.error} role="alert" data-flx="cosmetics.upload.error">
					{error}
				</p>
			)}
		</div>
	);
});

export const CosmeticModeration = observer(function CosmeticModeration(_props: {'data-flx'?: string}) {
	const [error, setError] = useState<string | null>(null);
	const [busyId, setBusyId] = useState<string | null>(null);
	if (!Users.getCurrentUser()?.hasAdminAcl(MANAGE_ACL)) return null;
	const pending = CosmeticItems.catalog.filter((item) => item.status === 'private');
	const run = async (itemId: string, action: () => Promise<void>) => {
		setBusyId(itemId);
		setError(null);
		try {
			await action();
		} catch (actionError) {
			setError(apiErrorMessage(actionError, S.saveFailed));
		} finally {
			setBusyId(null);
		}
	};
	return (
		<div className={styles.group} data-flx="cosmetics.moderation">
			<p className={styles.label} data-flx="cosmetics.cosmetic-library.cosmetic-moderation.label">
				{S.moderation}
			</p>
			{pending.length === 0 && (
				<p className={styles.hint} data-flx="cosmetics.cosmetic-library.cosmetic-moderation.hint">
					{S.moderationEmpty}
				</p>
			)}
			{pending.map((item) => (
				<div key={item.id} className={styles.moderationRow} data-flx="cosmetics.moderation.row">
					<img
						className={styles.moderationImage}
						src={cosmeticAssetURL(item.url, {pixels: 96, animated: false})}
						alt=""
						data-flx="cosmetics.moderation.image"
					/>
					<span className={styles.moderationName} data-flx="cosmetics.moderation.name">
						{`${item.name} · ${KIND_LABEL[item.kind]}`}
					</span>
					<Button
						small
						disabled={busyId !== null}
						onClick={() =>
							run(item.id, async () => {
								CosmeticItems.upsert([await CosmeticCommands.update(item.id, {status: 'approved'})]);
							})
						}
						data-flx="cosmetics.moderation.approve"
					>
						{S.approve}
					</Button>
					<Button
						small
						variant="danger"
						disabled={busyId !== null}
						onClick={() =>
							run(item.id, async () => {
								await CosmeticCommands.remove(item.id);
								CosmeticItems.removeFromCatalog(item.id);
							})
						}
						data-flx="cosmetics.moderation.remove"
					>
						{S.remove}
					</Button>
				</div>
			))}
			{error && (
				<p className={styles.error} role="alert" data-flx="cosmetics.moderation.error">
					{error}
				</p>
			)}
		</div>
	);
});
