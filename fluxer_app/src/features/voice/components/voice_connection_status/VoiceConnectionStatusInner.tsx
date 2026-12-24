// SPDX-License-Identifier: AGPL-3.0-or-later

import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import * as ChannelUtils from '@app/features/channel/utils/ChannelUtils';
import type {Guild} from '@app/features/guild/models/Guild';
import Guilds from '@app/features/guild/state/Guilds';
import Permission from '@app/features/permissions/state/Permission';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import {FocusRingWrapper} from '@app/features/ui/components/FocusRingWrapper';
import FocusRing from '@app/features/ui/focus_ring/FocusRing';
import {usePopout} from '@app/features/ui/hooks/usePopout';
import {Popout} from '@app/features/ui/popover/PopoverPopout';
import {Tooltip} from '@app/features/ui/tooltip/Tooltip';
import {StageMusicToggle} from '@app/features/voice/components/stage/StageMusicToggle';
import {StageAcceptInviteButton} from '@app/features/voice/components/stage/StageRoleControls';
import {leaveStageOrConfirm} from '@app/features/voice/components/stage/StageTopicModal';
import styles from '@app/features/voice/components/VoiceConnectionStatus.module.css';
import {AudioProcessingButton} from '@app/features/voice/components/voice_connection_status/AudioProcessingButton';
import {AudioProcessingModal} from '@app/features/voice/components/voice_connection_status/AudioProcessingModal';
import {getVoiceChannelStatusTone} from '@app/features/voice/components/voice_connection_status/channelStatusTone';
import {LocalParticipantControls} from '@app/features/voice/components/voice_connection_status/LocalParticipantControls';
import {
	getAudioProcessingTooltip,
	isAudioProcessingActive,
} from '@app/features/voice/components/voice_connection_status/shared';
import {VoiceDetailsPopout} from '@app/features/voice/components/voice_connection_status/VoiceDetailsPopout';
import MediaEngine, {useMediaEngineVersion} from '@app/features/voice/engine/MediaEngineFacade';
import StageOptimisticRoles from '@app/features/voice/state/StageOptimisticRoles';
import VoiceSettings from '@app/features/voice/state/VoiceSettings';
import {readEffectiveNoiseSuppressionBackend} from '@app/features/voice/utils/noise_suppression/NoiseSuppressionRuntime';
import {VOICE_DISCONNECT_DESCRIPTOR} from '@app/features/voice/utils/VoiceMessageDescriptors';
import {isStageVideoAllowed} from '@app/features/voice/utils/VoicePermissionUtils';
import {getActiveVoiceProcessingMode} from '@app/features/voice/utils/VoiceProcessingProfile';
import {Permissions} from '@fluxer/constants/src/ChannelConstants';
import {msg} from '@lingui/core/macro';
import {useLingui} from '@lingui/react/macro';
import {ArrowClockwiseIcon, PhoneIcon, PhoneXIcon, XIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {useCallback} from 'react';

const CONNECTING_DESCRIPTOR = msg({
	message: 'Connecting...',
	comment: 'Voice connection status while joining or reconnecting.',
	context: 'voice-connection-status',
});
const DISCONNECTED_DESCRIPTOR = msg({
	message: 'Disconnected',
	comment: 'Voice connection status when not connected.',
	context: 'voice-connection-status',
});
const CONNECTION_FAILED_DESCRIPTOR = msg({
	message: 'Connection failed',
	comment: 'Voice connection status when the most recent attempt to join the channel failed.',
	context: 'voice-connection-status',
});
const RETRY_DESCRIPTOR = msg({
	message: 'Try again',
	comment: 'Button that retries connecting to the voice channel after a failed attempt.',
	context: 'voice-connection-status',
});
const DISMISS_DESCRIPTOR = msg({
	message: 'Dismiss',
	comment: 'Button that dismisses the failed voice connection status banner.',
	context: 'voice-connection-status',
});
const PING_MS_DESCRIPTOR = msg({
	message: 'Ping: {currentLatency}ms',
	comment: 'Compact latency badge on the voice control bar. {currentLatency} is an integer millisecond count.',
});
const MEASURING_LATENCY_DESCRIPTOR = msg({
	message: 'Measuring latency...',
	comment: 'Tooltip on the latency badge while voice latency is still being sampled.',
});

interface ResolvedVoiceConnectionStatusProps {
	channel: Channel;
	guild: Guild | null;
}

const ResolvedVoiceConnectionStatusInner = observer(function ResolvedVoiceConnectionStatusInner({
	channel,
	guild,
}: ResolvedVoiceConnectionStatusProps) {
	const {i18n} = useLingui();
	useMediaEngineVersion();
	const voiceState = MediaEngine.getCurrentUserVoiceState();
	const isConnecting = MediaEngine.connecting;
	const storeIsConnected = MediaEngine.connected;
	const voiceSettings = VoiceSettings;
	const processingMode = getActiveVoiceProcessingMode(voiceSettings);
	const noiseSuppressionBackend = readEffectiveNoiseSuppressionBackend();
	const isProcessingActive = isAudioProcessingActive(processingMode, noiseSuppressionBackend);
	const openNoiseSuppressionModal = useCallback(() => {
		ModalCommands.push(
			modal(() => (
				<AudioProcessingModal data-flx="voice.voice-connection-status.open-noise-suppression-modal.audio-processing-modal" />
			)),
		);
	}, []);
	const noiseSuppressionTooltip = getAudioProcessingTooltip(i18n, processingMode, noiseSuppressionBackend);
	const currentLatency = MediaEngine.currentLatency;
	const latencyHistory = MediaEngine.latencyHistory.slice(-30);
	const {openProps: popoutProps} = usePopout('voice-details-popout');
	const isConnected = storeIsConnected;
	const isPrivateChannel = channel.isPrivate();
	const isStage = channel.isStage();
	const stageRole = StageOptimisticRoles.roleOf(voiceState?.channel_id === channel.id ? voiceState : null);
	const statusTone = getVoiceChannelStatusTone({
		isConnecting,
		isConnected,
		latency: currentLatency,
		latencyHistory,
	});
	const statusToneClass = {
		green: styles.statusConnected,
		yellow: styles.statusConnecting,
		red: styles.statusDisconnected,
	}[statusTone];
	const getStatusDetail = () => {
		if (isConnecting) return i18n._(CONNECTING_DESCRIPTOR);
		if (!isConnected) return i18n._(DISCONNECTED_DESCRIPTOR);
		if (currentLatency !== null) return i18n._(PING_MS_DESCRIPTOR, {currentLatency});
		return i18n._(MEASURING_LATENCY_DESCRIPTOR);
	};
	const statusDetail = getStatusDetail();
	const isStageSpeaker = stageRole === 'speaker';
	const disconnectLabel = i18n._(VOICE_DISCONNECT_DESCRIPTOR);
	const stageCanStream =
		isStageSpeaker &&
		Permission.can(Permissions.STREAM, {channelId: channel.id}) &&
		isStageVideoAllowed(guild?.id ?? '', channel.id);
	if (!isPrivateChannel && !guild) {
		return null;
	}
	const channelDisplayName = isPrivateChannel
		? ChannelUtils.getDMDisplayName(channel)
		: channel.name?.trim() || ChannelUtils.getName(channel);
	return (
		<div
			className={clsx(styles.voiceConnectionContainer, isStage && styles.voiceConnectionContainerStage)}
			data-flx="voice.voice-connection-status.voice-connection-status-inner.voice-connection-container"
		>
			<div
				className={styles.statusRow}
				data-flx="voice.voice-connection-status.voice-connection-status-inner.status-row"
			>
				<Popout
					data-flx="voice.voice-connection-status.voice-connection-status-inner.popout"
					{...popoutProps}
					position="top"
					offsetMainAxis={16}
					render={({onClose}) => (
						<VoiceDetailsPopout
							onClose={onClose}
							data-flx="voice.voice-connection-status.voice-connection-status-inner.voice-details-popout"
						/>
					)}
				>
					<FocusRingWrapper
						focusRingOffset={-2}
						data-flx="voice.voice-connection-status.voice-connection-status-inner.focus-ring-wrapper"
					>
						<button
							type="button"
							className={clsx(styles.statusButton, styles.channelStatusButton, statusToneClass)}
							aria-label={`${channelDisplayName} \u2014 ${statusDetail}`}
							data-tone={statusTone}
							data-flx="voice.voice-connection-status.voice-connection-status-inner.status-button.channel-status"
						>
							<Tooltip
								text={statusDetail}
								data-flx="voice.voice-connection-status.voice-connection-status-inner.tooltip"
							>
								<span
									className={styles.channelStatusInner}
									data-flx="voice.voice-connection-status.voice-connection-status-inner.channel-status-inner"
								>
									<PhoneIcon
										weight="fill"
										className={styles.channelStatusIcon}
										aria-hidden={true}
										data-flx="voice.voice-connection-status.voice-connection-status-inner.channel-status-icon"
									/>
									<span
										className={styles.channelStatusName}
										data-flx="voice.voice-connection-status.voice-connection-status-inner.channel-status-name"
									>
										{channelDisplayName}
									</span>
								</span>
							</Tooltip>
						</button>
					</FocusRingWrapper>
				</Popout>
				<div
					className={styles.controls}
					data-flx="voice.voice-connection-status.voice-connection-status-inner.controls"
				>
					{isStage && isConnected && stageRole === 'invited' ? (
						<StageAcceptInviteButton
							channel={channel}
							className={styles.controlButton}
							data-flx="voice.voice-connection-status.voice-connection-status-inner.stage-accept-invite-button"
						/>
					) : (
						<span
							className={clsx(styles.controlSlot, isStage && !isStageSpeaker && styles.controlReserved)}
							aria-hidden={isStage && !isStageSpeaker ? true : undefined}
							data-flx="voice.voice-connection-status.voice-connection-status-inner.resolved-voice-connection-status-inner.control-slot"
						>
							<AudioProcessingButton
								active={isProcessingActive}
								label={noiseSuppressionTooltip}
								onClick={openNoiseSuppressionModal}
								pressed={isProcessingActive}
								data-flx="voice.voice-connection-status.voice-connection-status-inner.audio-processing-button.open-noise-suppression-modal"
							/>
						</span>
					)}
					{isStage && (
						<StageMusicToggle
							className={styles.controlButton}
							iconClassName={styles.icon}
							data-flx="voice.voice-connection-status.voice-connection-status-inner.stage-music-toggle"
						/>
					)}
					<Tooltip
						text={disconnectLabel}
						data-flx="voice.voice-connection-status.voice-connection-status-inner.tooltip--2"
					>
						<FocusRing offset={-2} data-flx="voice.voice-connection-status.voice-connection-status-inner.focus-ring">
							<button
								type="button"
								className={styles.controlButton}
								onClick={() => {
									const leave = () => MediaEngine.disconnectFromVoiceChannel('user');
									if (isStage) leaveStageOrConfirm(channel, leave);
									else void leave();
								}}
								aria-label={disconnectLabel}
								data-flx="voice.voice-connection-status.voice-connection-status-inner.control-button"
							>
								<PhoneXIcon
									weight="fill"
									className={styles.icon}
									data-flx="voice.voice-connection-status.voice-connection-status-inner.icon"
								/>
							</button>
						</FocusRing>
					</Tooltip>
				</div>
			</div>
			<div
				className={styles.mediaSection}
				data-flx="voice.voice-connection-status.voice-connection-status-inner.media-section"
			>
				<LocalParticipantControls
					stage={isStage ? {speaker: isStageSpeaker, canStream: stageCanStream} : undefined}
					data-flx="voice.voice-connection-status.voice-connection-status-inner.local-participant-controls"
				/>
			</div>
		</div>
	);
});
const FailedVoiceConnectionStatus = observer(function FailedVoiceConnectionStatus() {
	const {i18n} = useLingui();
	useMediaEngineVersion();
	const target = MediaEngine.connectFailedTarget;
	const handleRetry = useCallback(() => {
		void MediaEngine.retryFailedVoiceConnection();
	}, []);
	const handleDismiss = useCallback(() => {
		MediaEngine.dismissFailedVoiceConnection();
	}, []);
	if (!target) {
		return null;
	}
	const retryLabel = i18n._(RETRY_DESCRIPTOR);
	const dismissLabel = i18n._(DISMISS_DESCRIPTOR);
	return (
		<div
			className={styles.voiceConnectionContainer}
			data-flx="voice.voice-connection-status.failed-voice-connection-status.voice-connection-container"
		>
			<div
				className={styles.statusRow}
				data-flx="voice.voice-connection-status.failed-voice-connection-status.status-row"
			>
				<button
					type="button"
					className={clsx(styles.statusButton, styles.channelStatusButton, styles.statusDisconnected)}
					onClick={handleRetry}
					data-tone="red"
					data-flx="voice.voice-connection-status.failed-voice-connection-status.status-button"
				>
					<span
						className={styles.channelStatusInner}
						data-flx="voice.voice-connection-status.failed-voice-connection-status.channel-status-inner"
					>
						<PhoneIcon
							weight="fill"
							className={styles.channelStatusIcon}
							aria-hidden={true}
							data-flx="voice.voice-connection-status.failed-voice-connection-status.channel-status-icon"
						/>
						<span
							className={styles.channelStatusName}
							data-flx="voice.voice-connection-status.failed-voice-connection-status.channel-status-name"
						>
							{i18n._(CONNECTION_FAILED_DESCRIPTOR)}
						</span>
					</span>
				</button>
				<div
					className={styles.controls}
					data-flx="voice.voice-connection-status.failed-voice-connection-status.controls"
				>
					<Tooltip
						text={retryLabel}
						data-flx="voice.voice-connection-status.failed-voice-connection-status.tooltip-retry"
					>
						<FocusRing
							offset={-2}
							data-flx="voice.voice-connection-status.failed-voice-connection-status.focus-ring-retry"
						>
							<button
								type="button"
								className={styles.controlButton}
								onClick={handleRetry}
								aria-label={retryLabel}
								data-flx="voice.voice-connection-status.failed-voice-connection-status.retry-button"
							>
								<ArrowClockwiseIcon
									weight="bold"
									className={styles.icon}
									data-flx="voice.voice-connection-status.failed-voice-connection-status.retry-icon"
								/>
							</button>
						</FocusRing>
					</Tooltip>
					<Tooltip
						text={dismissLabel}
						data-flx="voice.voice-connection-status.failed-voice-connection-status.tooltip-dismiss"
					>
						<FocusRing
							offset={-2}
							data-flx="voice.voice-connection-status.failed-voice-connection-status.focus-ring-dismiss"
						>
							<button
								type="button"
								className={styles.controlButton}
								onClick={handleDismiss}
								aria-label={dismissLabel}
								data-flx="voice.voice-connection-status.failed-voice-connection-status.dismiss-button"
							>
								<XIcon
									weight="bold"
									className={styles.icon}
									data-flx="voice.voice-connection-status.failed-voice-connection-status.dismiss-icon"
								/>
							</button>
						</FocusRing>
					</Tooltip>
				</div>
			</div>
		</div>
	);
});

export const VoiceConnectionStatusInner = observer(() => {
	useMediaEngineVersion();
	const connectedGuildId = MediaEngine.guildId;
	const connectedChannelId = MediaEngine.channelId;
	if (MediaEngine.connectFailed) {
		return (
			<FailedVoiceConnectionStatus data-flx="voice.voice-connection-status.voice-connection-status-inner.failed-voice-connection-status" />
		);
	}
	if (!connectedChannelId) {
		return null;
	}
	const channel = Channels.getChannel(connectedChannelId);
	if (!channel) {
		return null;
	}
	const isPrivateChannel = channel.isPrivate();
	const guild = connectedGuildId ? (Guilds.getGuild(connectedGuildId) ?? null) : null;
	if (!isPrivateChannel && !guild) {
		return null;
	}
	return (
		<ResolvedVoiceConnectionStatusInner
			channel={channel}
			guild={guild}
			data-flx="voice.voice-connection-status.voice-connection-status-inner.resolved-voice-connection-status-inner"
		/>
	);
});
