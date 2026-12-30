import * as T from 'three';
const {cos,sin,min,max,sqrt,PI}=Math;
export function bindWalker(actor){
 const get=name=>{
  const node=actor.getObjectByName(name);
  if(!node)throw Error('未找到行者关节 '+name);
  return node
 };
 const body=get('Pelvis'),spine=get('Torso'),head=get('Cowl'),cloak=get('Mantle');
 const chain=['Right','Left'].map(n=>['Hip','Knee','Ankle','Shoulder','Elbow'].map(k=>get(k+n)));
 const grip=get('Grip'),pivot=get('Pendulum'),wick=get('LampWick'),inv=new T.Quaternion(),q=new T.Quaternion();
 const scratch=new T.Vector3();
 function update(s){
   const t=s.tick/120,speed=Math.hypot(s.vx,s.vz),run=min(1,speed/3.35),phase=s.walk*2*PI/1.13;
   const air=s.grounded?0:Math.min(1,.55+Math.abs(s.vy)*.12),land=s.land;
   actor.position.set(s.x,s.y,s.z);actor.rotation.y=s.yaw;
   const lift=air*(.022+.013*min(1,s.vy*.22));
   body.position.y=.635-.047*run-.035*run*cos(phase)**2-.077*land+.0028*sin(t*2.85)+lift;
   body.rotation.y=-.117*run*cos(phase);
   spine.rotation.set(.11*run+.156*land-.073*air+.013*sin(t*2.85),.21*run*cos(phase),.046*run*sin(phase));
   spine.scale.set(1+.055*land,1-.09*land+.034*air,1+.048*land);
   head.rotation.set(-.058*run+.085*land+.018*sin(t*2.85),.105*sin(t*.61)-spine.rotation.y,0);
   cloak.rotation.x=.08+.16*run+.24*air+.036*cos(phase*2)*run+.019*sin(t*3.47);
   cloak.rotation.z=.06*sin(phase)*run+.036*sin(t*1.95);
   for(const [j,limb] of chain.entries()){
    const [hip,knee,foot,arm,elbow]=limb,sign=j?1:-1;
    const stride=phase+PI*j,dx=cos(stride)*.227*run;
    const recover=max(0,sin(stride))*run;
    // Analytic sagittal two-link IK. The planted half of the gait stays on the local floor.
    const sole=.084+recover*.125;
    const d=Math.min(.55499,Math.hypot(dx,body.position.y-sole));
    const joint=Math.acos((d*d-.285**2-.27**2)/(2*.285*.27));
    const thigh=-Math.atan2(dx,body.position.y-sole)-Math.atan2(.27*sin(joint),.285+.27*cos(joint));
    hip.rotation.x=thigh*(1-air)+air*(j?-.94:.14);
    knee.rotation.x=joint*(1-air)+air*(j?.88:1.04);
    foot.rotation.x=-(hip.rotation.x+knee.rotation.x)*.96+.23*recover+.18*air;
    arm.rotation.z=sign*(.17+(j?.51:.26)*air+(j?0:.21));
    arm.rotation.x=(j?.11:-.095)+run*cos(stride)*(j?.56:.18)+(j?.73:-.28)*air;
    elbow.rotation.x=(j?-.33:-.92)-.25*run+.041*cos(t*2.85)
   }
   actor.updateMatrixWorld(true);
   // Cancel the parent's orientation before applying the physical swing about the local wrist.
   grip.getWorldQuaternion(inv).invert();
   q.setFromEuler(new T.Euler(-s.theta,s.yaw,0,'YXZ'));
   pivot.quaternion.copy(inv.multiply(q));pivot.updateMatrixWorld(true);
 }
 return {update,pivot,wick,lightPosition(v){return wick.localToWorld(v.set(0,-.195,0))},
   pin(){return grip.getWorldPosition(scratch).toArray()}}
}
