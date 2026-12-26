// node pack.mjs in.glb out.glb   prune, weld, meshopt
import { createRequire } from 'node:module'; const R = createRequire('/root/bt/webtools/x.js'); import { pathToFileURL } from 'node:url'; const I = async n => import(pathToFileURL(R.resolve(n)).href);
const { NodeIO } = await I('@gltf-transform/core'), { ALL_EXTENSIONS } = await I('@gltf-transform/extensions'), F = await I('@gltf-transform/functions'), M = await I('meshoptimizer');
await M.MeshoptEncoder.ready; await M.MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': M.MeshoptEncoder, 'meshopt.decoder': M.MeshoptDecoder });
const [, , a, b] = process.argv, d = await io.read(a);
for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const k = p.getAttribute('_PLK'); if (k) { const x = k.getArray(); let u = 0; for (let i = 0; i < x.length && !u; i++) u = Math.abs(x[i]) > 1e-5; if (!u) p.setAttribute('_PLK', null); } }
await d.transform(F.weld(), F.prune({ keepAttributes: true }), F.meshopt({ encoder: M.MeshoptEncoder, level: 'high', quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 14, quantizeColor: 8, quantizeGeneric: 14 })); await io.write(b, d);
for (const m of d.getRoot().listMeshes()) console.log(m.getName(), m.listPrimitives().map(p => p.listSemantics().map(s => s+':'+p.getAttribute(s).getComponentSize()+(p.getAttribute(s).getNormalized() ? 'n' : '')).join(' ')+' v'+p.getAttribute('POSITION').getCount()).join('|'));
