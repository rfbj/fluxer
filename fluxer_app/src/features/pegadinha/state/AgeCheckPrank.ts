// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: decide se a falsa "verificação de idade 18+" aparece para o usuário atual.

import Guilds from '@app/features/guild/state/Guilds';
import GuildMembers from '@app/features/member/state/GuildMembers';
import {anyAdrianoName} from '@app/features/pegadinha/state/AdrianoName';
import {makePersistent} from '@app/features/platform/utils/MobXPersistence';
import {initializeStore} from '@app/features/platform/utils/StoreInitialization';
import Users from '@app/features/user/state/Users';
import {makeAutoObservable, runInAction} from 'mobx';

/** Contas que já viram a pegadinha até o fim (persistido no armazenamento do próprio app). */
class AgeCheckPrankStore {
	doneUserIds: Array<string> = [];
	hydrated = false;

	constructor() {
		makeAutoObservable(this, {}, {autoBind: true});
		initializeStore(this, () => this.initPersistence());
	}

	private async initPersistence(): Promise<void> {
		try {
			await makePersistent(this, 'RfbjAgeCheckPrank', ['doneUserIds']);
		} finally {
			runInAction(() => {
				this.hydrated = true;
			});
		}
	}

	isDone(userId: string): boolean {
		return this.doneUserIds.includes(userId);
	}

	markDone(userId: string): void {
		if (!this.isDone(userId)) this.doneUserIds = [...this.doneUserIds, userId];
	}
}

const ageCheckPrankStore = new AgeCheckPrankStore();

export function isAgeCheckDone(userId: string): boolean {
	return ageCheckPrankStore.isDone(userId);
}

export function markAgeCheckDone(userId: string): void {
	ageCheckPrankStore.markDone(userId);
}

/** Nomes do usuário atual: usuário, nome de exibição e apelidos em cada servidor. Lido dentro de observer. */
export function currentUserNames(): {userId: string | null; names: Array<string | null>} {
	const user = Users.currentUser;
	if (user == null) {
		return {userId: null, names: []};
	}
	const names: Array<string | null> = [user.username, user.globalName];
	for (const guild of Guilds.getGuilds()) {
		names.push(GuildMembers.getMember(guild.id, user.id)?.nick ?? null);
	}
	return {userId: user.id, names};
}

export function shouldShowAgeCheck(): {show: boolean; userId: string | null} {
	const {userId, names} = currentUserNames();
	if (userId == null || !ageCheckPrankStore.hydrated) {
		return {show: false, userId};
	}
	return {show: anyAdrianoName(names) && !isAgeCheckDone(userId), userId};
}
