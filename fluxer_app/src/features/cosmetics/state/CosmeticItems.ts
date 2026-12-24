// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): cache of cosmetic items, resolved in batches of up to 100 ids.

import type {CosmeticItem} from '@app/features/cosmetics/commands/CosmeticCommands';
import * as CosmeticCommands from '@app/features/cosmetics/commands/CosmeticCommands';
import {Logger} from '@app/features/platform/utils/AppLogger';
import {makeAutoObservable, runInAction} from 'mobx';

const logger = new Logger('CosmeticItems');
const BATCH_LIMIT = 100;
const SNOWFLAKE = /^\d{1,20}$/;

type LoadStatus = 'idle' | 'pending' | 'success' | 'error';

class CosmeticItems {
	items: Record<string, CosmeticItem> = {};
	catalogIds: Array<string> = [];
	catalogStatus: LoadStatus = 'idle';
	private readonly requested = new Set<string>();
	private readonly queue = new Set<string>();
	private flushScheduled = false;

	constructor() {
		makeAutoObservable<this, 'requested' | 'queue' | 'flushScheduled'>(
			this,
			{requested: false, queue: false, flushScheduled: false},
			{autoBind: true},
		);
	}

	/** Returns the cached item and, when unknown, queues it for the next batch. */
	get(itemId: string | null | undefined): CosmeticItem | null {
		if (!itemId) return null;
		const item = this.items[itemId];
		if (item) return item;
		this.request(itemId);
		return null;
	}

	get catalog(): Array<CosmeticItem> {
		return this.catalogIds.map((id) => this.items[id]).filter((item): item is CosmeticItem => item != null);
	}

	request(itemId: string): void {
		if (!SNOWFLAKE.test(itemId) || this.requested.has(itemId)) return;
		this.requested.add(itemId);
		this.queue.add(itemId);
		if (this.flushScheduled) return;
		this.flushScheduled = true;
		queueMicrotask(() => void this.flush());
	}

	private async flush(): Promise<void> {
		this.flushScheduled = false;
		const ids = [...this.queue];
		this.queue.clear();
		for (let start = 0; start < ids.length; start += BATCH_LIMIT) {
			const chunk = ids.slice(start, start + BATCH_LIMIT);
			try {
				this.upsert(await CosmeticCommands.getMany(chunk));
			} catch (error) {
				logger.warn('Failed to resolve cosmetic items', {count: chunk.length, error});
				for (const id of chunk) this.requested.delete(id);
			}
		}
	}

	async loadCatalog(force = false): Promise<void> {
		if (!force && (this.catalogStatus === 'pending' || this.catalogStatus === 'success')) return;
		this.catalogStatus = 'pending';
		try {
			const items = await CosmeticCommands.listCatalog();
			runInAction(() => {
				this.upsert(items);
				this.catalogIds = items.map((item) => item.id);
				this.catalogStatus = 'success';
			});
		} catch (error) {
			logger.warn('Failed to load cosmetics catalog', {error});
			runInAction(() => {
				this.catalogStatus = 'error';
			});
		}
	}

	upsert(items: ReadonlyArray<CosmeticItem>): void {
		if (items.length === 0) return;
		const next = {...this.items};
		for (const item of items) {
			next[item.id] = item;
			this.requested.add(item.id);
		}
		this.items = next;
	}

	addToCatalog(item: CosmeticItem): void {
		this.upsert([item]);
		if (!this.catalogIds.includes(item.id)) this.catalogIds = [...this.catalogIds, item.id];
	}

	removeFromCatalog(itemId: string): void {
		this.catalogIds = this.catalogIds.filter((id) => id !== itemId);
		const next = {...this.items};
		delete next[itemId];
		this.items = next;
	}
}

export default new CosmeticItems();
