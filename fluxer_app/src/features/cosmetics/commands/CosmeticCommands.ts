// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): REST client for the cosmetics catalog.

import {http} from '@app/features/platform/transport/RestTransport';
import type {
	CosmeticItemCreateRequest,
	CosmeticItemResponse,
	CosmeticItemUpdateRequest,
} from '@fluxer/schema/src/domains/user/CosmeticSchemas';

export type CosmeticItem = CosmeticItemResponse;

export async function listCatalog(): Promise<Array<CosmeticItem>> {
	const response = await http.get<{items: Array<CosmeticItem>}>('/cosmetics');
	return response.body.items;
}

export async function getMany(ids: ReadonlyArray<string>): Promise<Array<CosmeticItem>> {
	if (ids.length === 0) return [];
	const response = await http.get<{items: Array<CosmeticItem>}>(`/cosmetics/items?ids=${ids.join(',')}`);
	return response.body.items;
}

export async function create(body: CosmeticItemCreateRequest): Promise<CosmeticItem> {
	const response = await http.post<CosmeticItem>('/cosmetics', {body});
	return response.body;
}

export async function update(itemId: string, body: CosmeticItemUpdateRequest): Promise<CosmeticItem> {
	const response = await http.patch<CosmeticItem>(`/cosmetics/${itemId}`, {body});
	return response.body;
}

export async function remove(itemId: string): Promise<void> {
	await http.delete(`/cosmetics/${itemId}`);
}
