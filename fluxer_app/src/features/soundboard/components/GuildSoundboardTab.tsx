// SPDX-License-Identifier: AGPL-3.0-or-later

import {ConfirmModal} from '@app/features/app/components/dialogs/ConfirmModal';
import Authentication from '@app/features/auth/state/Authentication';
import {UploadSlotInfo} from '@app/features/guild/components/UploadSlotInfo';
import {openFilePicker} from '@app/features/messaging/utils/FilePickerUtils';
import Permission from '@app/features/permissions/state/Permission';
import type {SoundboardSound} from '@app/features/soundboard/commands/SoundboardCommands';
import * as SoundboardCommands from '@app/features/soundboard/commands/SoundboardCommands';
import styles from '@app/features/soundboard/components/GuildSoundboardTab.module.css';
import {S} from '@app/features/soundboard/SoundboardStrings';
import Soundboard from '@app/features/soundboard/state/Soundboard';
import {Button} from '@app/features/ui/button/Button';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import {Input} from '@app/features/ui/components/form/FormInput';
import {Slider} from '@app/features/ui/components/Slider';
import Users from '@app/features/user/state/Users';
import EntranceSoundPlaybackEngine from '@app/features/voice/engine/EntranceSoundPlaybackEngine';
import {Permissions} from '@fluxer/constants/src/ChannelConstants';
import {
	SOUNDBOARD_MAX_SOUNDS_PER_GUILD,
	SOUNDBOARD_SOUND_MAX_BYTES,
	SOUNDBOARD_SOUND_NAME_MAX_LENGTH,
	SOUNDBOARD_SOUND_NAME_MIN_LENGTH,
} from '@fluxer/constants/src/SoundboardConstants';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const ACCEPT = 'audio/mpeg,audio/ogg,audio/wav,.mp3,.ogg,.oga,.wav';

interface Draft {
	name: string;
	emoji: string;
	volume: number;
}

function readAsDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}

function defaultName(fileName: string): string {
	const base = fileName.replace(/\.[^.]+$/, '').trim();
	return base.padEnd(SOUNDBOARD_SOUND_NAME_MIN_LENGTH, '_').slice(0, SOUNDBOARD_SOUND_NAME_MAX_LENGTH);
}

function validName(name: string): boolean {
	const length = name.trim().length;
	return length >= SOUNDBOARD_SOUND_NAME_MIN_LENGTH && length <= SOUNDBOARD_SOUND_NAME_MAX_LENGTH;
}

function preview(sound: SoundboardSound): void {
	void EntranceSoundPlaybackEngine.fetchBuffer(sound.url, sound.hash).then((buffer) => {
		if (buffer) EntranceSoundPlaybackEngine.playPreview(buffer);
	});
}

const SoundEditor: React.FC<{
	initial: Draft;
	onSave: (draft: Draft) => Promise<void>;
	onCancel: () => void;
}> = ({initial, onSave, onCancel}) => {
	const [draft, setDraft] = useState<Draft>(initial);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const save = async () => {
		if (!validName(draft.name)) {
			setError(S.nameInvalid);
			return;
		}
		setSaving(true);
		setError(null);
		try {
			await onSave(draft);
		} catch {
			setError(S.saveFailed);
		} finally {
			setSaving(false);
		}
	};
	return (
		<div className={styles.editor} data-flx="soundboard.tab.editor">
			<div data-flx="soundboard.tab.editor.emoji">
				<span className={styles.fieldLabel} data-flx="soundboard.guild-soundboard-tab.sound-editor.field-label">
					{S.emoji}
				</span>
				<Input
					type="text"
					value={draft.emoji}
					maxLength={32}
					aria-label={S.emoji}
					onChange={(event) => setDraft({...draft, emoji: event.target.value})}
					data-flx="soundboard.tab.editor.emoji-input"
				/>
			</div>
			<div data-flx="soundboard.tab.editor.name">
				<span className={styles.fieldLabel} data-flx="soundboard.guild-soundboard-tab.sound-editor.field-label--2">
					{S.name}
				</span>
				<Input
					type="text"
					value={draft.name}
					maxLength={SOUNDBOARD_SOUND_NAME_MAX_LENGTH}
					aria-label={S.name}
					onChange={(event) => setDraft({...draft, name: event.target.value})}
					data-flx="soundboard.tab.editor.name-input"
				/>
			</div>
			<div className={styles.editorFull} data-flx="soundboard.tab.editor.volume">
				<span className={styles.fieldLabel} data-flx="soundboard.guild-soundboard-tab.sound-editor.field-label--3">
					{S.soundVolume}
				</span>
				<Slider
					defaultValue={draft.volume}
					factoryDefaultValue={100}
					value={draft.volume}
					minValue={0}
					maxValue={100}
					mini
					ariaLabel={S.soundVolume}
					onValueChange={(volume) => setDraft((current) => ({...current, volume}))}
					asValueChanges={(volume) => setDraft((current) => ({...current, volume}))}
					onValueRender={(value) => `${Math.round(value)}%`}
					data-flx="soundboard.guild-soundboard-tab.sound-editor.slider"
				/>
			</div>
			{error ? (
				<p className={styles.error} role="alert" data-flx="soundboard.tab.editor.error">
					{error}
				</p>
			) : null}
			<div className={styles.editorActions} data-flx="soundboard.tab.editor.actions">
				<Button variant="secondary" small onClick={onCancel} disabled={saving} data-flx="soundboard.tab.editor.cancel">
					{S.cancel}
				</Button>
				<Button small onClick={() => void save()} submitting={saving} data-flx="soundboard.tab.editor.save">
					{S.save}
				</Button>
			</div>
		</div>
	);
};

const GuildSoundboardTab: React.FC<{guildId: string}> = observer(function GuildSoundboardTab({guildId}) {
	const canCreate = Permission.can(Permissions.CREATE_EXPRESSIONS, {guildId});
	const canManage = Permission.can(Permissions.MANAGE_EXPRESSIONS, {guildId});
	const currentUserId = Authentication.currentUserId;
	const [pendingFile, setPendingFile] = useState<File | null>(null);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [uploadError, setUploadError] = useState<string | null>(null);

	useEffect(() => {
		void Soundboard.ensureLoaded(guildId, true);
	}, [guildId]);

	const sounds = Soundboard.getSounds(guildId);
	const canModify = (sound: SoundboardSound) => canManage || (canCreate && sound.user_id === currentUserId);

	const pickFile = async () => {
		setUploadError(null);
		const [file] = await openFilePicker({accept: ACCEPT});
		if (!file) return;
		if (file.size > SOUNDBOARD_SOUND_MAX_BYTES) {
			setUploadError(S.fileTooLarge);
			return;
		}
		setPendingFile(file);
	};

	const createSound = async (draft: Draft) => {
		if (!pendingFile) return;
		const sound = await readAsDataUrl(pendingFile);
		await SoundboardCommands.create(guildId, {
			name: draft.name.trim(),
			emoji_name: draft.emoji.trim() || null,
			volume: draft.volume / 100,
			sound,
		});
		setPendingFile(null);
		await Soundboard.ensureLoaded(guildId, true);
	};

	const updateSound = async (sound: SoundboardSound, draft: Draft) => {
		await SoundboardCommands.update(guildId, sound.sound_id, {
			name: draft.name.trim(),
			emoji_name: draft.emoji.trim() || null,
			volume: draft.volume / 100,
		});
		setEditingId(null);
		await Soundboard.ensureLoaded(guildId, true);
	};

	const confirmDelete = (sound: SoundboardSound) => {
		ModalCommands.push(
			modal(() => (
				<ConfirmModal
					title={S.deleteTitle}
					description={S.deleteConfirm(sound.name)}
					primaryText={S.delete}
					primaryVariant="danger"
					secondaryText={S.cancel}
					onPrimary={async () => {
						await SoundboardCommands.remove(guildId, sound.sound_id);
						await Soundboard.ensureLoaded(guildId, true);
					}}
					data-flx="soundboard.tab.delete-confirm"
				/>
			)),
		);
	};

	return (
		<div className={styles.container} data-flx="soundboard.tab">
			<p className={styles.description} data-flx="soundboard.tab.description">
				{S.tabDescription}
			</p>
			{canCreate ? (
				<UploadSlotInfo
					title={S.slots}
					currentCount={sounds.length}
					maxCount={SOUNDBOARD_MAX_SOUNDS_PER_GUILD}
					uploadButtonText={S.upload}
					onUploadClick={() => void pickFile()}
					description={S.tabDescription}
					data-flx="soundboard.tab.upload-slot-info"
				/>
			) : null}
			{uploadError ? (
				<p className={styles.error} role="alert" data-flx="soundboard.tab.upload-error">
					{uploadError}
				</p>
			) : null}
			{pendingFile ? (
				<SoundEditor
					key={`new-${pendingFile.name}-${pendingFile.size}`}
					initial={{name: defaultName(pendingFile.name), emoji: '', volume: 100}}
					onSave={createSound}
					onCancel={() => setPendingFile(null)}
					data-flx="soundboard.guild-soundboard-tab.sound-editor"
				/>
			) : null}
			<div className={styles.table} data-flx="soundboard.tab.table">
				<div className={styles.headRow} data-flx="soundboard.tab.head">
					<span data-flx="soundboard.guild-soundboard-tab.span">{S.emoji}</span>
					<span data-flx="soundboard.guild-soundboard-tab.span--2">{S.name}</span>
					<span data-flx="soundboard.guild-soundboard-tab.span--3">{S.uploadedBy}</span>
					<span data-flx="soundboard.guild-soundboard-tab.span--4" />
				</div>
				{sounds.map((sound) =>
					editingId === sound.sound_id ? (
						<SoundEditor
							key={sound.sound_id}
							initial={{
								name: sound.name,
								emoji: sound.emoji_name ?? '',
								volume: Math.round(sound.volume * 100),
							}}
							onSave={(draft) => updateSound(sound, draft)}
							onCancel={() => setEditingId(null)}
							data-flx="soundboard.guild-soundboard-tab.sound-editor--2"
						/>
					) : (
						<div key={sound.sound_id} className={styles.row} data-flx="soundboard.tab.row">
							<span className={styles.emoji} data-flx="soundboard.guild-soundboard-tab.emoji">
								{sound.emoji_name ?? ''}
							</span>
							<span className={styles.name} data-flx="soundboard.guild-soundboard-tab.name">
								{sound.name}
							</span>
							<span className={styles.uploader} data-flx="soundboard.guild-soundboard-tab.uploader">
								{Users.getUser(sound.user_id)?.displayName ?? '—'}
							</span>
							<span className={styles.actions} data-flx="soundboard.guild-soundboard-tab.actions">
								<Button variant="secondary" small onClick={() => preview(sound)} data-flx="soundboard.tab.row.preview">
									{S.preview}
								</Button>
								{canModify(sound) ? (
									<>
										<Button
											variant="secondary"
											small
											onClick={() => setEditingId(sound.sound_id)}
											data-flx="soundboard.tab.row.edit"
										>
											{S.edit}
										</Button>
										<Button
											variant="danger"
											small
											onClick={() => confirmDelete(sound)}
											data-flx="soundboard.tab.row.delete"
										>
											{S.delete}
										</Button>
									</>
								) : null}
							</span>
						</div>
					),
				)}
			</div>
		</div>
	);
});

export default GuildSoundboardTab;
