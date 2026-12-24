// SPDX-License-Identifier: AGPL-3.0-or-later
// Fork RFBJ (PRD-001 F2): readable message from an API error, shown beside the edited control.

interface ApiErrorBody {
	message?: unknown;
	errors?: Array<{message?: unknown}>;
}

export function apiErrorMessage(error: unknown, fallback: string): string {
	const body = (error as {body?: unknown} | null)?.body;
	if (body && typeof body === 'object') {
		const {message, errors} = body as ApiErrorBody;
		const detail = Array.isArray(errors) ? errors.find((entry) => typeof entry?.message === 'string')?.message : null;
		if (typeof detail === 'string') return `${fallback} ${detail}`;
		if (typeof message === 'string' && message.length > 0) return `${fallback} ${message}`;
	}
	return fallback;
}
