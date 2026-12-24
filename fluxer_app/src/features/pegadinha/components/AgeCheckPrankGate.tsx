// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: monta a falsa verificação de idade só para "Adriano" (qualquer grafia), uma vez por conta.
// O componente pesado (câmera, segmentador, bruxa) só é baixado quando o nome bate.

import {shouldShowAgeCheck} from '@app/features/pegadinha/state/AgeCheckPrank';
import {createNamedLoadableComponent} from '@app/features/platform/components/loadable/LoadableComponent';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useState} from 'react';

const LazyAgeCheckPrank = createNamedLoadableComponent<{userId: string; onClose: () => void}>({
	displayName: 'AgeCheckPrank',
	load: async () => (await import('@app/features/pegadinha/components/AgeCheckPrank')).AgeCheckPrank,
});

export const AgeCheckPrankGate: React.FC = observer(() => {
	const [closedFor, setClosedFor] = useState<string | null>(null);
	const {show, userId} = shouldShowAgeCheck();
	if (!show || userId == null || closedFor === userId) {
		return null;
	}
	return <LazyAgeCheckPrank userId={userId} onClose={() => setClosedFor(userId)} />;
});
