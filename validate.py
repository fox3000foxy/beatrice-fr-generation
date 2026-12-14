import json, pathlib, wave, array, math, sys
D=pathlib.Path(__file__).parent
m=json.loads((D/'manifest.json').read_text()); voices=[v['id'] for v in json.loads((D/'voices.json').read_text())['voices']]; assert len(voices)==15 and 'fortune' not in voices
report={}; errors=[]
for v in voices:
 report[v]={}
 for split,folder in [('train','train'),('val','validation')]:
  expected=[x for x in m if x['split']==split]; seconds=0; peaks=[]
  for x in expected:
   p=D/folder/v/(x['id']+'.wav')
   try:
    with wave.open(str(p),'rb') as w:
     assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(24000,1,2)
     duration=w.getnframes()/24000; assert abs(duration-x['duration'])<0.25,(duration,x['duration'])
     samples=array.array('h',w.readframes(w.getnframes())); peak=max(abs(min(samples)),abs(max(samples))); assert peak>100,'silent'; peaks.append(peak); seconds+=duration
   except Exception as e: errors.append(f'{p}: {e}')
  report[v][folder]={'expected':len(expected),'valid':len(peaks),'seconds':seconds,'clipped_peak_files':sum(p>=32767 for p in peaks)}
(D/'validation-report.json').write_text(json.dumps({'voices':report,'errors':errors},indent=2)); print('errors',len(errors)); print('\n'.join(errors[:20])); sys.exit(bool(errors))
