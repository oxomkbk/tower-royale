"""Cut and level the offline cast sessions. Run after warcry.py --record.
Each batch can be auditioned in the local cache. Stop on a different
line count so a changed voice model cannot silently swap the callouts.
"""
from pathlib import Path
from scipy import signal, ndimage
import numpy as np
import soundfile as sf
import json
from warcry import book,duel,CACHE as D,ROOT

SR=32000
pitch=dict(jianchen=.99,lingxiao=1.0,zhenyue=.858,yueying=.959,zhuguang=1.023,
           leisun=.938,xingli=1.046,lingxi=.992,yanhuang=.92,xuanming=.914)
# Last hit elapsed time for the six highlands ultimates.
timing=dict(jianchen=.59,yueying=.39,zhenyue=.62,leisun=.68,zhuguang=.8,lingxiao=.34)
def sections(path,thresh=.029,gap=15):
 x,sr=sf.read(path,always_2d=True);x=x.mean(axis=1)
 hop=sr//100; rms=np.sqrt(np.mean(x[:len(x)//hop*hop].reshape(-1,hop)**2,axis=-1))
 hot=rms>np.percentile(rms,95)*thresh
 hot=ndimage.binary_opening(hot, np.ones(3))
 run=np.where(hot)[0]
 return [(int(seg[0]),int(seg[-1])+1) for seg in np.split(run,np.flatnonzero(np.diff(run)>gap)+1) if len(seg)>4]

# Hand edited in centiseconds. Keep the inhalation before the exhausted
# line, not before the attack. Gasps and effort do not get word timestamps.
phrases={
 'zhenyue':[(5,96),(152,209),(262,312),(366,428),(484,651),(706,788),(842,899),(950,1002)],
 'jianchen':[(8,56),(106,140),(176,219),(261,279),(304,425),(470,535),(572,609),(670,740)],
 'lingxiao':[(9,53),(79,138),(162,215),(239,280),(303,418),(441,505),(527,582),(604,670)],
 'yueying':[(6,69),(106,161),(205,253),(303,346),(373,498),(540,593),(634,681),(717,763)],
 'zhuguang':[(9,64),(116,164),(217,294),(360,410),(444,565),(620,686),(737,785),(838,903)],
 'leisun':[(8,55),(103,149),(181,247),(276,330),(376,485),(535,605),(632,680),(709,759)]
}
breathing={
 'zhenyue':[(94,150),(216,260),(332,396),(547,589),(652,704)],
 'jianchen':[(78,118),(161,195),(235,300),(414,445),(489,534)],
 'lingxiao':[(66,92),(125,162),(211,264),(307,334),(476,531)],
 'yueying':[(70,99),(111,141),(201,233),(277,310),(447,484)],
 'zhuguang':[(85,120),(186,218),(247,299),(339,372),(519,566)],
 'leisun':[(65,89),(123,158),(177,251),(273,321),(445,497)],
}
# Unvoiced intake, secondary recoil and the breath after a long exchange.
# Leave out the repeated spoken pickup following the last pant.
recovery={
 'zhenyue':[(26,61),(441,496),(757,796)],
 'jianchen':[(12,48),(312,360),(548,617)],
 'lingxiao':[(15,43),(394,425),(543,594)],
 'yueying':[(14,45),(314,339),(491,559)],
 'zhuguang':[(16,55),(462,497),(602,635)],
 'leisun':[(16,51),(368,399),(604,675)],
}
def cut(h,mode):
    path=D/(h+'-'+mode+'.mp3')
    x,sr=sf.read(path,always_2d=True)
    x=x.mean(axis=1)
    cuts=sections(path,.056,10) if mode=='power' else sections(path)
    if mode=='effort' and h=='leisun':cuts=sections(path,.099,7)
    if mode=='effort' and h=='yanhuang':cuts=sections(path,.052,18)
    cuts=[(a,b) for a,b in cuts if b-a>7]
    if mode=='lines':
        if h=='yanhuang':cuts.pop(10)
        if h=='jianchen':cuts[8:10]=[(cuts[8][0],cuts[9][1])]
        elif h!='zhenyue':
            # Keep the second half of this less urgent reading for the
            # full alternate call. The primary reading uses two close cuts.
            cuts[7:9]=[(cuts[7][0],cuts[8][1])]
    if mode in ('duel','breath'):
        cuts=(phrases if mode=='duel' else breathing)[h]
        if mode=='breath':cuts=cuts+recovery[h]
        assert cuts[-1][1]<=len(x)*100/sr,(h,mode,'recheck recording edit points')
    assert len(cuts)==dict(effort=6,lines=10,power=7,duel=8,breath=8)[mode],(h,mode,cuts)
    out=[]
    for a,b in cuts:
        lead,tail=(2,2) if mode=='breath' else (4,6)
        clip=x[max(0,round((a-lead)*sr/100)):round((b+tail)*sr/100)]
        clip=signal.sosfilt(signal.butter(2,[74 if pitch[h]<.94 else 94,12900],btype='bandpass',fs=sr,output='sos'),clip)
        # Preserve formants and air on short physical performances.
        rate=1+(pitch[h]-1)*(.36 if mode=='breath' else 1)
        clip=np.interp(np.arange(0,len(clip)-1,sr*rate/SR),np.arange(len(clip)),clip)
        active=np.flatnonzero(abs(clip)>np.max(abs(clip))*.039)
        clip=clip[max(0,active[0]-256):active[-1]+1216]
        clip[:90]*=np.linspace(0,1,90)
        clip[-840:]*=np.linspace(1,0,840)
        out.append(clip)
    return out

def rms(x):
    c=np.cumsum(np.r_[0,x*x])
    n=round(SR*.042)
    return np.sqrt(np.max(c[n:]-c[:-n])/n)
rows={};parts=[];total=0
def write(id,clip,effort=False):
    global total
    # Controlled consonants above the instruments, without a loud tail.
    x=clip/rms(clip)
    env=np.sqrt(np.maximum(0,ndimage.uniform_filter1d(x*x,900)))
    physical=effort and id.split('-')[1] in duel
    x=x/np.maximum(.42,env)**(.105 if physical else .26)
    x=np.tanh(x*(.225 if physical else .294))
    x*=min(.78/max(abs(x)),.196/rms(x))
    row=[round(total/SR,7),round(len(x)/SR,7)]
    row.append(round(np.argmax(ndimage.uniform_filter1d(x*x,610))/SR,5) if effort else 0)
    # The mouth follows voiced energy. Ignore bright sibilants, unvoiced
    # inhales and the weapon bus. 40 samples per second fits in one string.
    vowel=signal.sosfilt(signal.butter(2,[125,1250],btype='bandpass',fs=SR,output='sos'),x)
    window=SR//40
    energy=np.sqrt(np.mean(np.pad(vowel,(0,(-len(x))%window)).reshape(-1,window)**2,axis=1))
    row.append(''.join(str(v) for v in np.rint(np.clip((energy-.008)*6.4,0,1)**.69*9).astype(int)))
    rows[id]=row
    parts.extend([x,np.zeros(1184)]);total+=len(x)+1184
for h in book:
    lines=cut(h,'lines');breaths=cut(h,'effort');hard=cut(h,'power')
    def put(k,c,short=False):write('vo-'+h+'-'+k,c,short)
    for k,idx in zip(['attack','skill','link','third','step','guard','reply','finish','low'],[0,1,2,3,4,5,6,8,9]):
        put(k,lines[idx])
    # Two syllables for the wind-up, two for the actual release. Hold
    # the vowel in long casts but remove long TTS punctuation gaps.
    first,last=hard[-2:]
    gap=np.clip(timing.get(h,.55)-len(first)/SR-.095,.012,.16)
    put('ult',np.r_[first,np.zeros(round(gap*SR)),last])
    put('ult2',lines[7])
    put('release',last)
    for k,source in [('effort',hard[0]),('effort2',hard[1]),('effort3',breaths[0]),('effort4',breaths[1]),
                     ('push',hard[2]),('push2',breaths[2]),('pain',hard[3]),('pain2',breaths[3]),
                     ('hurt',hard[4]),('hurt2',breaths[5])]:
        put(k,source,True)
    if h in duel:
        for k,c in zip(['catch','turn','slip','drive','shaken','rally','cry','won'],cut(h,'duel')):
            put(k,c,k=='cry')
        for k,c in zip(['press','press2','strain','wince','flinch','inhale','gasp','pant'],cut(h,'breath')):
            put(k,c,True)

file=ROOT/'public/sound/warcry.ogg'
with sf.SoundFile(file,'w',SR,1,format='OGG',subtype='VORBIS',compression_level=.34) as f:
    data=np.hstack(parts)
    for i in range(0,len(data),4096):f.write(data[i:i+4096])
decoded,_=sf.read(file)
assert len(decoded)==total and np.max(abs(decoded))<.99
js='// Offline hero takes. Offset, duration, effort peak (seconds), and 40 Hz mouth opening.\nexport const warcry={\n'
js+=',\n'.join('  '+json.dumps(k)+': '+json.dumps(row) for k,row in rows.items())+'\n};\n'
(ROOT/'src/audio/warcry.js').write_text(js,encoding='utf-8')
print(len(rows),total/SR,'s',file.stat().st_size,'bytes',max(abs(decoded)))
