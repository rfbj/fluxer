// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: a bruxa possuída do fim da falsa verificação de idade (SVG desenhado aqui, sem imagem externa).

import styles from '@app/features/pegadinha/components/AgeCheckPrank.module.css';
import type React from 'react';

export const PossessedWitch: React.FC = () => (
	<svg className={styles.witch} viewBox="0 0 400 480" role="img" aria-label="Bruxa possuída gritando">
		<defs>
			<radialGradient id="rfbj-witch-skin" cx="50%" cy="45%" r="60%">
				<stop offset="0%" stopColor="#b9c9a0" />
				<stop offset="70%" stopColor="#6f8455" />
				<stop offset="100%" stopColor="#2c3a22" />
			</radialGradient>
			<radialGradient id="rfbj-witch-eye" cx="50%" cy="50%" r="50%">
				<stop offset="0%" stopColor="#fff6c2" />
				<stop offset="35%" stopColor="#ff2a00" />
				<stop offset="100%" stopColor="#3a0000" />
			</radialGradient>
			<filter id="rfbj-witch-glow" x="-50%" y="-50%" width="200%" height="200%">
				<feGaussianBlur stdDeviation="6" result="blur" />
				<feMerge>
					<feMergeNode in="blur" />
					<feMergeNode in="SourceGraphic" />
				</feMerge>
			</filter>
		</defs>
		{/* cabelo selvagem */}
		<path
			d="M40 470 C10 330 30 200 90 150 C60 230 70 320 60 470 Z M360 470 C390 330 370 200 310 150 C340 230 330 320 340 470 Z"
			fill="#0d0d0d"
		/>
		<path
			d="M70 200 C40 260 20 330 35 420 M330 200 C360 260 380 330 365 420"
			stroke="#1d1d1d"
			strokeWidth="14"
			fill="none"
		/>
		{/* rosto */}
		<path
			d="M200 110 C290 110 330 190 325 270 C320 360 270 430 200 440 C130 430 80 360 75 270 C70 190 110 110 200 110 Z"
			fill="url(#rfbj-witch-skin)"
		/>
		{/* verruga e rugas */}
		<circle cx="262" cy="300" r="9" fill="#4d5c39" />
		<path
			d="M120 230 Q150 215 175 232 M225 232 Q250 215 280 230 M130 330 Q150 345 160 335 M240 335 Q250 345 270 330"
			stroke="#2c3a22"
			strokeWidth="4"
			fill="none"
		/>
		{/* olhos em brasa */}
		<g filter="url(#rfbj-witch-glow)">
			<ellipse cx="152" cy="255" rx="30" ry="22" fill="#050505" />
			<ellipse cx="248" cy="255" rx="30" ry="22" fill="#050505" />
			<circle className={styles.witchEye} cx="152" cy="255" r="13" fill="url(#rfbj-witch-eye)" />
			<circle className={styles.witchEye} cx="248" cy="255" r="13" fill="url(#rfbj-witch-eye)" />
		</g>
		{/* nariz torto */}
		<path
			d="M200 260 C215 300 240 320 214 330 C205 332 196 326 194 320"
			stroke="#3d4d2c"
			strokeWidth="6"
			fill="#7d935f"
		/>
		{/* boca escancarada */}
		<path
			className={styles.witchMouth}
			d="M140 355 C160 340 240 340 260 355 C268 410 232 440 200 440 C168 440 132 410 140 355 Z"
			fill="#160000"
		/>
		<path
			d="M150 356 L160 378 L170 352 L182 382 L194 348 L206 384 L218 348 L230 380 L242 352 L252 372 L258 356"
			fill="#e6dfc4"
		/>
		<path d="M162 428 L172 408 L184 432 L196 404 L208 434 L220 406 L232 428" fill="#d6cfa8" />
		{/* chapéu pontudo */}
		<path d="M30 150 C120 120 280 120 370 150 C300 160 100 160 30 150 Z" fill="#141414" />
		<path d="M110 145 C150 90 170 40 250 0 C230 50 270 100 290 145 Z" fill="#1b1b1b" />
		<rect x="118" y="122" width="168" height="18" rx="3" fill="#5b1a7a" />
	</svg>
);
