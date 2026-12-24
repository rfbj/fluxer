// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (RAF-270): soundboard straight from the voice channel row in the channel list. It shows
// on the channel the user is connected to and opens the same panel as the voice controls, so
// cooldown, errors and volume follow the same rules.

import iconStyles from '@app/features/app/components/layout/ChannelItemIcon.module.css';
import {SoundboardPopout} from '@app/features/soundboard/components/SoundboardPopout';
import {S} from '@app/features/soundboard/SoundboardStrings';
import FocusRing from '@app/features/ui/focus_ring/FocusRing';
import {Popout} from '@app/features/ui/popover/PopoverPopout';
import {MusicNotesIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';

interface ChannelSoundboardButtonProps {
	selected: boolean;
	tabIndex?: number;
	'data-flx'?: string;
}

export const ChannelSoundboardButton = observer(function ChannelSoundboardButton({
	selected,
	tabIndex = 0,
}: ChannelSoundboardButtonProps) {
	return (
		<FocusRing offset={-2} ringClassName={iconStyles.iconFocusRing} data-flx="soundboard.channel-button.focus-ring">
			<Popout
				uniqueId="channel-soundboard"
				render={() => <SoundboardPopout data-flx="soundboard.channel-button.popout" />}
				position="right-start"
				offsetMainAxis={12}
				tooltip={S.button}
				data-flx="soundboard.channel-button.popout-anchor"
			>
				<button
					type="button"
					tabIndex={tabIndex}
					className={clsx(
						iconStyles.iconButton,
						selected ? iconStyles.iconButtonSelected : iconStyles.iconButtonDefault,
					)}
					aria-label={S.button}
					aria-haspopup="dialog"
					data-flx="soundboard.channel-button.toggle"
				>
					<MusicNotesIcon weight="fill" className={iconStyles.icon} data-flx="soundboard.channel-button.icon" />
				</button>
			</Popout>
		</FocusRing>
	);
});
