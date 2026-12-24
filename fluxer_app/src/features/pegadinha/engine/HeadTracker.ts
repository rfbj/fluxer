// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: estima a posição da cabeça pela máscara do segmentador de pessoa que o app já usa
// no desfoque de fundo. Roda só no aparelho; nenhum quadro é guardado ou enviado.

import {SEG_INPUT_EDGE, WebSelfieSegmenter} from '@app/features/voice/utils/camera-effects/WebSelfieSegmenter';

/** Em coordenadas do vídeo (pixels, sem espelhar). */
export interface HeadBox {
	readonly cx: number;
	readonly top: number;
	readonly width: number;
	readonly found: boolean;
}

const EDGE = SEG_INPUT_EDGE;
const ROW_MIN_COVERAGE = 6;
const ALPHA_ON = 128;
const SMOOTHING = 0.55;

export function fallbackHead(videoWidth: number, videoHeight: number): HeadBox {
	return {cx: videoWidth / 2, top: videoHeight * 0.18, width: videoWidth * 0.26, found: false};
}

/** Procura o topo da silhueta e mede a largura logo abaixo dele (região da cabeça). */
export function headFromMask(mask: Uint8ClampedArray): {cx: number; top: number; width: number} | null {
	let top = -1;
	for (let y = 0; y < EDGE * 0.8 && top < 0; y += 1) {
		let count = 0;
		for (let x = 0; x < EDGE; x += 1) {
			if (mask[(y * EDGE + x) * 4 + 3] >= ALPHA_ON) count += 1;
		}
		if (count >= ROW_MIN_COVERAGE) top = y;
	}
	if (top < 0) return null;
	const spans: Array<{min: number; max: number}> = [];
	const from = top + Math.round(EDGE * 0.04);
	const to = Math.min(EDGE - 1, top + Math.round(EDGE * 0.14));
	for (let y = from; y <= to; y += 1) {
		let min = -1;
		let max = -1;
		for (let x = 0; x < EDGE; x += 1) {
			if (mask[(y * EDGE + x) * 4 + 3] >= ALPHA_ON) {
				if (min < 0) min = x;
				max = x;
			}
		}
		if (min >= 0) spans.push({min, max});
	}
	if (spans.length === 0) return null;
	spans.sort((a, b) => a.max - a.min - (b.max - b.min));
	const median = spans[Math.floor(spans.length / 2)];
	const width = median.max - median.min;
	if (width < EDGE * 0.06) return null;
	return {cx: (median.min + median.max) / 2, top, width};
}

export class HeadTracker {
	private segmenter: WebSelfieSegmenter | null = null;
	private readonly scratch: HTMLCanvasElement;
	private readonly scratchCtx: CanvasRenderingContext2D | null;
	private readonly mask = new Uint8ClampedArray(EDGE * EDGE * 4);
	private busy = false;
	private last: HeadBox | null = null;
	private failed = false;
	private disposed = false;

	constructor() {
		this.scratch = document.createElement('canvas');
		this.scratch.width = EDGE;
		this.scratch.height = EDGE;
		this.scratchCtx = this.scratch.getContext('2d', {willReadFrequently: true});
	}

	async init(): Promise<boolean> {
		try {
			this.segmenter = await WebSelfieSegmenter.create();
			return true;
		} catch {
			this.failed = true;
			return false;
		}
	}

	get available(): boolean {
		return this.segmenter != null && !this.failed;
	}

	/** Atualiza a estimativa sem bloquear o desenho; devolve a última conhecida (ou o centro do quadro). */
	track(video: HTMLVideoElement): HeadBox {
		const w = video.videoWidth;
		const h = video.videoHeight;
		if (w === 0 || h === 0) return fallbackHead(640, 480);
		if (this.segmenter != null && !this.busy && !this.disposed && this.scratchCtx != null) {
			this.busy = true;
			this.scratchCtx.drawImage(video, 0, 0, EDGE, EDGE);
			const frame = this.scratchCtx.getImageData(0, 0, EDGE, EDGE).data;
			this.segmenter
				.segmentIntoMask(frame, this.mask)
				.then(() => {
					const raw = headFromMask(this.mask);
					if (raw == null) return;
					const next: HeadBox = {
						cx: (raw.cx / EDGE) * w,
						top: (raw.top / EDGE) * h,
						width: (raw.width / EDGE) * w,
						found: true,
					};
					const prev = this.last;
					this.last =
						prev?.found === true
							? {
									cx: prev.cx * SMOOTHING + next.cx * (1 - SMOOTHING),
									top: prev.top * SMOOTHING + next.top * (1 - SMOOTHING),
									width: prev.width * SMOOTHING + next.width * (1 - SMOOTHING),
									found: true,
								}
							: next;
				})
				.catch(() => {
					this.failed = true;
				})
				.finally(() => {
					this.busy = false;
				});
		}
		return this.last ?? fallbackHead(w, h);
	}

	async dispose(): Promise<void> {
		this.disposed = true;
		const segmenter = this.segmenter;
		this.segmenter = null;
		if (segmenter != null) {
			await segmenter.dispose().catch(() => undefined);
		}
	}
}
