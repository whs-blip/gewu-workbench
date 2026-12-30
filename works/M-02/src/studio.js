export async function softbox(T,r,scene){
 // Linear floating point lat-long radiance, convolved by Three PMREM
 const w=512,h=256,b=new Float32Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let u=i/w,v=j/h
  const panel=(cx,cy,sw,sh)=>Math.exp(-(((u-cx)/sw)**12+((v-cy)/sh)**12))
  const w1=panel(.25,.627,.095,.125)*4.3,w2=panel(.49,.62,.035,.127)*6,w3=panel(.805,.695,.093,.069)*7.5
  const sky=.047+.137*v*v
  b.set([sky+w1*.86+w2*.65+w3,sky+w1*.67+w2*.89+w3*.69,sky+w1*.51+w2+w3*.47,1],(j*w+i)*4)
 }
 const env=new T.DataTexture(b,w,h,T.RGBAFormat,T.FloatType)
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
 const p=new T.PMREMGenerator(r),target=p.fromEquirectangular(env)
 scene.environment=target.texture;scene.environmentIntensity=.40
 env.dispose()
 return ()=>{scene.environment=null;target.dispose();p.dispose()}
}
