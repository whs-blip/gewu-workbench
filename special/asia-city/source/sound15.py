import subprocess as sp
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
R=48000; S=15*R
rng=np.random.default_rng(243)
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
# paper room
t=np.arange(S)/R
for k,pan in enumerate([-.8,.8]):
 a=noise(S,37,105)*.0075+noise(S,214,830)*.0025+noise(S,1020,4630)*.0007
 add(0,a*(1+.18*np.sin(1.9*t+3*k)),1,pan,.15,.46)
# letter lock and return
take(2,.04,1.32,.0,.57,lambda x:.74-1.4*x,.97,.11,.22)
air(.04,1.62,.032,-.66,.67,72,810)
for j in range(8):
 u=.56+.138*j+.023*np.sin(j*3.4)
 touch(u,.068+.035*(j%2),-.63+1.24*j/7)
 hit(u,133-7.3*j,.061,-.68+j*.19,.25)
take(2,3.37,4.11,1.597,.53,.08,.94,.019,.17)
hit(1.673,52,.18)
take(0,3.38,4.13,1.746,.36,.12,1.32,.026,.28,False,(495,12400))
take(2,5.33,6.66,2.49,.44,-.36,.81,.38,.18,True)
air(2.6,1.29,.035,.63,-.57,145,2220)
# portal separation
for i in range(10):
 touch(3.22+.063*i-.0028*i**2,.12*(1-i/17),-.82+.168*i)
take(0,.72,2.7,3.46,.43,lambda x:.5-.92*x,1.37,.09,.46)
hit(3.79,57,.18)
air(3.46,2.18,.068,-.38,.36,63,947)
take(2,6.12,7.98,4.182,.65,lambda x:-.15+.8*x,.81,.17,.48)
hit(4.89,45,.28,.016,.96)
# orbital creases: different distance, speed and position
for i in range(16):
 at=4.418+.312*i-.00252*i*i+.03*rng.random()
 p=(-1)**i*rng.uniform(.2,.81)
 speed=rng.uniform(.83,1.61)
 air(at-.18,.49/speed,.012+.007*(i%3),p,-p*.31,133,2630)
 if i%2==1: take(2,4.15,4.62,at-.2,.29,p,speed,attack=.05,release=.1,rev=i%3==0)
 touch(at,.042,p)
take(1,1.5,4.8,5.87,.24,.08,.86,.3,.6,False,(93,3600))
air(6.51,1.38,.052,.81,-.76,113,1410)
take(2,1.52,2.92,7.56,.62,lambda x:-.62+.57*x,1.07,.21,.36)
air(7.89,1.24,.036,-.65,.54,84,1560)
take(2,.48,1.45,8.70,.49,.61,.75,.18,.23)
take(2,2.23,2.82,9.36,.44,-.64,.89,.1,.22)
hit(9.66,58,.185,.05)
touch(10.057,.059,-.14)
# poster tension, hoof plants, through paper
take(0,.3,1.93,9.8,.60,lambda x:.16-.5*x,1.45,.3,.066)
take(0,1.92,3.27,10.88,.48,.2,1.37,.045,.125)
take(0,3.22,4.18,11.179,.7,-.15,1.01,.045,.22)
hit(11.298,56,.137,-.14)
for j in range(37):
 u=10.85+.99*rng.random()
 touch(u,rng.uniform(.019,.068),rng.uniform(-.85,.84))
air(11.36,.97,.047,-.14,.66)
take(0,4.16,4.93,12.08,.78,.13,.91,.06,.16)
hit(12.36,58,.21,.093)
take(0,5,5.95,13.06,.83,-.24,1.0,.023,.17)
hit(13.197,47,.24,-.25)
take(0,6.33,7.85,13.37,.54,-.35,1.43,.13,.27)
air(13.74,1.13,.092,.72,-.73,77,1869)
take(1,.10,1.16,14.32,.54,.02,.85,.086,.22)
# room early reflections
wet=np.zeros_like(out)
for c in range(2):
 u=np.arange(int(.71*R))/R
 ir=noise(len(u),140,6900)*np.exp(-8.6*u)*fade((u-.014)/.012)
 ir/=np.linalg.norm(ir)
 for t0,g in [(.021,.28),(.045,.24),(.092,.18)]:ir[int(t0*R)+c*48]+=g
 wet[:,c]=signal.fftconvolve(out[:,c]*.55+out[:,1-c]*.45,ir)[:S]
s=filt(out+.195*wet,27,18600)
s=np.tanh(s*1.57)*.935
s*=fade((S-np.arange(S))/(R*.153))[:,None]
print('dBpk',20*np.log10(np.max(abs(s))),'rms',20*np.log10(np.mean(s*s)**.5))
write('first.wav',R,np.rint(32767*s).astype(np.int16))
