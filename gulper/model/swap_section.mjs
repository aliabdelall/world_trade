// node swap_section.mjs base.glb parts.glb out.glb : replace the sections found in parts.glb without re-baking the rest
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
const [a, b, out] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS), A = await io.read(a), B = await io.read(b); mergeDocuments(A, B);
const [sa, sb] = A.getRoot().listScenes(), ra = sa.listChildren()[0], rb = sb.listChildren()[0], kill = n => { n.listChildren().forEach(kill); n.dispose(); };
for (const neu of rb.listChildren()) { const old = ra.listChildren().find(n => n.getName() === neu.getName()); if (!old) throw Error('no section '+neu.getName()); kill(old); rb.removeChild(neu); ra.addChild(neu); console.log('replaced', neu.getName()); }
rb.dispose(); sb.dispose(); await A.transform(prune(), unpartition()); await io.write(out, A); console.log(ra.listChildren().length, 'sections');
