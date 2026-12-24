// SPDX-License-Identifier: AGPL-3.0-or-later

import Channels from '@app/features/channel/state/Channels';
import type {SoundboardSound} from '@app/features/soundboard/commands/SoundboardCommands';
import * as SoundboardCommands from '@app/features/soundboard/commands/SoundboardCommands';
import styles from '@app/features/soundboard/components/SoundboardPopout.module.css';
import {S} from '@app/features/soundboard/SoundboardStrings';
import Soundboard from '@app/features/soundboard/state/Soundboard';
import {remFromPx} from '@app/features/theme/layout/RemFromPx';
import {Input} from '@app/features/ui/components/form/FormInput';
import {Switch} from '@app/features/ui/components/form/FormSwitch';
import {Slider} from '@app/features/ui/components/Slider';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {MagnifyingGlassIcon, StarIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

const PLAY_COOLDOWN_MS = 2000;

function normalize(value: string): string {
	return value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();
}

export const SoundboardPopout = observer(function SoundboardPopout() {
	const channelId = VoiceRuntime.channelId;
	const guildId = channelId ? (Channels.getChannel(channelId)?.guildId ?? null) : null;
	const [query, setQuery] = useState('');
	const [coolingDown, setCoolingDown] = useState(false);
	const [playingId, setPlayingId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		if (guildId) void Soundboard.ensureLoaded(guildId);
	}, [guildId]);
	useEffect(
		() => () => {
			if (timerRef.current) clearTimeout(timerRef.current);
		},
		[],
	);

	const sounds = guildId ? Soundboard.getSounds(guildId) : [];
	const status = guildId ? Soundboard.getStatus(guildId) : 'idle';
	const filtered = useMemo(() => {
		const needle = normalize(query.trim());
		return needle ? sounds.filter((sound) => normalize(sound.name).includes(needle)) : sounds;
	}, [sounds, query]);
	const favorites = filtered.filter((sound) => Soundboard.isFavorite(sound.sound_id));

	const play = useCallback(
		(sound: SoundboardSound) => {
			if (!channelId || coolingDown) return;
			setError(null);
			setCoolingDown(true);
			setPlayingId(sound.sound_id);
			timerRef.current = setTimeout(() => {
				setCoolingDown(false);
				setPlayingId(null);
			}, PLAY_COOLDOWN_MS);
			SoundboardCommands.play(channelId, sound.sound_id, sound.guild_id).catch((err: {status?: number}) => {
				setError(err?.status === 429 ? S.cooldown : S.playFailed);
			});
		},
		[channelId, coolingDown],
	);

	const renderGrid = (list: Array<SoundboardSound>, flx: string) => (
		<div className={styles.grid} data-flx={`soundboard.popout.grid.${flx}`}>
			{list.map((sound) => {
				const favorite = Soundboard.isFavorite(sound.sound_id);
				return (
					<div key={sound.sound_id} className={styles.cell} data-flx="soundboard.popout.sound-cell">
						<button
							type="button"
							className={clsx(styles.sound, playingId === sound.sound_id && styles.soundPlaying)}
							onClick={() => play(sound)}
							disabled={coolingDown}
							aria-label={sound.name}
							data-flx="soundboard.popout.sound.play"
						>
							{sound.emoji_name ? (
								<span className={styles.emoji} aria-hidden data-flx="soundboard.popout.sound.emoji">
									{sound.emoji_name}
								</span>
							) : null}
							<span className={styles.name} data-flx="soundboard.popout.sound.name">
								{sound.name}
							</span>
						</button>
						<button
							type="button"
							className={clsx(styles.star, favorite && styles.starActive)}
							onClick={() => Soundboard.toggleFavorite(sound.sound_id)}
							aria-label={favorite ? S.unfavorite : S.favorite}
							aria-pressed={favorite}
							data-flx="soundboard.popout.sound.favorite"
						>
							<StarIcon
								size={remFromPx(16)}
								weight={favorite ? 'fill' : 'regular'}
								data-flx="soundboard.popout.star-icon"
							/>
						</button>
					</div>
				);
			})}
		</div>
	);

	return (
		<div className={styles.popout} role="dialog" aria-label={S.title} data-flx="soundboard.popout">
			<div className={styles.header} data-flx="soundboard.popout.header">
				<h2 className={styles.title} data-flx="soundboard.popout.title">
					{S.title}
				</h2>
			</div>
			<div className={styles.settings} data-flx="soundboard.popout.settings">
				<div className={styles.volume} data-flx="soundboard.popout.volume">
					<Slider
						defaultValue={Soundboard.volume}
						factoryDefaultValue={100}
						value={Soundboard.volume}
						minValue={0}
						maxValue={100}
						mini
						ariaLabel={S.volume}
						onValueChange={Soundboard.setVolume}
						asValueChanges={Soundboard.setVolume}
						onValueRender={(value) => `${Math.round(value)}%`}
						data-flx="soundboard.soundboard-popout.slider"
					/>
				</div>
				<Switch
					value={Soundboard.muted}
					onChange={Soundboard.setMuted}
					ariaLabel={S.mute}
					label={S.mute}
					compact
					data-flx="soundboard.soundboard-popout.switch.set-muted"
				/>
			</div>
			<Input
				type="text"
				placeholder={S.search}
				value={query}
				onChange={(event) => setQuery(event.target.value)}
				leftIcon={<MagnifyingGlassIcon size={remFromPx(16)} weight="bold" data-flx="soundboard.popout.search-icon" />}
				data-flx="soundboard.popout.search-input"
			/>
			{error ? (
				<p className={styles.error} role="status" data-flx="soundboard.popout.error">
					{error}
				</p>
			) : null}
			<div className={styles.scroll} data-flx="soundboard.popout.scroll">
				{!guildId ? (
					<p className={styles.message} data-flx="soundboard.soundboard-popout.message">
						{S.notInVoice}
					</p>
				) : null}
				{guildId && status === 'pending' && sounds.length === 0 ? (
					<p className={styles.message} data-flx="soundboard.soundboard-popout.message--2">
						{S.loading}
					</p>
				) : null}
				{guildId && status === 'error' ? (
					<p className={styles.message} data-flx="soundboard.soundboard-popout.message--3">
						{S.loadError}
					</p>
				) : null}
				{guildId && status === 'success' && sounds.length === 0 ? (
					<p className={styles.message} data-flx="soundboard.soundboard-popout.message--4">
						{S.empty}
					</p>
				) : null}
				{guildId && sounds.length > 0 && filtered.length === 0 ? (
					<p className={styles.message} data-flx="soundboard.soundboard-popout.message--5">
						{S.noResults}
					</p>
				) : null}
				{favorites.length > 0 ? (
					<section data-flx="soundboard.popout.favorites">
						<h3 className={styles.sectionTitle} data-flx="soundboard.soundboard-popout.section-title">
							{S.favorites}
						</h3>
						{renderGrid(favorites, 'favorites')}
					</section>
				) : null}
				{filtered.length > 0 ? (
					<section data-flx="soundboard.popout.server">
						<h3 className={styles.sectionTitle} data-flx="soundboard.soundboard-popout.section-title--2">
							{S.serverSounds}
						</h3>
						{renderGrid(filtered, 'server')}
					</section>
				) : null}
			</div>
		</div>
	);
});
