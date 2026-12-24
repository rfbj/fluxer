// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): hover state of the parent element, for overlays that take no pointer events.

import {type RefObject, useEffect, useState} from 'react';

export function useHostHover(ref: RefObject<HTMLElement | null>, enabled: boolean): boolean {
	const [hovering, setHovering] = useState(false);
	useEffect(() => {
		const host = enabled ? ref.current?.parentElement : null;
		if (!host) return;
		const enter = () => setHovering(true);
		const leave = () => setHovering(false);
		host.addEventListener('pointerenter', enter);
		host.addEventListener('pointerleave', leave);
		return () => {
			host.removeEventListener('pointerenter', enter);
			host.removeEventListener('pointerleave', leave);
		};
	}, [ref, enabled]);
	return hovering;
}
