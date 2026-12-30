#define HOST_TEST
#include "../firmware/houxi/houxi.ino"
#include <cstdio>
int main(){
 for(int i=0;i<6400;i++){
   if(i==3700){organic=true; handCm=34;}
   if(i==5350){withCap=false;requestStart=true;}
   if(i==5700){withCap=true;requestStart=true;handCm=78;}
   if(i==5800){one=true;handCm=50;}
   advanceFu(playFu());
   std::printf("%d %d %.17g %.17g %d %d %.17g %d\n",tickNo,modeNo,angleFu,brightness,beatCount,int(drive),rangeCm,resetCount);
 }
}
