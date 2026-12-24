// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: cabelos desenhados por cima da cabeça detectada (punk, mendigo, maconheiro).
// Cores literais ficam aqui de propósito: são pintura de filtro sobre o vídeo, não tema da interface.

import type {HeadBox} from '@app/features/pegadinha/engine/HeadTracker';

export const HAIR_STYLES = ['punk', 'mendigo', 'maconheiro'] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

function drawPunk(ctx: CanvasRenderingContext2D, head: HeadBox, t: number): void {
	const u = head.width;
	const baseY = head.top + u * 0.14;
	const spikes = 11;
	const sway = Math.sin(t / 260) * u * 0.025;
	// faixa raspada escura cobrindo o cabelo original nas laterais do topo
	ctx.fillStyle = 'rgba(25, 20, 18, 0.85)';
	ctx.beginPath();
	ctx.ellipse(head.cx, head.top + u * 0.2, u * 0.5, u * 0.2, 0, Math.PI, 0);
	ctx.fill();
	for (let i = 0; i < spikes; i += 1) {
		const f = i / (spikes - 1);
		const angle = (f - 0.5) * 1.25;
		const height = u * (0.75 + 0.6 * Math.sin(Math.PI * f));
		const baseX = head.cx + (f - 0.5) * u * 0.5;
		const tipX = baseX + Math.sin(angle) * height + sway;
		const tipY = baseY - Math.cos(angle) * height;
		const grad = ctx.createLinearGradient(baseX, baseY, tipX, tipY);
		grad.addColorStop(0, '#1a1a1a');
		grad.addColorStop(0.3, i % 2 === 0 ? '#39ff14' : '#ff1fa8');
		grad.addColorStop(1, i % 2 === 0 ? '#c6ff00' : '#ff7ad9');
		ctx.beginPath();
		ctx.moveTo(baseX - u * 0.07, baseY);
		ctx.lineTo(tipX, tipY);
		ctx.lineTo(baseX + u * 0.07, baseY);
		ctx.closePath();
		ctx.fillStyle = grad;
		ctx.fill();
		ctx.lineWidth = Math.max(1.5, u * 0.014);
		ctx.strokeStyle = '#0b0b0b';
		ctx.stroke();
	}
	// argolas nas orelhas
	ctx.strokeStyle = '#d9d9d9';
	ctx.lineWidth = Math.max(2, u * 0.02);
	for (const side of [-1, 1]) {
		ctx.beginPath();
		ctx.arc(head.cx + side * u * 0.52, head.top + u * 0.78, u * 0.05, 0, Math.PI * 2);
		ctx.stroke();
	}
}

function drawMendigo(ctx: CanvasRenderingContext2D, head: HeadBox, t: number): void {
	const u = head.width;
	const rand = seeded(7);
	const faceTop = head.top + u * 0.28;
	// massa de cabelo sebento até os ombros (o canvas só tem cabelo; o rosto é aberto depois)
	ctx.beginPath();
	ctx.moveTo(head.cx - u * 0.8, head.top + u * 1.8);
	for (let i = 0; i <= 24; i += 1) {
		const a = Math.PI + (i / 24) * Math.PI;
		const r = u * (0.66 + rand() * 0.16);
		ctx.lineTo(head.cx + Math.cos(a) * r, head.top + u * 0.42 + Math.sin(a) * r * 0.82);
	}
	ctx.lineTo(head.cx + u * 0.82, head.top + u * 1.8);
	ctx.closePath();
	const grad = ctx.createLinearGradient(head.cx, head.top - u * 0.3, head.cx, head.top + u * 1.8);
	grad.addColorStop(0, '#5b4a3a');
	grad.addColorStop(0.5, '#6e6455');
	grad.addColorStop(1, '#8a8274');
	ctx.fillStyle = grad;
	ctx.fill();
	// fios soltos e oleosos
	ctx.lineWidth = Math.max(1, u * 0.01);
	for (let i = 0; i < 70; i += 1) {
		const a = Math.PI + rand() * Math.PI;
		const r = u * (0.55 + rand() * 0.3);
		const x = head.cx + Math.cos(a) * r;
		const y = head.top + u * 0.42 + Math.sin(a) * r * 0.82;
		ctx.strokeStyle = rand() > 0.5 ? 'rgba(40, 32, 24, 0.8)' : 'rgba(160, 150, 130, 0.7)';
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.quadraticCurveTo(
			x + (rand() - 0.5) * u * 0.4,
			y - u * 0.15,
			x + (rand() - 0.5) * u * 0.5,
			y + u * (0.1 + rand() * 0.5),
		);
		ctx.stroke();
	}
	// abre o rosto (franja desgrenhada por cima da testa)
	ctx.globalCompositeOperation = 'destination-out';
	ctx.beginPath();
	ctx.ellipse(head.cx, faceTop + u * 0.52, u * 0.4, u * 0.6, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.globalCompositeOperation = 'source-over';
	ctx.strokeStyle = '#4a3c2f';
	ctx.lineWidth = Math.max(2, u * 0.03);
	for (let i = 0; i < 9; i += 1) {
		const x = head.cx + (i / 8 - 0.5) * u * 0.7;
		ctx.beginPath();
		ctx.moveTo(x, faceTop - u * 0.05);
		ctx.quadraticCurveTo(
			x + (rand() - 0.5) * u * 0.2,
			faceTop + u * 0.1,
			x + (rand() - 0.5) * u * 0.15,
			faceTop + u * (0.12 + rand() * 0.14),
		);
		ctx.stroke();
	}
	// moscas rodando
	for (let i = 0; i < 3; i += 1) {
		const a = t / (300 + i * 90) + i * 2.1;
		const x = head.cx + Math.cos(a) * u * (0.55 + i * 0.1);
		const y = head.top + u * 0.05 + Math.sin(a * 1.3) * u * 0.25;
		ctx.fillStyle = 'rgba(200, 220, 255, 0.6)';
		ctx.beginPath();
		ctx.ellipse(x - u * 0.02, y - u * 0.02, u * 0.025, u * 0.012, -0.6, 0, Math.PI * 2);
		ctx.ellipse(x + u * 0.02, y - u * 0.02, u * 0.025, u * 0.012, 0.6, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#111';
		ctx.beginPath();
		ctx.arc(x, y, u * 0.018, 0, Math.PI * 2);
		ctx.fill();
	}
}

function drawMaconheiro(ctx: CanvasRenderingContext2D, head: HeadBox, t: number): void {
	const u = head.width;
	const rand = seeded(42);
	// dreads pendurados
	for (let i = 0; i < 14; i += 1) {
		const side = i % 2 === 0 ? -1 : 1;
		const k = Math.floor(i / 2) / 6;
		const x0 = head.cx + side * u * (0.3 + k * 0.22);
		const y0 = head.top + u * 0.25;
		const len = u * (0.9 + rand() * 0.6);
		const swing = Math.sin(t / 420 + i) * u * 0.03;
		ctx.lineCap = 'round';
		ctx.lineWidth = u * 0.075;
		ctx.strokeStyle = '#3b2716';
		ctx.beginPath();
		ctx.moveTo(x0, y0);
		ctx.quadraticCurveTo(x0 + side * u * 0.12, y0 + len * 0.5, x0 + side * u * 0.05 + swing, y0 + len);
		ctx.stroke();
		ctx.lineWidth = u * 0.02;
		ctx.strokeStyle = 'rgba(120, 85, 50, 0.7)';
		for (let s = 0.15; s < 1; s += 0.17) {
			ctx.beginPath();
			ctx.arc(x0 + side * u * 0.08 * s, y0 + len * s, u * 0.03, 0, Math.PI);
			ctx.stroke();
		}
	}
	// gorro rasta listrado
	const capTop = head.top - u * 0.28;
	const capBottom = head.top + u * 0.32;
	const stripes = ['#e8112d', '#ffd700', '#009b3a', '#e8112d', '#ffd700', '#009b3a'];
	ctx.save();
	ctx.beginPath();
	ctx.ellipse(head.cx, capBottom, u * 0.62, (capBottom - capTop) * 1.05, 0, Math.PI, 0);
	ctx.closePath();
	ctx.clip();
	const band = (capBottom - capTop) / stripes.length;
	stripes.forEach((color, i) => {
		ctx.fillStyle = color;
		ctx.fillRect(head.cx - u, capTop - band + i * band * 1.05, u * 2, band * 1.1);
	});
	ctx.restore();
	ctx.fillStyle = '#111';
	ctx.fillRect(head.cx - u * 0.62, capBottom - u * 0.05, u * 1.24, u * 0.1);
	// fumaça subindo
	for (let i = 0; i < 6; i += 1) {
		const phase = (((t / 1600 + i / 6) % 1) + 1) % 1;
		const x = head.cx + u * 0.75 + Math.sin(phase * 6 + i) * u * 0.12;
		const y = head.top + u * 1.1 - phase * u * 1.6;
		ctx.fillStyle = `rgba(220, 220, 220, ${0.45 * (1 - phase)})`;
		ctx.beginPath();
		ctx.arc(x, y, u * (0.06 + phase * 0.16), 0, Math.PI * 2);
		ctx.fill();
	}
}

export function drawHair(ctx: CanvasRenderingContext2D, style: HairStyle, head: HeadBox, t: number): void {
	ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
	ctx.save();
	if (style === 'punk') drawPunk(ctx, head, t);
	else if (style === 'mendigo') drawMendigo(ctx, head, t);
	else drawMaconheiro(ctx, head, t);
	ctx.restore();
}
