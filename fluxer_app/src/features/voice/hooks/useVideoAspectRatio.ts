// SPDX-License-Identifier: AGPL-3.0-or-later

import type React from 'react';
import {useEffect, useState} from 'react';

const MIN_ASPECT_RATIO = 0.5;
const MAX_ASPECT_RATIO = 4;
const CHANGE_EPSILON = 0.01;

function clampAspectRatio(value: number): number {
	return Math.min(Math.max(value, MIN_ASPECT_RATIO), MAX_ASPECT_RATIO);
}

/**
 * Proporção real do primeiro <video> dentro do contêiner (videoWidth/videoHeight).
 * Acompanha a troca do elemento de vídeo e o evento `resize` (mudança de resolução
 * da stream). Sem vídeo ou sem dimensões, devolve `fallback`.
 */
export function useVideoAspectRatio(containerRef: React.RefObject<HTMLElement | null>, fallback: number): number {
	const [aspectRatio, setAspectRatio] = useState(fallback);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return undefined;
		let video: HTMLVideoElement | null = null;

		const measure = () => {
			const next =
				video && video.videoWidth > 0 && video.videoHeight > 0
					? clampAspectRatio(video.videoWidth / video.videoHeight)
					: fallback;
			setAspectRatio((current) => (Math.abs(current - next) > CHANGE_EPSILON ? next : current));
		};

		const attach = () => {
			const found = container.querySelector('video');
			if (found === video) return;
			video?.removeEventListener('resize', measure);
			video?.removeEventListener('loadedmetadata', measure);
			video = found;
			video?.addEventListener('resize', measure);
			video?.addEventListener('loadedmetadata', measure);
			measure();
		};

		const observer = new MutationObserver(attach);
		observer.observe(container, {childList: true, subtree: true});
		attach();

		return () => {
			observer.disconnect();
			video?.removeEventListener('resize', measure);
			video?.removeEventListener('loadedmetadata', measure);
		};
	});

	return aspectRatio;
}
