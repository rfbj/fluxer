// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: a bruxa possuída do fim da falsa verificação de idade (SVG desenhado aqui, sem imagem externa).
// Cores literais de propósito: é ilustração, não tema da interface.

import styles from '@app/features/pegadinha/components/AgeCheckPrank.module.css';
import type React from 'react';

/** Fios de cabelo selvagem em leque ao redor da cabeça (coordenadas fixas para não piscar). */
const HAIR_STRANDS = Array.from({length: 34}, (_, i) => {
	const a = Math.PI * (0.92 + (i / 33) * 1.16);
	const r1 = 120;
	const r2 = 230 + ((i * 53) % 70);
	const bend = ((i * 37) % 60) - 30;
	const x1 = 200 + Math.cos(a) * r1;
	const y1 = 250 + Math.sin(a) * r1 * 1.1;
	const x2 = 200 + Math.cos(a) * r2;
	const y2 = 250 + Math.sin(a) * r2 * 1.1;
	return `M${x1.toFixed(0)} ${y1.toFixed(0)} Q${(x1 + x2) / 2 + bend} ${(y1 + y2) / 2 - bend} ${x2.toFixed(0)} ${y2.toFixed(0)}`;
});

const EYE_VEINS = [
	'M-26 0 L-14 -4 L-8 2',
	'M-24 -8 L-12 -6',
	'M26 2 L14 -2 L9 4',
	'M22 -9 L11 -5',
	'M-20 10 L-9 6',
	'M20 11 L10 7',
];

const PossessedEye: React.FC<{cx: number; cy: number}> = ({cx, cy}) => (
	<g transform={`translate(${cx} ${cy})`} data-flx="pegadinha.possessed-witch.possessed-eye.g">
		<ellipse rx="46" ry="38" fill="#000" data-flx="pegadinha.possessed-witch.possessed-eye.ellipse" />
		<ellipse
			className={styles.witchEye}
			rx="30"
			ry="21"
			fill="#f3efd9"
			data-flx="pegadinha.possessed-witch.possessed-eye.witch-eye"
		/>
		{EYE_VEINS.map((d) => (
			<path
				key={d}
				d={d}
				stroke="#b3001b"
				strokeWidth="1.6"
				fill="none"
				data-flx="pegadinha.possessed-witch.possessed-eye.path"
			/>
		))}
		<ellipse
			cy="-17"
			rx="9"
			ry="4"
			fill="#5a0010"
			opacity="0.8"
			data-flx="pegadinha.possessed-witch.possessed-eye.ellipse--2"
		/>
	</g>
);

export const PossessedWitch: React.FC = () => (
	<svg
		className={styles.witch}
		viewBox="0 0 400 520"
		role="img"
		aria-label="Bruxa possuída gritando"
		data-flx="pegadinha.possessed-witch.witch"
	>
		<defs data-flx="pegadinha.possessed-witch.defs">
			<radialGradient
				id="rfbj-witch-skin"
				cx="50%"
				cy="38%"
				r="65%"
				data-flx="pegadinha.possessed-witch.rfbj-witch-skin"
			>
				<stop offset="0%" stopColor="#c9cdb6" data-flx="pegadinha.possessed-witch.stop" />
				<stop offset="55%" stopColor="#8b9178" data-flx="pegadinha.possessed-witch.stop--2" />
				<stop offset="100%" stopColor="#262a1c" data-flx="pegadinha.possessed-witch.stop--3" />
			</radialGradient>
			<radialGradient
				id="rfbj-witch-mouth"
				cx="50%"
				cy="40%"
				r="60%"
				data-flx="pegadinha.possessed-witch.rfbj-witch-mouth"
			>
				<stop offset="0%" stopColor="#000" data-flx="pegadinha.possessed-witch.stop--4" />
				<stop offset="100%" stopColor="#3b0006" data-flx="pegadinha.possessed-witch.stop--5" />
			</radialGradient>
			<filter id="rfbj-witch-rough" data-flx="pegadinha.possessed-witch.rfbj-witch-rough">
				<feTurbulence
					type="fractalNoise"
					baseFrequency="0.9"
					numOctaves="2"
					result="noise"
					data-flx="pegadinha.possessed-witch.fe-turbulence.fractal-noise"
				/>
				<feDisplacementMap
					in="SourceGraphic"
					in2="noise"
					scale="5"
					data-flx="pegadinha.possessed-witch.fe-displacement-map"
				/>
			</filter>
		</defs>
		{/* cabelo selvagem atrás da cabeça */}
		<g stroke="#070707" strokeLinecap="round" fill="none" data-flx="pegadinha.possessed-witch.g">
			{HAIR_STRANDS.map((d, i) => (
				<path key={d} d={d} strokeWidth={i % 3 === 0 ? 9 : 5} data-flx="pegadinha.possessed-witch.path" />
			))}
		</g>
		<path
			d="M60 520 C40 400 50 280 95 190 L305 190 C350 280 360 400 340 520 Z"
			fill="#0b0b0b"
			data-flx="pegadinha.possessed-witch.path--2"
		/>
		{/* rosto cadavérico, mais estreito embaixo */}
		<path
			filter="url(#rfbj-witch-rough)"
			d="M200 105 C292 105 330 180 322 262 C316 330 290 372 262 404 C240 430 222 470 200 476 C178 470 160 430 138 404 C110 372 84 330 78 262 C70 180 108 105 200 105 Z"
			fill="url(#rfbj-witch-skin)"
			data-flx="pegadinha.possessed-witch.path--3"
		/>
		{/* maçãs do rosto fundas e rachaduras */}
		<path
			d="M96 300 C120 330 140 340 150 372 M304 300 C280 330 260 340 250 372"
			stroke="#3a3f2b"
			strokeWidth="10"
			fill="none"
			opacity="0.55"
			data-flx="pegadinha.possessed-witch.path--4"
		/>
		<g stroke="#2b1236" strokeWidth="2.2" fill="none" opacity="0.85" data-flx="pegadinha.possessed-witch.g--2">
			<path d="M200 112 L194 140 L204 160 L196 186" data-flx="pegadinha.possessed-witch.path--5" />
			<path d="M132 150 L150 172 L144 196 L160 214" data-flx="pegadinha.possessed-witch.path--6" />
			<path d="M272 156 L256 176 L264 198 L250 220" data-flx="pegadinha.possessed-witch.path--7" />
			<path d="M110 286 L130 300 L124 320" data-flx="pegadinha.possessed-witch.path--8" />
			<path d="M292 290 L272 302 L280 324" data-flx="pegadinha.possessed-witch.path--9" />
		</g>
		{/* sobrancelhas franzidas */}
		<path
			d="M100 214 L180 246 M300 214 L220 246"
			stroke="#121212"
			strokeWidth="12"
			strokeLinecap="round"
			data-flx="pegadinha.possessed-witch.path--10"
		/>
		{/* olhos revirados */}
		<PossessedEye cx={146} cy={272} data-flx="pegadinha.possessed-witch.possessed-eye" />
		<PossessedEye cx={254} cy={272} data-flx="pegadinha.possessed-witch.possessed-eye--2" />
		{/* nariz em gancho */}
		<path
			d="M200 270 C214 312 236 336 216 350 C206 356 194 350 192 342"
			stroke="#3f4630"
			strokeWidth="6"
			fill="#8d937a"
			data-flx="pegadinha.possessed-witch.path--11"
		/>
		{/* boca escancarada até o queixo */}
		<path
			className={styles.witchMouth}
			d="M140 370 C162 356 238 356 260 370 C272 420 240 468 200 470 C160 468 128 420 140 370 Z"
			fill="url(#rfbj-witch-mouth)"
			data-flx="pegadinha.possessed-witch.witch-mouth"
		/>
		<path
			d="M146 372 L156 398 L166 368 L178 404 L190 366 L200 410 L210 366 L222 404 L234 368 L244 398 L254 372"
			fill="#d8cfa6"
			data-flx="pegadinha.possessed-witch.path--12"
		/>
		<path
			d="M164 458 L174 432 L186 462 L198 428 L210 462 L222 432 L234 456"
			fill="#bfb68a"
			data-flx="pegadinha.possessed-witch.path--13"
		/>
		{/* baba escorrendo */}
		<path
			d="M178 468 C178 490 172 505 176 518 M226 466 C228 486 232 498 228 512"
			stroke="#a7b8a0"
			strokeWidth="4"
			fill="none"
			opacity="0.7"
			data-flx="pegadinha.possessed-witch.path--14"
		/>
		{/* chapéu rasgado */}
		<path
			d="M22 172 C120 140 280 140 378 172 C300 186 100 186 22 172 Z"
			fill="#0f0f0f"
			data-flx="pegadinha.possessed-witch.path--15"
		/>
		<path
			d="M104 166 C140 110 160 52 262 0 C232 60 270 112 296 166 Z"
			fill="#161616"
			data-flx="pegadinha.possessed-witch.path--16"
		/>
		<path
			d="M150 120 L166 132 L158 146"
			stroke="#2c2c2c"
			strokeWidth="3"
			fill="none"
			data-flx="pegadinha.possessed-witch.path--17"
		/>
		<rect x="110" y="142" width="182" height="16" rx="2" fill="#3c0d4f" data-flx="pegadinha.possessed-witch.rect" />
	</svg>
);
