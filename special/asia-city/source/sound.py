import subprocess as sp
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
R=48000; S=35*R
rng=np.random.default_rng(3401)
out=np.zeros((S,2),np.float64)
src=[np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-i','../art/SOUND'+str(k)+'.mp3','-ac','2','-f','f32le','-']),np.float32).reshape(-1,2) for k in range(3)]
def filt(a,l,h):
 return signal.sosfilt(signal.butter(2,[l,h],fs=R,btype='bandpass',output='sos'),a,axis=0)
def noise(n,l,h):
 s=filt(rng.normal(size=n),l,h)
 return s/np.std(s)
def fade(k):
 return np.sin(np.pi*.5*np.clip(k,0,1))**2
def add(at,s,gain=1,p=0,attack=.002,release=.016):
 start=round(at*R);n=min(S-start,len(s));t=np.arange(n)/R
 pan=p(t/(n/R)) if callable(p) else t*0+p
 amp=np.array([np.sqrt(1-pan),np.sqrt(1+pan)]).T
 x=np.array(s[:n])
 if x.ndim==1:x=x[:,None]
 out[start:start+n]+=x*amp*gain*(fade(t/attack)*fade((n/R-t)/release))[:,None]
def take(idx,s0,s1,t,gain=1,p=0,tempo=1,attack=.04,release=.09,rev=False,band=None):
 a=src[idx][round(R*s0):round(R*s1)]
 if rev:a=a[::-1]
 if tempo!=1:a=signal.resample(a,round(len(a)/tempo),axis=0)
 if band:a=filt(a,*band)
 add(t,a,gain,p,attack,release)
def hit(at,base,amt,pan=0,chunk=.65):
 t=np.arange(round(chunk*R))/R
 phase=2*np.pi*(base*t+base*.018*(1-np.exp(-130*t)))
 b=np.sin(phase)*np.exp(-9*t)+.21*np.sin(phase*2.15+.16)*np.exp(-17*t)+.105*noise(len(t),120,620)*np.exp(-24*t)
 b+=.1*noise(len(t),800,6500)*np.exp(-104*t)
 add(at,b,amt,pan,attack=.001)
def touch(at,vol,p,d=.16):
 t=np.arange(round(d*R))/R
 b=noise(len(t),320,3850)*np.exp(-55*t)*.63+.34*noise(len(t),6700,14400)*np.exp(-99*t)+.53*np.sin(2230*t)*np.exp(-71*t)
 add(at,b,vol,p,attack=.0005,release=.006)
def air(at,d,vol,p1,p2,f1=90,f2=2600):
 n=int(d*R);x=np.arange(n)/n
 s=noise(n,f1,f2)*.5+noise(n,f1*.5,f1*1.65)*.64+noise(n,3000,9000)*.083
 s*=np.sin(np.pi*x)**2*(.32+.68*np.exp(-42*(x-.53)**2))
 add(at,s,vol,lambda r:p1+(p2-p1)*r)
# The original 15 seconds are printed once and the ambience leads into the extension.
from scipy.io.wavfile import read
def metal(at,p,v=1):
 t=np.arange(int(R*1.81))/R
 y=0
 f=rng.uniform(973,1074)
 for i,w in enumerate([1,1.013,1.776,2.73,3.7,5.38,6.23]):
  y=y+np.sin((2*np.pi*f*w)*t+.12*np.sin(19*t)+rng.random()*4)*np.exp(-(3.7+.64*i)*t)*(.59**i)
 y+=noise(len(t),2925,11200)*.56*np.exp(-191*t)
 add(at,y,v,p,.0008,.15)
def flap(at,p,vol,k=.39):
 t=np.arange(int(R*k))/R;x=t/k
 a=noise(len(t),120,677)+.32*noise(len(t),1450,4900)+.18*noise(len(t),4910,14800)
 y=.58*a*(np.sin(np.pi*x)**1.52)*(.39+.62*np.exp(-185*(x-.686)**2))
 y+=.65*np.sin(2*np.pi*(182*t+351*t*t))*np.exp(-186*(x-.75)**2)
 add(at,y,vol,p)
 touch(at+.816*k,vol*.74,p)
def crush(at,p,g):
 for i in range(9):
  t=np.arange(2304)/R
  b=noise(len(t),1380,11720)*np.exp(-121*t)+.61*noise(len(t),187,469)*np.exp(-149*t)
  add(at+rng.random()*.077,b,g*(.31+rng.random()),p,.00045,.018)
# The first few seconds are close, outdoors. Perspective moves through the file.
take(1,.11,8.93,14.27,.527,lambda x:-.31+.57*x,1.073,.61,.74)
for pan in [-.82,.78]:
 n=R*10;t=np.arange(n)/R
 gust=.69+.156*np.cos(1.48*t+.4*pan)+.19*np.sin(2.67*t+2.6*pan)
 a=.013*noise(n,37,101)+.006*noise(n,110,570)+.0028*noise(n,1500,5100)+.003*noise(n,510,585)
 add(14.44,a*gust,1,pan,.61,1.4)
air(15.03,2.34,.032,.57,-.62,108,1375)
air(16.35,1.35,.028,-.21,.46,153,2350)
take(0,3.4,4.18,16.58,.21,-.56,1.42,.034,.21,False,(620,15900))
for i in [2,3]:
 for j in range(1,12):
  at=15.5+(np.pi*.5+j*np.pi-i*.86)/4.16
  if at>20.57:continue
  # The swing in trip.js ends as cos(phase) crosses zero.
  pan=(-.19 if i==2 else .36)+(i-2.5)*1.05*fade((at-18.28)/2)
  near=fade((at-15.63)/4.11);g=(.084+.133*near)
  hit(at,87-35*near+rng.uniform(-3,3),g,pan,.39)
  crush(at+.017,pan,g*.083)
  t=np.arange(int(.27*R))/R
  add(at+.017,(noise(len(t),124,298)+.28*noise(len(t),1450,3810))*np.exp(-25*t),g*.53,pan)
  if j%2==0: metal(at+.115,pan,.027+near*.018)
  if j%3==1: metal(at+.213,pan,.018)
air(18.55,1.98,.03,-.44,.17,91,1691)
air(19.39,1.61,.064,.76,-.82,51,899)
take(0,4.84,5.78,19.71,.31,.52,.88,.095,.29,False,(70,1700))
# Peel the line off the vein. Open the letterpress sheet.
air(20.04,1.79,.037,-.37,.43,258,4797)
take(2,.03,3.19,20.33,.55,lambda x:.61-1.2*x,.946,.3,.45)
for i in range(3):
 at=21.16+.343*i
 flap(at,(-1)**i*.48,.043+.004*i,.55)
for i in range(10):
 at=21.84+.128*i+rng.uniform(0,.06)
 p=(1 if i%2 else -1)*(.12+i*.076)
 flap(at,p,.031+.023*rng.random(),.23+rng.random()*.33)
 hit(at+.21,rng.uniform(88,144),.061,p,.19)
air(21.08,2.06,.043,.49,-.58,44,660)
take(2,3.23,4.26,23.25,.571,.04,.96,.027,.21)
hit(23.678,48,.151,.09,.75)
metal(23.72,.39,.056)
take(1,3.31,4.18,23.78,.19,-.52,1.19,.05,.28,False,(316,13500))
# The crease opens in opposite directions. Reflections lengthen toward the nave.
take(2,4.2,6.21,24.35,.56,lambda x:-.15-.51*x,.89,.29,.24)
take(2,4.11,6.11,24.62,.43,lambda x:.08+.69*x,.95,.32,.15,True)
flap(25.18,.49,.056,.49);flap(25.42,-.64,.05,.57)
air(25.31,2.5,.049,-.53,.35,60,1028)
hit(26.549,44,.236,-.06,.82)
take(2,6.03,9.68,26.45,.49,.018,.759,.37,.45)
for j in range(14):
 at=27.18+j*.387+.056*np.sin(j*1.62)
 p=(-1)**j*rng.uniform(.31,.76)
 flap(at,p,.041*(1.-j/28),.33)
 air(at-.156,.527,.021,p*.4,p,173,1696)
 if not j%3: hit(at+.116,117,.053,p,.28)
for j in range(8):
 u=31.4+.126*j
 touch(u,.074-.005*j,-.64+1.28*j/7)
 hit(u,133-7.3*j,.06,-.64+1.28*j/7,.26)
take(2,3.25,4.13,32.414,.51,.025,.912,.06,.24)
take(0,3.38,4.13,32.714,.34,.09,1.32,.028,.29,False,(490,12400))
hit(32.783,47,.157,0,.83);metal(32.844,.13,.041)
for pan in [-.72,.72]:
 n=int(R*11.4)
 add(23.6,noise(n,48,160)*.011+noise(n,367,958)*.003,1,pan,.86,1.37)
wet=np.zeros_like(out)
for c in range(2):
 t=np.arange(int(R*2.4))/R
 ir=noise(len(t),109,5350)*np.exp(-3.22*t)*fade((t-.039)/.028)
 ir/=np.linalg.norm(ir)
 for u,f in [(.041,.36),(.061,.24),(.088,.15),(.131,.151)]:ir[round(u*R)+c*144]+=f
 wet[:,c]=signal.fftconvolve(out[:,0]*.5+out[:,1]*.5,ir)[:S]
s=filt(out+(.083+.31*fade((np.arange(S)/R-22)/4))[:,None]*wet,27,18900)
s=np.tanh(s*1.669)*.927
r,head=read('first.wav')
assert r==R and len(head)==15*R
s[:len(head)]+=head/32767.
s*=fade((S-np.arange(S))/(R*.33))[:,None]
print('dBpk',20*np.log10(np.max(abs(s))),'rms',20*np.log10(np.mean(s*s)**.5))
assert np.isfinite(s).all() and np.max(abs(s))<1
write('mix.wav',R,np.rint(32767*s).astype(np.int16))
