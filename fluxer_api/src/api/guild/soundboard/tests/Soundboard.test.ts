// SPDX-License-Identifier: AGPL-3.0-or-later

import {createTestAccount, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {createGuild} from '@app/api/guild/tests/GuildTestUtils';
import {ensureSessionStarted} from '@app/api/message/tests/MessageTestUtils';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {HTTP_STATUS} from '@app/api/test/TestConstants';
import {createBuilder} from '@app/api/test/TestRequestBuilder';
import type {GuildSoundboardSoundResponse} from '@fluxer/schema/src/domains/guild/GuildSoundboardSchemas';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';

const SAMPLE_RATE = 8000;

function wav(seconds: number): string {
	const samples = Buffer.alloc(Math.round(SAMPLE_RATE * seconds), 0x80);
	const header = Buffer.alloc(44);
	header.write('RIFF', 0, 'latin1');
	header.writeUInt32LE(36 + samples.length, 4);
	header.write('WAVEfmt ', 8, 'latin1');
	header.writeUInt32LE(16, 16);
	header.writeUInt16LE(1, 20);
	header.writeUInt16LE(1, 22);
	header.writeUInt32LE(SAMPLE_RATE, 24);
	header.writeUInt32LE(SAMPLE_RATE, 28);
	header.writeUInt16LE(1, 32);
	header.writeUInt16LE(8, 34);
	header.write('data', 36, 'latin1');
	header.writeUInt32LE(samples.length, 40);
	return Buffer.concat([header, samples]).toString('base64');
}

describe('Guild soundboard', () => {
	let harness: ApiTestHarness;
	let owner: TestAccount;
	let outsider: TestAccount;
	let guildId: string;
	beforeAll(async () => {
		harness = await createApiTestHarness();
	});
	beforeEach(async () => {
		await harness.reset();
		owner = await createTestAccount(harness);
		outsider = await createTestAccount(harness);
		await ensureSessionStarted(harness, owner.token);
		await ensureSessionStarted(harness, outsider.token);
		guildId = (await createGuild(harness, owner.token, 'Soundboard')).id;
	});
	afterAll(async () => {
		await harness?.shutdown();
	});

	it('creates, lists, updates and deletes a sound', async () => {
		const created = await createBuilder<GuildSoundboardSoundResponse>(harness, owner.token)
			.post(`/guilds/${guildId}/soundboard-sounds`)
			.body({name: 'Cafezinho', emoji_name: '☕', volume: 0.5, sound: wav(1)})
			.expect(HTTP_STATUS.OK)
			.execute();
		expect(created).toMatchObject({name: 'Cafezinho', emoji_name: '☕', volume: 0.5, duration_ms: 1000});
		expect(created.url).toContain(`/entrance-sounds/${guildId}/${created.hash}.wav`);

		const list = await createBuilder<{items: Array<GuildSoundboardSoundResponse>}>(harness, owner.token)
			.get(`/guilds/${guildId}/soundboard-sounds`)
			.execute();
		expect(list.items.map((s) => s.sound_id)).toEqual([created.sound_id]);

		const updated = await createBuilder<GuildSoundboardSoundResponse>(harness, owner.token)
			.patch(`/guilds/${guildId}/soundboard-sounds/${created.sound_id}`)
			.body({name: 'Cafezão', emoji_name: null})
			.execute();
		expect(updated).toMatchObject({name: 'Cafezão', emoji_name: null, volume: 0.5});

		await createBuilder(harness, owner.token)
			.delete(`/guilds/${guildId}/soundboard-sounds/${created.sound_id}`)
			.expect(HTTP_STATUS.NO_CONTENT)
			.execute();
		const after = await createBuilder<{items: Array<unknown>}>(harness, owner.token)
			.get(`/guilds/${guildId}/soundboard-sounds`)
			.execute();
		expect(after.items).toHaveLength(0);
	});

	it('rejects sounds longer than the limit', async () => {
		await createBuilder(harness, owner.token)
			.post(`/guilds/${guildId}/soundboard-sounds`)
			.body({name: 'Longo demais', sound: wav(6)})
			.expect(HTTP_STATUS.BAD_REQUEST)
			.execute();
	});

	it('hides the soundboard from non-members', async () => {
		await createBuilder(harness, outsider.token)
			.get(`/guilds/${guildId}/soundboard-sounds`)
			.expect(HTTP_STATUS.NOT_FOUND)
			.execute();
		await createBuilder(harness, outsider.token)
			.post(`/guilds/${guildId}/soundboard-sounds`)
			.body({name: 'Intruso', sound: wav(1)})
			.expect(HTTP_STATUS.NOT_FOUND)
			.execute();
	});
});
