import fs from 'node:fs';
const input = Object.fromEntries(['sirocco', 'halcyon', 'understack', 'warden', 'lastdoor'].filter(k => fs.existsSync(`${k}/main.js`)).map(k => [k, `${k}/index.html`]));
export default { base: './', build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000, copyPublicDir: true, rollupOptions: { input } } };
