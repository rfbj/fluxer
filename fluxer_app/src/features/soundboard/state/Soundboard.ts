// SPDX-License-Identifier: AGPL-3.0-or-later

import {Logger} from '@app/features/platform/utils/AppLogger';
import {makePersistent} from '@app/features/platform/utils/MobXPersistence';
import {initializeStore} from '@app/features/platform/utils/StoreInitialization';
import type {SoundboardSound} from '@app/features/soundboard/commands/SoundboardCommands';
import * as SoundboardCommands from '@app/features/soundboard/commands/SoundboardCommands';
import {makeAutoObservable, runInAction} from 'mobx';

const logger = new Logger('Soundboard');

type LoadStatus = 'idle' | 'pending' | 'success' | 'error';

class Soundboard {
	soundsByGuild: Record<string, Array<SoundboardSound>> = {};
	statusByGuild: Record<string, LoadStatus> = {};
	volume = 100;
	muted = false;
	favorites: Array<string> = [];

	constructor() {
		makeAutoObservable(this, {}, {autoBind: true});
		initializeStore(this, () => this.initPersistence());
	}

	private async initPersistence(): Promise<void> {
		await makePersistent(this, 'Soundboard', ['volume', 'muted', 'favorites']);
	}

	getSounds(guildId: string): Array<SoundboardSound> {
		return this.soundsByGuild[guildId] ?? [];
	}

	getStatus(guildId: string): LoadStatus {
		return this.statusByGuild[guildId] ?? 'idle';
	}

	findSound(guildId: string, soundId: string): SoundboardSound | undefined {
		return this.getSounds(guildId).find((sound) => sound.sound_id === soundId);
	}

	async ensureLoaded(guildId: string, force = false): Promise<void> {
		const status = this.getStatus(guildId);
		if (!force && (status === 'pending' || status === 'success')) return;
		this.statusByGuild = {...this.statusByGuild, [guildId]: 'pending'};
		try {
			const sounds = await SoundboardCommands.list(guildId);
			this.setSounds(guildId, sounds);
		} catch (error) {
			logger.warn('Failed to load soundboard sounds', {guildId, error});
			runInAction(() => {
				this.statusByGuild = {...this.statusByGuild, [guildId]: 'error'};
			});
		}
	}

	setSounds(guildId: string, sounds: Array<SoundboardSound>): void {
		this.soundsByGuild = {...this.soundsByGuild, [guildId]: sounds};
		this.statusByGuild = {...this.statusByGuild, [guildId]: 'success'};
	}

	setVolume(volume: number): void {
		this.volume = Math.max(0, Math.min(100, Math.round(volume)));
	}

	setMuted(muted: boolean): void {
		this.muted = muted;
	}

	isFavorite(soundId: string): boolean {
		return this.favorites.includes(soundId);
	}

	toggleFavorite(soundId: string): void {
		this.favorites = this.isFavorite(soundId)
			? this.favorites.filter((id) => id !== soundId)
			: [...this.favorites, soundId];
	}
}

export default new Soundboard();
