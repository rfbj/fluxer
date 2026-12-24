// SPDX-License-Identifier: AGPL-3.0-or-later

import {SoundboardPopout} from '@app/features/soundboard/components/SoundboardPopout';
import {S} from '@app/features/soundboard/SoundboardStrings';
import {Popout} from '@app/features/ui/popover/PopoverPopout';
import {MusicNotesIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';

interface SoundboardButtonProps {
	className: string;
	iconClassName: string;
}

export const SoundboardButton = observer(function SoundboardButton({className, iconClassName}: SoundboardButtonProps) {
	return (
		<Popout
			uniqueId="voice-soundboard"
			render={() => <SoundboardPopout data-flx="soundboard.button.popout" />}
			position="top"
			offsetMainAxis={12}
			subscribeTo="SOUNDBOARD_TOGGLE"
			tooltip={S.button}
			data-flx="soundboard.button.popout-anchor"
		>
			<button
				type="button"
				className={className}
				aria-label={S.button}
				aria-haspopup="dialog"
				data-flx="soundboard.button.toggle"
			>
				<MusicNotesIcon weight="fill" className={iconClassName} data-flx="soundboard.button.icon" />
			</button>
		</Popout>
	);
});
