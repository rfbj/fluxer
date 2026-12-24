// SPDX-License-Identifier: AGPL-3.0-or-later

import type {GuildID, SoundboardSoundID} from '@app/api/BrandedTypes';
import {deleteOneOrMany, fetchMany, fetchOne, upsertOne} from '@app/api/database/CassandraQueryExecution';
import type {GuildSoundboardSoundRow} from '@app/api/database/types/GuildTypes';
import {GuildSoundboardSounds} from '@app/api/Tables';

const LIST_SOUNDS_CQL = GuildSoundboardSounds.select({
	where: GuildSoundboardSounds.where.eq('guild_id'),
});
const FETCH_SOUND_CQL = GuildSoundboardSounds.select({
	where: [GuildSoundboardSounds.where.eq('guild_id'), GuildSoundboardSounds.where.eq('sound_id')],
	limit: 1,
});

function compareSoundIds(a: GuildSoundboardSoundRow, b: GuildSoundboardSoundRow): number {
	if (a.sound_id === b.sound_id) return 0;
	return a.sound_id < b.sound_id ? -1 : 1;
}

export class SoundboardRepository {
	async listSounds(guildId: GuildID): Promise<Array<GuildSoundboardSoundRow>> {
		const rows = await fetchMany<GuildSoundboardSoundRow>(LIST_SOUNDS_CQL.bind({guild_id: guildId}));
		return rows.sort(compareSoundIds);
	}

	async getSound(guildId: GuildID, soundId: SoundboardSoundID): Promise<GuildSoundboardSoundRow | null> {
		return fetchOne<GuildSoundboardSoundRow>(FETCH_SOUND_CQL.bind({guild_id: guildId, sound_id: soundId}));
	}

	async upsertSound(row: GuildSoundboardSoundRow): Promise<void> {
		await upsertOne(GuildSoundboardSounds.upsertAll(row));
	}

	async deleteSound(guildId: GuildID, soundId: SoundboardSoundID): Promise<void> {
		await deleteOneOrMany(GuildSoundboardSounds.deleteByPk({guild_id: guildId, sound_id: soundId}));
	}
}
