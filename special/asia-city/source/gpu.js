function gpu(cv,images){
 const gl=cv.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'})
 if(!gl)throw Error('无 WebGL2')
 function program(a,b){
  let P=gl.createProgram()
  for(let [type,code] of [[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){
   let sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(P,sh);gl.deleteShader(sh)
  }
  gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(P))
  gl.useProgram(P);gl.uniform1i(gl.getUniformLocation(P,'art'),0);gl.uniform1i(gl.getUniformLocation(P,'sm'),1)
  return [P,gl.getUniformLocation(P,'U[0]')]
 }
 let depth=program(z,d),color=program(v,f),buf=gl.createBuffer(),A=gl.TEXTURE_2D_ARRAY,B=gl.TEXTURE_2D,F=gl.FRAMEBUFFER
 gl.bindBuffer(gl.ARRAY_BUFFER,buf)
 for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16)}
 function tex(unit,k,filter,mag){
  let a=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(k,a)
  gl.texParameteri(k,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(k,gl.TEXTURE_MAG_FILTER,mag)
  gl.texParameteri(k,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(k,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return a
 }
 const S=innerWidth<850?1024:1792
 tex(0,A,gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR)
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
 gl.texStorage3D(A,10,gl.RGBA8,568,812,images.length)
 images.forEach((img,i)=>gl.texSubImage3D(A,0,0,0,i,568,812,1,gl.RGBA,gl.UNSIGNED_BYTE,img))
 gl.generateMipmap(A)
 const shadow=tex(1,B,gl.NEAREST,gl.NEAREST)
 gl.texStorage2D(B,1,gl.DEPTH_COMPONENT24,S,S)
 const fb=gl.createFramebuffer()
 gl.bindFramebuffer(F,fb);gl.framebufferTexture2D(F,gl.DEPTH_ATTACHMENT,B,shadow,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('设备不支持深度阴影。')
 gl.enable(gl.DEPTH_TEST);gl.clearColor(.99,.985,.97,1)
 return function draw(cur,tm,offX,offY,pin){
  let arr=scene(cur,tm,cv.width,cv.height,offX,offY,pin),U8=arr.subarray(0,32),n=(arr.length-32)/8
  gl.bufferData(gl.ARRAY_BUFFER,arr.subarray(32),gl.STREAM_DRAW)
  gl.bindTexture(B,null);gl.bindFramebuffer(F,fb);gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.useProgram(depth[0]);gl.uniform4fv(depth[1],U8.subarray(0,20));gl.drawArrays(gl.TRIANGLES,0,n)
  gl.bindFramebuffer(F,null);gl.bindTexture(B,shadow);gl.viewport(0,0,cv.width,cv.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.useProgram(color[0]);gl.uniform4fv(color[1],U8.subarray(0,28));gl.drawArrays(gl.TRIANGLES,0,n)
 if(gl.getError()!==gl.NO_ERROR)throw Error('无法绘制')
 }
}
