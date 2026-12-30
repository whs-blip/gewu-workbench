// Keep the stock controller. The shared studio is sized for a tabletop bell.
import {OrbitControls as SharedOrbit} from '../../../vendor/addons/controls/OrbitControls.js';
export const orbits=new WeakMap();
export class OrbitControls extends SharedOrbit {
  constructor(camera,host){super(camera,host);orbits.set(host,this)}
  dispose(){orbits.delete(this.domElement);super.dispose()}
}
