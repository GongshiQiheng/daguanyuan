import {readFileSync,writeFileSync} from 'node:fs';
import {splitOverview} from './split_overview.mjs';

const source='public/models/overview-fast.glb';
const {shell,accents,report}=splitOverview(readFileSync(source));
const parts={shell:'public/models/overview-shell-fast.glb',accents:'public/models/overview-fast-accents.glb'};
for(const [name,bytes] of Object.entries({shell,accents}))writeFileSync(parts[name],bytes);
writeFileSync('reports/acceptance/garden-streaming/overview.json',
 JSON.stringify({source,files:parts,...report},null,2)+'\n');
console.log('Overview delivery (Brotli):',report.parts.shell.brotliBytes,'+',report.parts.accents.brotliBytes);
