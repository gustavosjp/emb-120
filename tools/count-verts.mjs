// Vertices and triangles of compiled or source models: node tools/count-verts.mjs <gltf...>
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) { const g = JSON.parse(readFileSync(f, 'utf8')); let v = 0, t = 0, p = 0;
  for (const m of g.meshes) { const seen = new Set(); for (const q of m.primitives) { const x = q.extras?.ASOBO_primitive; p++; t += x?.PrimitiveCount ?? g.accessors[q.indices].count / 3;
    if (!seen.has(q.attributes.POSITION)) { seen.add(q.attributes.POSITION); v += g.accessors[q.attributes.POSITION].count; } } }
  console.log(f.split('/').pop(), 'vertices', v, 'triangles', t, 'primitives', p, 'nodes', g.nodes.length, 'materials', g.materials?.length); }
