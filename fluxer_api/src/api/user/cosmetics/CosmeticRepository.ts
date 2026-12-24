// SPDX-License-Identifier: AGPL-3.0-or-later

import type {CosmeticItemID} from '@app/api/BrandedTypes';
import {deleteOneOrMany, fetchMany, upsertOne} from '@app/api/database/CassandraQueryExecution';
import {COSMETIC_CATALOG_BUCKET, type CosmeticItemRow} from '@app/api/database/types/CosmeticTypes';
import {CosmeticItems} from '@app/api/Tables';

const LIST_ITEMS_CQL = CosmeticItems.select({
	where: CosmeticItems.where.eq('bucket'),
});

const CACHE_TTL_MS = 30_000;

function compareItems(a: CosmeticItemRow, b: CosmeticItemRow): number {
	if (a.position !== b.position) return a.position - b.position;
	if (a.item_id === b.item_id) return 0;
	return a.item_id < b.item_id ? -1 : 1;
}

/**
 * The whole catalog is one partition. It is read whole and kept for a few seconds, because every
 * profile update and every batch lookup needs it; writes drop the cached copy.
 */
export class CosmeticRepository {
	private cached: {rows: Array<CosmeticItemRow>; at: number} | null = null;

	async listAll(): Promise<Array<CosmeticItemRow>> {
		if (this.cached && Date.now() - this.cached.at < CACHE_TTL_MS) return this.cached.rows;
		const rows = await fetchMany<CosmeticItemRow>(LIST_ITEMS_CQL.bind({bucket: COSMETIC_CATALOG_BUCKET}));
		rows.sort(compareItems);
		this.cached = {rows, at: Date.now()};
		return rows;
	}

	async getMany(ids: ReadonlyArray<bigint>): Promise<Map<bigint, CosmeticItemRow>> {
		const wanted = new Set(ids);
		const found = new Map<bigint, CosmeticItemRow>();
		for (const row of await this.listAll()) {
			if (wanted.has(row.item_id)) found.set(row.item_id, row);
		}
		return found;
	}

	async get(id: CosmeticItemID): Promise<CosmeticItemRow | null> {
		return (await this.getMany([id])).get(id) ?? null;
	}

	async upsert(row: CosmeticItemRow): Promise<void> {
		await upsertOne(CosmeticItems.upsertAll(row));
		this.cached = null;
	}

	async delete(id: CosmeticItemID): Promise<void> {
		await deleteOneOrMany(CosmeticItems.deleteByPk({bucket: COSMETIC_CATALOG_BUCKET, item_id: id}));
		this.cached = null;
	}
}
