import path from 'node:path';
export default { base: './', resolve: { alias: [{ find: /^three$/, replacement: path.resolve('node_modules/three/build/three.module.js') }] }, build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 }, server: { fs: { allow: ['..'] } } };
