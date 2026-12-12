/** Original, reproducible classroom exercises. Each set of givens is frozen at
 * build time; nothing is generated or sent to an AI service while playing. */
import {generateQuestions as mathematics} from './mathematics.mjs';
import {generateQuestions as sciences} from './sciences.mjs';
import {generateQuestions as languages} from './languages.mjs';
import {generateQuestions as society} from './society.mjs';
import {generateQuestions as bioIT} from './bio-it.mjs';
const packs=[['mathematics',mathematics],['sciences',sciences],['languages',languages],['society',society],['bio-it',bioIT]];
export function generateSchoolExpansion(){
  return packs.flatMap(([pack,generate])=>{
    const items=generate();
    if(items.length!==4000)throw new Error(`School expansion ${pack}: expected 4000 exercises, received ${items.length}`);
    const templates=new Map();
    return items.map(item=>{
      if(!item.id?.startsWith('sx-')||typeof item.templateKey!=='string'||!item.templateKey||item.basis!=='school'||item.reviewedAt!=='2026-12-12')throw new Error('Invalid expansion identity or metadata: '+item.id);
      templates.set(item.templateKey,(templates.get(item.templateKey)||0)+1);
      if(templates.get(item.templateKey)>150)throw new Error('An expansion exercise model exceeds its diversity cap: '+pack+':'+item.templateKey);
      return {...item,templateKey:'expansion:'+pack+':'+item.templateKey};
    });
  });
}
