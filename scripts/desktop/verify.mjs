import {inventory} from './content.mjs';
import {layout, options} from './paths.mjs';
import {report,verify} from './release.mjs';

const {fixture,input,output,platforms} = options();
const files = inventory(input,fixture);
for (const platform of platforms) report(await verify(layout(output,platform),files,fixture));
