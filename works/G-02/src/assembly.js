import * as T from '../../../vendor/three/three.module.js';
import {gallery} from './stairs.js';
import {hoist} from './hoist.js';
import {makeLevel} from './level.js';
import defs from '../KNOBS.json' with {type:'json'};
import {relic} from './relic.js';
export function assembly(m){
 const root=new T.Group();root.name='Passages';root.userData.label='廊阶与青铜机构';
 const L=makeLevel(Object.fromEntries(Object.entries(defs).map(([k,d])=>[k,d.default])));
 const flight=gallery(root,m),bridge=hoist(root,m),shrine=relic(root,m);
 flight.make(L);bridge.setup(L);bridge.onStep(0);root.updateMatrixWorld(true);
 return {root,flight,bridge,shrine}
}
