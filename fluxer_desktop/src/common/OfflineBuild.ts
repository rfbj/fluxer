// SPDX-License-Identifier: AGPL-3.0-or-later

export const IS_OFFLINE_BUILD = process.env.FLUXER_OFFLINE === '1';

// RFBJ fork: a build distro (FLUXER_OFFLINE=1) mantém pasta de dados e entrada de desktop
// próprias, mas, construída com FLUXER_MODULES=1, recebe atualizações do feed do fork
// (ShellDownloadFormats.ts) em vez de ficar congelada.
export const ARE_UPDATES_DISABLED = IS_OFFLINE_BUILD && process.env.FLUXER_MODULES !== '1';
