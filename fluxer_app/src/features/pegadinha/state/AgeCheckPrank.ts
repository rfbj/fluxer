// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: decide se a falsa "verificação de idade 18+" aparece para o usuário atual.

import Guilds from '@app/features/guild/state/Guilds';
import GuildMembers from '@app/features/member/state/GuildMembers';
import {anyAdrianoName} from '@app/features/pegadinha/state/AdrianoName';
import Users from '@app/features/user/state/Users';

const DONE_KEY_PREFIX = 'rfbj.verificacao18.concluida.';

function doneKey(userId: string): string {
	return `${DONE_KEY_PREFIX}${userId}`;
}

export function isAgeCheckDone(userId: string): boolean {
	try {
		return globalThis.localStorage?.getItem(doneKey(userId)) === '1';
	} catch {
		return false;
	}
}

export function markAgeCheckDone(userId: string): void {
	try {
		globalThis.localStorage?.setItem(doneKey(userId), '1');
	} catch {
		// armazenamento indisponível: a pegadinha pode reaparecer, sem outro efeito
	}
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
	if (userId == null) {
		return {show: false, userId: null};
	}
	return {show: anyAdrianoName(names) && !isAgeCheckDone(userId), userId};
}
