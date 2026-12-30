// 候息 · ESP32-C3 / Arduino-ESP32 3.x or 2.x. Self-contained serial demo.
// No cloud, no physical range module required. A6 denotes an actuator, not a GPIO.
#ifndef HOST_TEST
#include <Arduino.h>
#include <Wire.h>
#include <esp_arduino_version.h>
#endif
#include <math.h>
#include <stdint.h>
const int SDA_PIN=6, SCL_PIN=7, LED_PIN=4, SERVO_PIN=5, LED_HZ=4000;
const double TAU_FU=6.283185307179586;
int tickNo=0,modeNo=0,enteredAt=0,nearTicks=0,awayTicks=0,lastBeat=-100000,beatCount=0;
int bumps[4]={},nBumps=0,guardEnd=0,resetEnd=0,resetCount=0;
uint32_t seedFu=1503;
double handCm=78,rangeCm=78,angleFu=0,speedFu=0,brightness=.04,hourFu=7.5;
bool active=false,lockedFu=false,one=false,organic=false,quiet=false,drive=false,automatic=true;
bool withCap=true,requestStart=false;
double gradFu(int i){
 uint32_t n=uint32_t(i+1917)*1664525u+1013904223u;n=(n^(n>>11))*2246822519u;
 return (n&1?1:-1)*(.45+.55*((n>>9)%1000)/999.);
}
double noiseFu(double x){
 int a=int(floor(x));double u=x-a,t=u*u*u*(u*(u*6-15)+10);
 return (1-t)*gradFu(a)*u+t*gradFu(a+1)*(u-1);
}
double rhythm(int age){
 double p=age/672.,w=TAU_FU*p;
 if(organic)return fmin(.97,fmax(.05,.48+.31*sin(w+.74*noiseFu(p*1.39))+.37*noiseFu(p*1.07+8.8)+.15*noiseFu(p*2.33+4.12)));
 return .5+.33*sin(w)+.094*sin(w*sqrt(2.)+.53)+.069*sin(w*(1+sqrt(5.))/2+1.61);
}
void goFu(int m){modeNo=m;enteredAt=tickNo;}
void advanceFu(bool bump){
 ++tickNo;
 quiet=hourFu>=21||(hourFu>=11.5&&hourFu<14.5);
 if((tickNo-1)%4==0){seedFu=seedFu*1664525u+1013904223u;rangeCm=handCm+(seedFu/4294967296.-.5)*5;}
 nearTicks=rangeCm<=45?nearTicks+1:0;awayTicks=rangeCm>=60?awayTicks+1:0;
 if(nearTicks>=36)active=true;
 if(awayTicks>=300)active=false;
 int k=0;
 for(int i=0;i<nBumps;i++)if(tickNo-bumps[i]<1200)bumps[k++]=bumps[i];
 nBumps=k;
 if(bump&&modeNo!=3&&tickNo>=resetEnd&&nBumps<4)bumps[nBumps++]=tickNo;
 int prev=modeNo;
 if(modeNo==3){
  if(tickNo>=guardEnd){goFu(0);active=false;nearTicks=awayTicks=0;lockedFu=rangeCm<60;}
 }else if(nBumps>=4){goFu(3);nBumps=0;guardEnd=tickNo+1440;}
 else if(tickNo>=resetEnd){
  if(lockedFu&&rangeCm>=60)lockedFu=false;
  bool seeing=!lockedFu&&(one?rangeCm<=50:active);
  if(!seeing&&modeNo)goFu(0);
  else if(seeing&&modeNo==0)goFu(1);
  else if(modeNo==1&&tickNo-enteredAt>=720)goFu(2);
 }
 if((requestStart||(modeNo==1&&prev==0))&&modeNo!=3&&!quiet){
  double v5=5-.78*2.2*(1-exp(-300./(2.2*(withCap?492:22))));
  if(v5-1<2.7){resetCount++;resetEnd=tickNo+150;lockedFu=true;goFu(0);active=false;nearTicks=awayTicks=0;}
 }
 requestStart=false;
 int age=tickNo-enteredAt;
 double w=rhythm(age);
 bool touch=quiet&&(modeNo==1||modeNo==2);
 if(touch&&(age==0||tickNo-lastBeat>=240)){lastBeat=tickNo;beatCount++;}
 brightness=tickNo<resetEnd?0:modeNo==3?.15:modeNo==0?.04:touch?.065:modeNo==1?.58+.28*exp(-age/110.):.15+.65*w;
 double goal=touch||modeNo==0||modeNo==3?0:modeNo==1?(age<76?13.8:0):1.22+.93*w;
 double om=TAU_FU*1.8;
 speedFu+=(om*om*(goal-angleFu)-2*.78*om*speedFu)/120;
 angleFu+=speedFu/120;
 if(!goal&&fabs(angleFu)<.01&&fabs(speedFu)<.08)angleFu=speedFu=0;
 drive=!quiet&&tickNo>=resetEnd&&(angleFu!=0||goal!=0);
}
bool playFu(){
 if(tickNo==60)handCm=34;
 if(tickNo==990)hourFu=12;
 if(tickNo==1350)hourFu=17.7;
 if(tickNo==1650)hourFu=23;
 if(tickNo==1990)hourFu=7;
 if(tickNo==3280)handCm=78;
 return tickNo==2050||tickNo==2092||tickNo==2134||tickNo==2176;
}
#ifndef HOST_TEST
uint32_t lastMicros;
uint32_t debtFu=0;
int queued=0;
void setup(){
 Serial.begin(115200);Wire.begin(SDA_PIN,SCL_PIN);
#if ESP_ARDUINO_VERSION_MAJOR >= 3
 ledcAttachChannel(LED_PIN,LED_HZ,10,0);
 ledcAttachChannel(SERVO_PIN,50,14,2);
#else
 ledcSetup(0,LED_HZ,10);ledcAttachPin(LED_PIN,0);
 ledcSetup(2,50,14);ledcAttachPin(SERVO_PIN,2);
#endif
 Serial.println("M0-M3 demo  n near / f far / h edge / b shake / p perlin / d noon / x night / m morning / s threshold / c capacitor");
 lastMicros=micros();
}
void loop(){
 while(Serial.available()){
  char c=Serial.read();if(c=='\n'||c=='\r')continue;automatic=false;
  if(c=='n')handCm=34;if(c=='f')handCm=78;if(c=='h')handCm=50;if(c=='b')queued++;
  if(c=='p')organic=!organic;if(c=='d')hourFu=12;if(c=='x')hourFu=23;if(c=='m')hourFu=7.5;
  if(c=='s')one=!one;if(c=='c'){withCap=!withCap;requestStart=true;}
 }
 uint32_t now=micros();debtFu+=(now-lastMicros)*120u;lastMicros=now;
 while(debtFu>=1000000u){
  debtFu-=1000000u;
  bool tap=automatic?playFu():queued>0;if(queued>0)queued--;
  int old=modeNo,oldResets=resetCount;
  advanceFu(tap);
  uint32_t led=uint32_t(brightness*1023+.5);
  uint32_t servo=drive?uint32_t((1500+angleFu*10)*16384./20000.+.5):0;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWrite(LED_PIN,led);ledcWrite(SERVO_PIN,servo);
#else
  ledcWrite(0,led);ledcWrite(2,servo);
#endif
  if(oldResets!=resetCount)Serial.println("SIM: brownout, waiting for release");
  if(lastBeat==tickNo)Serial.println("A6: tap (silent event)");
  if(old!=modeNo||tickNo%120==0)Serial.printf("t=%d M%d %.1fcm LED=%u servo=%u\n",tickNo,modeNo,rangeCm,led,servo);
 }
 delay(1);
}
#endif
