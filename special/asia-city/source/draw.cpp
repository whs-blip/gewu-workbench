#include <cstdio>
#include <cmath>
#include <cstring>
#include <cstdlib>
#include <string>
#include <fstream>
#include <iterator>
#include <vector>
using namespace std;
using D=void*;using U=unsigned;using C=const char*;using I=int;
extern "C"{
void glGenRenderbuffers(I,U*);void glBindRenderbuffer(U,U);void glRenderbufferStorageMultisample(U,I,U,I,I);void glFramebufferRenderbuffer(U,U,U,U);
void glBlitFramebuffer(I,I,I,I,I,I,I,I,U,U);
D eglGetDisplay(D);U eglInitialize(D,I*,I*);U eglGetError();U eglBindAPI(U);U eglChooseConfig(D,I*,D*,I,I*);
D eglCreatePbufferSurface(D,D,I*);D eglCreateContext(D,D,D,I*);U eglMakeCurrent(D,D,D,D);
C glGetString(U);U glCreateShader(U);U glCreateProgram();void glShaderSource(U,I,const char**,I*);void glCompileShader(U);
void glGetShaderiv(U,U,I*);void glGetShaderInfoLog(U,I,I*,char*);void glAttachShader(U,U);void glLinkProgram(U);void glGetProgramiv(U,U,I*);void glGetProgramInfoLog(U,I,I*,char*);void glUseProgram(U);I glGetUniformLocation(U,C);void glUniform1i(I,I);void glUniform4fv(I,I,const float*);void glGenBuffers(I,U*);void glBindBuffer(U,U);void glBufferData(U,long,D,U);void glEnableVertexAttribArray(U);void glVertexAttribPointer(U,I,U,unsigned char,I,D);
void glGenTextures(I,U*);void glActiveTexture(U);void glBindTexture(U,U);void glTexParameteri(U,U,I);void glTexStorage3D(U,I,U,I,I,I);void glTexSubImage3D(U,I,I,I,I,I,I,I,U,U,D);void glGenerateMipmap(U);void glTexStorage2D(U,I,U,I,I);void glGenFramebuffers(I,U*);void glBindFramebuffer(U,U);void glFramebufferTexture2D(U,U,U,U,I);void glDrawBuffers(I,const U*);void glReadBuffer(U);U glCheckFramebufferStatus(U);void glEnable(U);void glClearColor(float,float,float,float);void glViewport(I,I,I,I);void glClear(U);void glDrawArrays(U,I,I);U glGetError();void glReadPixels(I,I,I,I,U,U,D);
}
void test(I ok,C err){if(!ok){fprintf(stderr,"%s, EGL %x, GL %x\n",err,eglGetError(),glGetError());exit(5);}}
void glok(){I e=glGetError();if(e){fprintf(stderr,"GL %x\n",e);exit(3);}}
U program(C vs,C fs){
 U p=glCreateProgram();char err[4000]={0};I ok;
 for(C file:{vs,fs}){
  ifstream in(file);test(in.good(),file);string ss((istreambuf_iterator<char>(in)),{});C code=ss.c_str();
  U sh=glCreateShader(file==vs?0x8B31:0x8B30);glShaderSource(sh,1,&code,nullptr);glCompileShader(sh);glGetShaderiv(sh,0x8B81,&ok);if(!ok){glGetShaderInfoLog(sh,3900,nullptr,err);test(0,err);}glAttachShader(p,sh);
 }
 glLinkProgram(p);glGetProgramiv(p,0x8B82,&ok);if(!ok){glGetProgramInfoLog(p,3900,nullptr,err);test(0,err);}
 glUseProgram(p);glUniform1i(glGetUniformLocation(p,"art"),0);glUniform1i(glGetUniformLocation(p,"sm"),1);glok();return p;
}
U tex(U slot,U type,U minf,U mag){
 U a;glGenTextures(1,&a);glActiveTexture(0x84C0+slot);glBindTexture(type,a);
 glTexParameteri(type,0x2801,minf);glTexParameteri(type,0x2800,mag);glTexParameteri(type,0x2802,0x812F);glTexParameteri(type,0x2803,0x812F);return a;
}
int main(int argc,char**argv){
 I W=atoi(argv[1]),H=W*9/16,n;
 D display=eglGetDisplay(nullptr),config;test(eglInitialize(display,nullptr,nullptr),"initialize");test(eglBindAPI(0x30A0),"binding");
 I cf[]={0x3033,1,0x3040,64,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038};
 test(eglChooseConfig(display,cf,&config,1,&n)&&n,"config");
 I sz[]={0x3057,W,0x3056,H,0x3038},att[]={0x3098,3,0x3038};
 D surf=eglCreatePbufferSurface(display,config,sz),ctx=eglCreateContext(display,config,nullptr,att);
 test(eglMakeCurrent(display,surf,surf,ctx),"current");
 fprintf(stderr,"%s / %s\n",glGetString(0x1f01),glGetString(0x1f02));
 U dep=program("z.glsl","d.glsl"),rgb=program("v.glsl","f.glsl"),vbo,fb;
 const U A=0x8C1A,B=0x0DE1,F=0x8D40,S=1792,V=0x8892;
 glGenBuffers(1,&vbo);glBindBuffer(V,vbo);
 for(int i=0;i<2;i++){glEnableVertexAttribArray(i);glVertexAttribPointer(i,4,0x1406,0,32,(D)(i*16L));}
 tex(0,A,0x2703,0x2601);glTexStorage3D(A,10,0x8058,568,812,21);
 vector<unsigned char> data(568*812*4);
 for(int i=0;i<21;i++){
  ifstream in("tex"+to_string(i)+".bin",ios::binary);test(!!in.read((char*)data.data(),data.size()),"tex read");glTexSubImage3D(A,0,0,0,i,568,812,1,0x1908,0x1401,data.data());
 }
 glGenerateMipmap(A);glok();
 U shadow=tex(1,B,0x2600,0x2600);glTexStorage2D(B,1,0x81A6,S,S);
 glGenFramebuffers(1,&fb);glBindFramebuffer(F,fb);glFramebufferTexture2D(F,0x8D00,B,shadow,0);U none=0;glDrawBuffers(1,&none);glReadBuffer(0);
 test(glCheckFramebufferStatus(F)==0x8CD5,"framebuffer");glEnable(0x0B71);glClearColor(.99,.985,.97,1);
 I ud=glGetUniformLocation(dep,"U[0]"),ur=glGetUniformLocation(rgb,"U[0]");
 vector<float> mesh(4200000);vector<unsigned char> pix(W*H*4);
 I count=0;
U resolve;glGenFramebuffers(1,&resolve);glBindFramebuffer(F,resolve);U rgba=tex(2,B,0x2600,0x2600);glTexStorage2D(B,1,0x8058,W,H);glFramebufferTexture2D(F,0x8CE0,B,rgba,0);test(glCheckFramebufferStatus(F)==0x8CD5,"resolve");glActiveTexture(0x84c1);glok();
U msTarget,dpr,col;glGenFramebuffers(1,&msTarget);glBindFramebuffer(F,msTarget);glGenRenderbuffers(1,&dpr);glGenRenderbuffers(1,&col);glBindRenderbuffer(0x8D41,col);glRenderbufferStorageMultisample(0x8D41,4,0x8058,W,H);glFramebufferRenderbuffer(F,0x8CE0,0x8D41,col);glBindRenderbuffer(0x8D41,dpr);glRenderbufferStorageMultisample(0x8D41,4,0x81A6,W,H);glFramebufferRenderbuffer(F,0x8D00,0x8D41,dpr);test(glCheckFramebufferStatus(F)==0x8CD5,"MSAA");glok();
 while(fread(&n,4,1,stdin)==1){
   test(n>128&&n<=16800000&&fread(mesh.data(),1,n,stdin)==(U)n,"mesh");
   I nv=(n-128)/32;
   glBufferData(V,n-128,mesh.data()+32,0x88E0);
   glBindTexture(B,0);glBindFramebuffer(F,fb);glViewport(0,0,S,S);glClear(0x0100);
   glUseProgram(dep);glUniform4fv(ud,5,mesh.data());glDrawArrays(4,0,nv);
   glBindFramebuffer(F,msTarget);glBindTexture(B,shadow);glViewport(0,0,W,H);glClear(0x4100);
   glUseProgram(rgb);glUniform4fv(ur,7,mesh.data());glDrawArrays(4,0,nv);glok();
   glBindFramebuffer(0x8CA8,msTarget);glBindFramebuffer(0x8CA9,resolve);glBlitFramebuffer(0,0,W,H,0,0,W,H,0x4000,0x2600);glok();glBindFramebuffer(F,resolve);
   glReadPixels(0,0,W,H,0x1908,0x1401,pix.data());glok();
   if(fwrite(pix.data(),1,pix.size(),stdout)!=pix.size())return 2;
   if(++count%10==0)fprintf(stderr,"%d frames\n",count);
 }
 fprintf(stderr,"final count %d\n",count);
}
