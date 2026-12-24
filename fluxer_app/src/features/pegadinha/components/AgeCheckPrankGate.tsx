// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: monta a falsa verificação de idade só para "Adriano" (qualquer grafia), uma vez por conta.
// O componente pesado (câmera, segmentador, bruxa) só é baixado quando o nome bate.

import {shouldShowAgeCheck} from '@app/features/pegadinha/state/AgeCheckPrank';
import {createNamedLoadableComponent} from '@app/features/platform/components/loadable/LoadableComponent';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const LazyAgeCheckPrank = createNamedLoadableComponent<{userId: string; onClose: () => void}>({
	displayName: 'AgeCheckPrank',
	load: async () => (await import('@app/features/pegadinha/components/AgeCheckPrank')).AgeCheckPrank,
});

export const AgeCheckPrankGate: React.FC = observer(() => {
	const {show, userId} = shouldShowAgeCheck();
	// depois de aberta, a tela fica montada até o usuário fechar: marcar "concluída" no meio
	// (início da bruxa) não pode desmontar o susto
	const [openFor, setOpenFor] = useState<string | null>(null);
	useEffect(() => {
		if (show && userId != null && openFor == null) setOpenFor(userId);
	}, [show, userId, openFor]);
	if (openFor == null || openFor !== userId) {
		return null;
	}
	return (
		<LazyAgeCheckPrank
			userId={openFor}
			onClose={() => setOpenFor('')}
			data-flx="pegadinha.age-check-prank-gate.lazy-age-check-prank"
		/>
	);
});
