import { randomBytes } from 'node:crypto';
import { locale } from '@tickwise/core';

/** Page de la webview : aucun script ni style en ligne, aucune requête possible. */
export function page({ script, style, source, full }: { script: string; style: string; source: string; full: boolean }): string {
  const nonce = randomBytes(18).toString('base64url');
  return `<!DOCTYPE html>
<html lang="${locale()}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${source}; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${style}">
<title>Tickwise</title>
</head>
<body class="${full ? 'full' : 'side'}">
<main id="app"></main>
<p id="live" role="status" aria-live="polite" class="hidden-text"></p>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
}
