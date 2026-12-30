"""Decode the master, check video, compare optional previous 15s, test audio and stills."""
from pathlib import Path
import os,sys,json,subprocess as sp,hashlib,wave,re
import numpy as np
root=Path(__file__).resolve().parent.parent
movie=next((root/'film').glob('*35s.mp4'))
def run(*args):
 return sp.check_output(args)
probe=json.loads(run('ffprobe','-v','error','-show_streams','-show_chapters','-of','json',movie))
v,a=probe['streams'][:2]
assert (v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']))==(1920,1080,'30/1',1050)
assert (int(a['sample_rate']),a['channels'])==(48000,2) and float(a['duration'])==float(v['duration'])==35
assert len(probe['chapters'])==6
raw=run('ffmpeg','-v','error','-xerror','-i',movie,'-an','-vf','scale=224:126,format=gray','-fps_mode','passthrough','-f','rawvideo','-')
im=np.frombuffer(raw,np.uint8).reshape(-1,126,224)
assert len(im)==1050
sdev=im.std(axis=(1,2))
assert sdev.min()>1
delta=np.abs(np.diff(im.astype(np.int16),axis=0)).mean(axis=(1,2))
def head(path):
 return run('ffmpeg','-v','error','-xerror','-i',path,'-map','0:v','-frames:v','450','-f','hash','-hash','sha256','-').decode().strip().split('=')[1]
hash15=head(movie)
if len(sys.argv)>1:assert hash15==head(sys.argv[1])
with wave.open(str(next((root/'film').glob('*stereo.wav')))) as w:
 assert (w.getnframes(),w.getnchannels(),w.getframerate())==(35*48000,2,48000)
 pcm=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype(float)
 assert abs(pcm).max()<32767 and np.any(pcm[:,0]!=pcm[:,1])
blocks=sp.run(['ffmpeg','-hide_banner','-nostats','-i',movie,'-vn','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True,check=True).stderr.split('Summary:')[-1]
def field(name):return float(re.search(name+r':\s+([-0-9.]+)',blocks)[1])
assert field('Peak')<0
slist=sorted((root/'stills').glob('*.png'))
assert len(slist)==10
for file in slist:
 assert run('ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=s=x:p=0',file).strip()==b'1920x1080'
res={'movie':movie.name,'sha256':hashlib.sha256(movie.read_bytes()).hexdigest(),'duration_sec':35,'frame_count':len(im),'resolution':'1920x1080','fps':30,'color':v['color_space'],'codec':v['codec_name'],'sound':a['codec_name'],'sample_rate':int(a['sample_rate']),'channels':a['channels'],'chapters':[ch['tags']['title'] for ch in probe['chapters']],'first_450_decoded_yuv_sha256':hash15,'verified_against_previous_film':len(sys.argv)>1,'analysis_grid':'224x126 grayscale','minimum_frame_stddev':float(sdev.min()),'equal_neighbor_pairs':int((delta==0).sum()),'absolute_mean_pixel_changes_15s_and_20s':[float(delta[449]),float(delta[599])],'maximum_absolute_mean_pixel_change':float(delta.max()),'maximum_change_second':(int(delta.argmax())+1)/30,'integrated_LUFS':field('I'),'true_peak_dBTP':field('Peak'),'stills':len(slist)}
print(json.dumps(res,ensure_ascii=False,indent=2))
