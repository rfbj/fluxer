// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F1): contract and negative tests of profile cosmetics.

import {createTestAccount, setUserACLs, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {ensureSessionStarted} from '@app/api/message/tests/MessageTestUtils';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {HTTP_STATUS} from '@app/api/test/TestConstants';
import {createBuilder} from '@app/api/test/TestRequestBuilder';
import {COSMETIC_MANAGE_ACL} from '@app/api/user/cosmetics/CosmeticService';
import type {CosmeticItemResponse} from '@fluxer/schema/src/domains/user/CosmeticSchemas';
import sharp from 'sharp';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';

async function png(width: number, height: number, seed = 0): Promise<string> {
	const buffer = await sharp({
		create: {width, height, channels: 4, background: {r: seed % 256, g: 80, b: 160, alpha: 1}},
	})
		.png()
		.toBuffer();
	return `data:image/png;base64,${buffer.toString('base64')}`;
}

interface PartialUser {
	id: string;
	avatar_decoration_id?: string;
	nameplate_id?: string;
	display_name_styles?: {font_id: number; effect_id: number; colors: Array<number>};
}

describe('Profile cosmetics', () => {
	let harness: ApiTestHarness;
	let alice: TestAccount;
	let bob: TestAccount;

	async function upload(account: TestAccount, kind: string, width: number, height: number, seed = 0) {
		return createBuilder<CosmeticItemResponse>(harness, account.token)
			.post('/cosmetics')
			.body({kind, name: `Item ${seed}`, image: await png(width, height, seed)})
			.expect(HTTP_STATUS.OK)
			.execute();
	}

	function patchMe(account: TestAccount, body: Record<string, unknown>, status: number = HTTP_STATUS.OK) {
		return createBuilder<Record<string, unknown>>(harness, account.token)
			.patch('/users/@me')
			.body(body)
			.expect(status)
			.execute();
	}

	beforeAll(async () => {
		harness = await createApiTestHarness();
	});
	beforeEach(async () => {
		await harness.reset();
		alice = await createTestAccount(harness);
		bob = await createTestAccount(harness);
		await ensureSessionStarted(harness, alice.token);
		await ensureSessionStarted(harness, bob.token);
	});
	afterAll(async () => {
		await harness?.shutdown();
	});

	it('uploads a private item that only the uploader sees and wears', async () => {
		const item = await upload(alice, 'avatar_decoration', 288, 288, 1);
		expect(item).toMatchObject({kind: 'avatar_decoration', status: 'private', width: 288, height: 288});
		expect(item.owner_id).toBe(alice.userId);

		const aliceList = await createBuilder<{items: Array<CosmeticItemResponse>}>(harness, alice.token)
			.get('/cosmetics')
			.execute();
		expect(aliceList.items.map((i) => i.id)).toContain(item.id);
		const bobList = await createBuilder<{items: Array<CosmeticItemResponse>}>(harness, bob.token)
			.get('/cosmetics')
			.execute();
		expect(bobList.items.map((i) => i.id)).not.toContain(item.id);

		await patchMe(alice, {avatar_decoration_id: item.id});
		await patchMe(bob, {avatar_decoration_id: item.id}, HTTP_STATUS.BAD_REQUEST);

		const seen = await createBuilder<PartialUser>(harness, bob.token).get(`/users/${alice.userId}`).execute();
		expect(seen.avatar_decoration_id).toBe(item.id);
		const batch = await createBuilder<{items: Array<CosmeticItemResponse>}>(harness, bob.token)
			.get(`/cosmetics/items?ids=${item.id}`)
			.execute();
		expect(batch.items.map((i) => i.id)).toEqual([item.id]);
	});

	it('carries display name styles in the partial user and clears them with null', async () => {
		const styles = {font_id: 8, effect_id: 8, colors: [0x7cb8ff, 0x8ee1d0, 0x9d93f5, 0x66cff0]};
		await patchMe(alice, {display_name_styles: styles});
		const seen = await createBuilder<PartialUser>(harness, bob.token).get(`/users/${alice.userId}`).execute();
		expect(seen.display_name_styles).toEqual(styles);

		await patchMe(alice, {display_name_styles: null});
		const cleared = await createBuilder<PartialUser>(harness, bob.token).get(`/users/${alice.userId}`).execute();
		expect(cleared.display_name_styles).toBeUndefined();
	});

	it('rejects invalid cosmetic fields', async () => {
		const nameplate = await upload(alice, 'nameplate', 448, 84, 2);
		await patchMe(alice, {avatar_decoration_id: nameplate.id}, HTTP_STATUS.BAD_REQUEST);
		await patchMe(alice, {avatar_decoration_id: '123456789012345678'}, HTTP_STATUS.BAD_REQUEST);
		await patchMe(
			alice,
			{display_name_styles: {font_id: 1, effect_id: 1, colors: [0x1000000]}},
			HTTP_STATUS.BAD_REQUEST,
		);
		await patchMe(alice, {display_name_styles: {font_id: 16, effect_id: 1, colors: []}}, HTTP_STATUS.BAD_REQUEST);
		await patchMe(
			alice,
			{display_name_styles: {font_id: 1, effect_id: 1, colors: [1, 2, 3, 4, 5]}},
			HTTP_STATUS.BAD_REQUEST,
		);
		await patchMe(
			alice,
			{display_name_styles: {font_id: 1, effect_id: 1, colors: [], extra: true}},
			HTTP_STATUS.BAD_REQUEST,
		);
		await patchMe(alice, {theme_colors: [1]}, HTTP_STATUS.BAD_REQUEST);
	});

	it('rejects uploads with the wrong size or kind', async () => {
		await createBuilder(harness, alice.token)
			.post('/cosmetics')
			.body({kind: 'avatar_decoration', name: 'Torta', image: await png(256, 256)})
			.expect(HTTP_STATUS.BAD_REQUEST)
			.execute();
		await createBuilder(harness, alice.token)
			.post('/cosmetics')
			.body({kind: 'halo', name: 'Torta', image: await png(288, 288)})
			.expect(HTTP_STATUS.BAD_REQUEST)
			.execute();
		await createBuilder(harness, alice.token)
			.post('/cosmetics')
			.body({kind: 'nameplate', name: 'Torta', image: await png(448, 84), surprise: 1})
			.expect(HTTP_STATUS.BAD_REQUEST)
			.execute();
	});

	it('lets only the instance owner approve, after which everyone may wear the item', async () => {
		const item = await upload(alice, 'nameplate', 448, 84, 3);
		await createBuilder(harness, alice.token)
			.patch(`/cosmetics/${item.id}`)
			.body({status: 'approved'})
			.expect(HTTP_STATUS.BAD_REQUEST)
			.execute();
		await createBuilder(harness, bob.token)
			.patch(`/cosmetics/${item.id}`)
			.body({name: 'Roubado'})
			.expect(HTTP_STATUS.BAD_REQUEST)
			.execute();

		const manager = await setUserACLs(harness, await createTestAccount(harness), [COSMETIC_MANAGE_ACL]);
		const approved = await createBuilder<CosmeticItemResponse>(harness, manager.token)
			.patch(`/cosmetics/${item.id}`)
			.body({status: 'approved'})
			.execute();
		expect(approved.status).toBe('approved');
		await patchMe(bob, {nameplate_id: item.id});
		const seen = await createBuilder<PartialUser>(harness, alice.token).get(`/users/${bob.userId}`).execute();
		expect(seen.nameplate_id).toBe(item.id);
	});

	it('deletes an item for its uploader', async () => {
		const item = await upload(alice, 'avatar_decoration', 288, 288, 4);
		await createBuilder(harness, bob.token).delete(`/cosmetics/${item.id}`).expect(HTTP_STATUS.BAD_REQUEST).execute();
		await createBuilder(harness, alice.token).delete(`/cosmetics/${item.id}`).expect(HTTP_STATUS.NO_CONTENT).execute();
		const list = await createBuilder<{items: Array<CosmeticItemResponse>}>(harness, alice.token)
			.get('/cosmetics')
			.execute();
		expect(list.items.map((i) => i.id)).not.toContain(item.id);
	});
});
