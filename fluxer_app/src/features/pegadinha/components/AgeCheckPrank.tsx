// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: falsa "verificação de idade 18+" para quem se chama Adriano. Câmera só no aparelho:
// nada é gravado nem enviado. Fecha a qualquer momento (X ou Esc).

import styles from '@app/features/pegadinha/components/AgeCheckPrank.module.css';
import {PossessedWitch} from '@app/features/pegadinha/components/PossessedWitch';
import {drawHair, HAIR_STYLES} from '@app/features/pegadinha/engine/HairStyles';
import {HeadTracker} from '@app/features/pegadinha/engine/HeadTracker';
import {WitchScream} from '@app/features/pegadinha/engine/WitchScream';
import {markAgeCheckDone} from '@app/features/pegadinha/state/AgeCheckPrank';
import {Button} from '@app/features/ui/button/Button';
import type React from 'react';
import {useCallback, useEffect, useRef, useState} from 'react';

type Phase = 'intro' | 'starting' | 'denied' | 'scan' | 'hair0' | 'hair1' | 'hair2' | 'witch' | 'reveal';

const SCAN_MAX_MS = 5000;
const SCAN_MIN_MS = 1800;
const HAIR_MS = 3800;
const WITCH_MS = 2900;
/** Fração da altura do vídeo acrescentada acima da imagem para caber o cabelo alto. */
const HEADROOM = 0.3;

const HAIR_LABELS = [
	'Análise capilar 1/3 — estilo punk detectado',
	'Análise capilar 2/3 — recalibrando… higiene duvidosa',
	'Análise capilar 3/3 — nível de relaxamento: elevado',
];
const AGE_READOUTS = ['Idade estimada: 14 anos?', 'Idade estimada: 71 anos?', 'Idade estimada: indefinida 🌿'];

interface Props {
	userId: string;
	onClose: () => void;
}

export const AgeCheckPrank: React.FC<Props> = ({userId, onClose}) => {
	const [phase, setPhase] = useState<Phase>('intro');
	const phaseRef = useRef<Phase>('intro');
	const videoRef = useRef<HTMLVideoElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const hairCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
	const streamRef = useRef<MediaStream | null>(null);
	const trackerRef = useRef<HeadTracker | null>(null);
	const screamRef = useRef(new WitchScream());
	const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

	const go = useCallback((next: Phase) => {
		phaseRef.current = next;
		setPhase(next);
	}, []);

	const later = useCallback((ms: number, fn: () => void) => {
		timersRef.current.push(setTimeout(fn, ms));
	}, []);

	const stopCamera = useCallback(() => {
		for (const track of streamRef.current?.getTracks() ?? []) track.stop();
		streamRef.current = null;
		const tracker = trackerRef.current;
		trackerRef.current = null;
		void tracker?.dispose();
	}, []);

	const close = useCallback(() => {
		for (const timer of timersRef.current) clearTimeout(timer);
		timersRef.current = [];
		stopCamera();
		void screamRef.current.dispose();
		onClose();
	}, [onClose, stopCamera]);

	const runSequence = useCallback(() => {
		go('hair0');
		later(HAIR_MS, () => go('hair1'));
		later(HAIR_MS * 2, () => go('hair2'));
		later(HAIR_MS * 3, () => {
			markAgeCheckDone(userId);
			stopCamera();
			go('witch');
			screamRef.current.play();
		});
		later(HAIR_MS * 3 + WITCH_MS, () => go('reveal'));
	}, [go, later, stopCamera, userId]);

	const start = useCallback(async () => {
		screamRef.current.prime();
		go('starting');
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				video: {facingMode: 'user', width: {ideal: 640}, height: {ideal: 480}},
				audio: false,
			});
		} catch {
			go('denied');
			return;
		}
		streamRef.current = stream;
		const video = videoRef.current;
		if (video != null) {
			video.srcObject = stream;
			await video.play().catch(() => undefined);
		}
		const tracker = new HeadTracker();
		trackerRef.current = tracker;
		void tracker.init();
		go('scan');
		const startedAt = Date.now();
		const waitFace = () => {
			if (phaseRef.current !== 'scan') return;
			const elapsed = Date.now() - startedAt;
			const found = video != null && trackerRef.current?.track(video).found === true;
			if ((found && elapsed >= SCAN_MIN_MS) || elapsed >= SCAN_MAX_MS) runSequence();
			else later(200, waitFace);
		};
		later(300, waitFace);
	}, [go, later, runSequence]);

	// desenho: moldura de busca durante o scan, cabelo durante as calibrações
	useEffect(() => {
		let frame = 0;
		const loop = (t: number) => {
			frame = requestAnimationFrame(loop);
			const video = videoRef.current;
			const canvas = canvasRef.current;
			const tracker = trackerRef.current;
			if (video == null || canvas == null || tracker == null || video.videoWidth === 0) return;
			// espaço acima da cabeça para o moicano não sair cortado; preenchido esticando a 1ª linha do vídeo
			const vw = video.videoWidth;
			const vh = video.videoHeight;
			const pad = Math.round(vh * HEADROOM);
			if (canvas.width !== vw) canvas.width = vw;
			if (canvas.height !== vh + pad) canvas.height = vh + pad;
			const hairCanvas = hairCanvasRef.current;
			if (hairCanvas.width !== canvas.width) hairCanvas.width = canvas.width;
			if (hairCanvas.height !== canvas.height) hairCanvas.height = canvas.height;
			const ctx = canvas.getContext('2d');
			const hairCtx = hairCanvas.getContext('2d');
			if (ctx == null || hairCtx == null) return;
			ctx.drawImage(video, 0, 0, vw, 2, 0, 0, vw, pad);
			ctx.drawImage(video, 0, pad, vw, vh);
			const raw = tracker.track(video);
			const head = {...raw, top: raw.top + pad};
			const current = phaseRef.current;
			if (current === 'scan') {
				ctx.strokeStyle = head.found ? 'rgba(87, 242, 135, 0.9)' : 'rgba(255, 255, 255, 0.6)';
				ctx.lineWidth = 3;
				ctx.setLineDash([12, 8]);
				ctx.strokeRect(head.cx - head.width * 0.7, head.top - head.width * 0.1, head.width * 1.4, head.width * 1.6);
			} else if (current === 'hair0' || current === 'hair1' || current === 'hair2') {
				drawHair(hairCtx, HAIR_STYLES[Number(current.slice(4))], head, t);
				ctx.drawImage(hairCanvas, 0, 0);
			}
		};
		frame = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(frame);
	}, []);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') close();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [close]);

	useEffect(
		() => () => {
			for (const timer of timersRef.current) clearTimeout(timer);
			for (const track of streamRef.current?.getTracks() ?? []) track.stop();
			void trackerRef.current?.dispose();
		},
		[],
	);

	const hairIndex = phase.startsWith('hair') ? Number(phase.slice(4)) : -1;
	const showCamera = phase === 'scan' || hairIndex >= 0;

	if (phase === 'witch') {
		return (
			<div className={styles.witchStage} data-flx="pegadinha.witch">
				<PossessedWitch data-flx="pegadinha.age-check-prank.possessed-witch" />
			</div>
		);
	}

	return (
		<div
			className={styles.backdrop}
			role="dialog"
			aria-modal="true"
			aria-label="Verificação de idade"
			data-flx="pegadinha.dialog"
		>
			<div className={styles.card} data-flx="pegadinha.age-check-prank.card">
				<button
					type="button"
					className={styles.close}
					onClick={close}
					aria-label="Fechar"
					data-flx="pegadinha.age-check-prank.close.button"
				>
					×
				</button>
				{phase === 'reveal' ? (
					<>
						<h2 className={styles.title} data-flx="pegadinha.age-check-prank.title">
							🎃 Pegadinha!
						</h2>
						<p className={styles.text} data-flx="pegadinha.age-check-prank.text">
							Relaxa: nenhuma imagem foi gravada nem enviada, e a câmera já foi desligada.
						</p>
						<p className={styles.text} data-flx="pegadinha.age-check-prank.text--2">
							Feliz Natal da galera do Caw Caw. 🎄
						</p>
						<Button onClick={close} data-flx="pegadinha.reveal.close">
							Fechar
						</Button>
					</>
				) : (
					<>
						<div className={styles.badge} data-flx="pegadinha.age-check-prank.badge">
							18+
						</div>
						<h2 className={styles.title} data-flx="pegadinha.age-check-prank.title--2">
							Verificação de idade
						</h2>
						{phase === 'intro' || phase === 'starting' ? (
							<>
								<p className={styles.text} data-flx="pegadinha.age-check-prank.text--3">
									Por exigência da nova regulamentação, este servidor precisa confirmar que você tem 18 anos ou mais. A
									estimativa é feita pela câmera, no seu próprio aparelho, e leva poucos segundos.
								</p>
								<Button onClick={() => void start()} submitting={phase === 'starting'} data-flx="pegadinha.start">
									Ativar câmera
								</Button>
								<button
									type="button"
									className={styles.link}
									onClick={close}
									data-flx="pegadinha.age-check-prank.link.close.button"
								>
									Agora não
								</button>
							</>
						) : null}
						{phase === 'denied' ? (
							<>
								<p className={styles.text} data-flx="pegadinha.age-check-prank.text--4">
									Sem acesso à câmera não é possível confirmar sua idade.
								</p>
								<Button onClick={() => void start()} data-flx="pegadinha.retry">
									Tentar de novo
								</Button>
								<button
									type="button"
									className={styles.link}
									onClick={close}
									data-flx="pegadinha.age-check-prank.link.close.button--2"
								>
									Agora não
								</button>
							</>
						) : null}
						<div
							className={showCamera ? styles.camera : styles.cameraHidden}
							data-flx="pegadinha.age-check-prank.camera"
						>
							<video
								ref={videoRef}
								className={styles.source}
								muted
								playsInline
								data-flx="pegadinha.age-check-prank.source"
							/>
							<canvas ref={canvasRef} className={styles.overlay} data-flx="pegadinha.age-check-prank.overlay" />
							<div className={styles.scanline} data-flx="pegadinha.age-check-prank.scanline" />
						</div>
						{showCamera ? (
							<>
								<p className={styles.status} data-flx="pegadinha.age-check-prank.status">
									{hairIndex >= 0 ? HAIR_LABELS[hairIndex] : 'Procurando seu rosto…'}
								</p>
								<p className={styles.readout} data-flx="pegadinha.age-check-prank.readout">
									{hairIndex >= 0 ? AGE_READOUTS[hairIndex] : 'Mantenha o rosto no centro'}
								</p>
								<div className={styles.progress} data-flx="pegadinha.age-check-prank.progress">
									<div
										className={styles.progressFill}
										style={{width: `${((hairIndex + 1) / 3) * 100}%`}}
										data-flx="pegadinha.age-check-prank.progress-fill"
									/>
								</div>
							</>
						) : null}
					</>
				)}
			</div>
		</div>
	);
};

export default AgeCheckPrank;
