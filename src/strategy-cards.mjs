import {initCards,stepCards} from './cards.mjs';
import * as first from './cards-v1.mjs';
import * as second from './cards-v2.mjs';
import * as third from './cards-v3.mjs';
import {strategyRules} from './strategy-record.mjs';

const initializers={'glimmer-1':first.initCards,'glimmer-2':second.initCards,'glimmer-3':third.initCards};
const steps={1:first.stepCards,2:second.stepCards,3:third.stepCards};

export const {beginStrategy,advanceStrategy,sealStrategy,replayStrategy}=strategyRules('cards','glimmer-4',3000,
 (seed,configs,format)=>(initializers[format]||initCards)(seed,configs||undefined),
 (state,actor,action)=>(steps[state.version]||stepCards)(state,actor,action,{trace:true}));
