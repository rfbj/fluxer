// SPDX-License-Identifier: AGPL-3.0-or-later
// RFBJ fork: reconhece "Adriano" em qualquer grafia (acentos, leet, letras repetidas, separadores).

const LEET: Readonly<Record<string, string>> = {
	'4': 'a',
	'@': 'a',
	'^': 'a',
	'8': 'b',
	'1': 'i',
	'!': 'i',
	'|': 'i',
	l: 'i',
	y: 'i',
	'0': 'o',
	'3': 'e',
	'5': 's',
	'7': 't',
};

export function normalizeName(raw: string): string {
	const base = raw.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
	let mapped = '';
	for (const char of base) {
		mapped += LEET[char] ?? char;
	}
	const lettersOnly = mapped.replace(/[^a-z]/g, '');
	return lettersOnly.replace(/(.)\1+/g, '$1');
}

/** Verdadeiro para Adriano/Adryano/4dr1@no/ADRIANOOO/Adriano_Silva; falso para Adriana/Adriane. */
export function isAdrianoName(raw: string | null | undefined): boolean {
	if (raw == null || raw.length === 0) {
		return false;
	}
	const name = normalizeName(raw);
	if (name.includes('adriano')) {
		return true;
	}
	// "Adrian"/"Adryan" também valem; Adriana e Adriane são outros nomes
	return /adrian(?![ae])/.test(name);
}

export function anyAdrianoName(names: ReadonlyArray<string | null | undefined>): boolean {
	return names.some(isAdrianoName);
}
