// SPDX-License-Identifier: AGPL-3.0-or-later

// Fork RFBJ (PRD-001 F1): catalog of profile cosmetics, free for everyone (D1). Any user can upload
// (D3): the item is private to the uploader until the instance owner approves it for the catalog.

import crypto from 'node:crypto';
import {type CosmeticItemID, createCosmeticItemID} from '@app/api/BrandedTypes';
import {Config} from '@app/api/Config';
import {
	COSMETIC_CATALOG_BUCKET,
	type CosmeticItemRow,
	type ProfileCosmetics,
} from '@app/api/database/types/CosmeticTypes';
import {contentModerationService} from '@app/api/infrastructure/ContentModerationService';
import type {IAssetDeletionQueue} from '@app/api/infrastructure/IAssetDeletionQueue';
import type {IMediaService} from '@app/api/infrastructure/IMediaService';
import {decodeValidatedImage} from '@app/api/infrastructure/ImageUploadValidation';
import type {IStorageService} from '@app/api/infrastructure/IStorageService';
import {Logger} from '@app/api/Logger';
import {hasAdminACL} from '@app/api/middleware/AdminMiddleware';
import type {User} from '@app/api/models/User';
import type {CosmeticRepository} from '@app/api/user/cosmetics/CosmeticRepository';
import {
	COSMETIC_DIMENSIONS,
	COSMETIC_MAX_BYTES,
	COSMETIC_MAX_UPLOADS_PER_USER,
	type CosmeticKind,
	type CosmeticStatus,
} from '@fluxer/constants/src/CosmeticConstants';
import {ValidationErrorCodes} from '@fluxer/constants/src/ValidationErrorCodes';
import {InputValidationError} from '@fluxer/errors/src/domains/core/InputValidationError';
import type {
	CosmeticItemCreateRequest,
	CosmeticItemResponse,
	CosmeticItemUpdateRequest,
	DisplayNameStyles,
} from '@fluxer/schema/src/domains/user/CosmeticSchemas';
import {generateSnowflake} from '@fluxer/snowflake/src/Snowflake';

/** ACL that lets a user approve, reorder and remove any item; the instance admin wildcard also grants it. */
export const COSMETIC_MANAGE_ACL = 'cosmetic:manage';

// Same path layout as avatars (`avatars/{snowflake}/{hash}`), so the media proxy serves the asset and
// its static frame (`?animated=false`) without a new route; item and user snowflakes never collide.
const ASSET_PATH_PREFIX = 'avatars';
const ALLOWED_FORMATS = new Set(['png', 'gif', 'webp']);

const SLOT_KIND = {
	avatar_decoration_id: 'avatar_decoration',
	profile_effect_id: 'profile_effect',
	nameplate_id: 'nameplate',
} as const satisfies Record<string, CosmeticKind>;
type CosmeticSlot = keyof typeof SLOT_KIND;

/** The cosmetic fields of PATCH /users/@me and PATCH /guilds/:id/members/@me, already schema-validated. */
export interface CosmeticPatch {
	avatar_decoration_id?: bigint | null;
	profile_effect_id?: bigint | null;
	nameplate_id?: bigint | null;
	display_name_styles?: DisplayNameStyles | null;
	theme_colors?: Array<number> | null;
}

export function hasCosmeticPatch(data: CosmeticPatch): boolean {
	return (
		data.avatar_decoration_id !== undefined ||
		data.profile_effect_id !== undefined ||
		data.nameplate_id !== undefined ||
		data.display_name_styles !== undefined ||
		data.theme_colors !== undefined
	);
}

function storageHash(hash: string): string {
	return hash.startsWith('a_') ? hash.slice(2) : hash;
}

export class CosmeticService {
	constructor(
		private readonly repository: CosmeticRepository,
		private readonly storageService: IStorageService,
		private readonly mediaService: IMediaService,
		private readonly assetDeletionQueue: IAssetDeletionQueue,
	) {}

	isManager(user: User): boolean {
		return hasAdminACL(user.acls, COSMETIC_MANAGE_ACL);
	}

	urlFor(row: CosmeticItemRow): string {
		return `${Config.endpoints.media}/${ASSET_PATH_PREFIX}/${row.item_id}/${row.asset_hash}.${row.asset_ext}`;
	}

	toResponse(row: CosmeticItemRow): CosmeticItemResponse {
		return {
			id: row.item_id.toString(),
			kind: row.kind as CosmeticKind,
			name: row.name,
			category: row.category,
			url: this.urlFor(row),
			animated: row.animated,
			width: row.width,
			height: row.height,
			status: row.status as CosmeticStatus,
			owner_id: row.owner_user_id?.toString() ?? null,
			position: row.position,
		};
	}

	/** Catalog shown in the profile editor: approved items plus the viewer's own private uploads. */
	async listForViewer(viewer: User): Promise<Array<CosmeticItemRow>> {
		const manager = this.isManager(viewer);
		return (await this.repository.listAll()).filter(
			(row) => row.status === 'approved' || row.owner_user_id === viewer.id || manager,
		);
	}

	/** Items worn by other people render for every viewer, private or not. */
	async getMany(ids: ReadonlyArray<bigint>): Promise<Array<CosmeticItemRow>> {
		return [...(await this.repository.getMany(ids)).values()];
	}

	async create(user: User, request: CosmeticItemCreateRequest): Promise<CosmeticItemRow> {
		const all = await this.repository.listAll();
		const ownCount = all.filter((row) => row.owner_user_id === user.id).length;
		if (ownCount >= COSMETIC_MAX_UPLOADS_PER_USER && !this.isManager(user)) {
			throw InputValidationError.fromCode('image', ValidationErrorCodes.COSMETIC_QUOTA_REACHED, {
				max: COSMETIC_MAX_UPLOADS_PER_USER,
			});
		}
		const kind = request.kind;
		const {imageBuffer, metadata} = await decodeValidatedImage(this.mediaService, {
			base64Image: request.image,
			errorPath: 'image',
			kind: 'avatar',
			maxSize: COSMETIC_MAX_BYTES,
		});
		if (!ALLOWED_FORMATS.has(metadata.format)) {
			throw InputValidationError.fromCode('image', ValidationErrorCodes.INVALID_IMAGE_FORMAT, {
				supportedExtensions: 'png, apng, webp, gif',
			});
		}
		const expected = COSMETIC_DIMENSIONS[kind];
		if (metadata.width !== expected.width || metadata.height !== expected.height) {
			throw InputValidationError.fromCode('image', ValidationErrorCodes.COSMETIC_INVALID_DIMENSIONS, {
				width: expected.width,
				height: expected.height,
			});
		}
		contentModerationService.scanFileBuffer(imageBuffer, {
			userId: user.id,
			guildId: null,
			channelId: null,
			messageId: null,
			surface: 'app_asset',
		});
		const itemId = createCosmeticItemID(generateSnowflake());
		const animated = metadata.animated ?? false;
		const shortHash = crypto.createHash('md5').update(imageBuffer).digest('hex').slice(0, 8);
		const hash = animated ? `a_${shortHash}` : shortHash;
		const key = `${ASSET_PATH_PREFIX}/${itemId}/${shortHash}`;
		try {
			await this.storageService.uploadObject({
				bucket: Config.s3.buckets.cdn,
				key,
				body: imageBuffer,
				contentType: metadata.content_type ?? `image/${metadata.format}`,
			});
		} catch (error) {
			Logger.error({error, key}, 'Failed to upload cosmetic asset');
			throw InputValidationError.fromCode('image', ValidationErrorCodes.FAILED_TO_UPLOAD_IMAGE);
		}
		const row: CosmeticItemRow = {
			bucket: COSMETIC_CATALOG_BUCKET,
			item_id: itemId,
			kind,
			name: request.name.trim(),
			category: request.category?.trim() || null,
			asset_hash: hash,
			asset_ext: metadata.format,
			width: expected.width,
			height: expected.height,
			size_bytes: imageBuffer.byteLength,
			animated,
			owner_user_id: user.id,
			status: 'private',
			position: all.length,
			created_at: new Date(),
			version: 1,
		};
		await this.repository.upsert(row);
		return row;
	}

	async update(user: User, itemId: CosmeticItemID, request: CosmeticItemUpdateRequest): Promise<CosmeticItemRow> {
		const row = await this.requireEditable(user, itemId);
		const manager = this.isManager(user);
		if ((request.status !== undefined || request.position !== undefined) && !manager) {
			throw InputValidationError.fromCode('status', ValidationErrorCodes.COSMETIC_NOT_FOUND);
		}
		const next: CosmeticItemRow = {
			...row,
			name: request.name?.trim() ?? row.name,
			category: request.category === undefined ? row.category : request.category?.trim() || null,
			status: request.status ?? row.status,
			position: request.position ?? row.position,
			version: row.version + 1,
		};
		await this.repository.upsert(next);
		return next;
	}

	/** Removes the item from the catalog. People wearing it keep the id, which then renders nothing. */
	async delete(user: User, itemId: CosmeticItemID): Promise<void> {
		const row = await this.requireEditable(user, itemId);
		await this.repository.delete(itemId);
		await this.assetDeletionQueue.queueDeletion({
			s3Key: `${ASSET_PATH_PREFIX}/${row.item_id}/${storageHash(row.asset_hash)}`,
			cdnUrl: this.urlFor(row),
			reason: 'cosmetic_removed',
		});
	}

	/**
	 * Checks the cosmetic fields of a profile update and returns the cosmetics to store. Each id must
	 * name an existing item of the slot's kind that the user may wear: approved, or uploaded by them.
	 */
	async applyPatch(user: User, current: ProfileCosmetics, data: CosmeticPatch): Promise<ProfileCosmetics> {
		const ids = (Object.keys(SLOT_KIND) as Array<CosmeticSlot>)
			.map((slot) => data[slot])
			.filter((id): id is bigint => id != null);
		const items = ids.length > 0 ? await this.repository.getMany(ids) : new Map<bigint, CosmeticItemRow>();
		const resolve = (slot: CosmeticSlot, value: bigint | null | undefined, fallback: bigint | null) => {
			if (value === undefined) return fallback;
			if (value === null) return null;
			const item = items.get(value);
			const usable = item && (item.status === 'approved' || item.owner_user_id === user.id || this.isManager(user));
			if (!usable) throw InputValidationError.fromCode(slot, ValidationErrorCodes.COSMETIC_NOT_FOUND);
			if (item.kind !== SLOT_KIND[slot]) {
				throw InputValidationError.fromCode(slot, ValidationErrorCodes.COSMETIC_KIND_MISMATCH);
			}
			return item.item_id;
		};
		const styles = data.display_name_styles;
		return {
			avatarDecorationId: resolve('avatar_decoration_id', data.avatar_decoration_id, current.avatarDecorationId),
			profileEffectId: resolve('profile_effect_id', data.profile_effect_id, current.profileEffectId),
			nameplateId: resolve('nameplate_id', data.nameplate_id, current.nameplateId),
			displayNameFont: styles === undefined ? current.displayNameFont : (styles?.font_id ?? null),
			displayNameEffect: styles === undefined ? current.displayNameEffect : (styles?.effect_id ?? null),
			displayNameColors: styles === undefined ? current.displayNameColors : [...(styles?.colors ?? [])],
			themeColors: data.theme_colors === undefined ? current.themeColors : [...(data.theme_colors ?? [])],
		};
	}

	private async requireEditable(user: User, itemId: CosmeticItemID): Promise<CosmeticItemRow> {
		const row = await this.repository.get(itemId);
		if (!row || (row.owner_user_id !== user.id && !this.isManager(user))) {
			throw InputValidationError.fromCode('item_id', ValidationErrorCodes.COSMETIC_NOT_FOUND);
		}
		return row;
	}
}
