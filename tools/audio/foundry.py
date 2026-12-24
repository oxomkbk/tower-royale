"""Render a compact acoustic combat bank from the included CC0 takes.
Run python tools/audio/foundry.py. No network, game process or DAW needed.
Each row of takes.json is [PCM start, length, source id, original seconds].
"""
import json
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
from finishers import imprint

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
SND=ROOT/'public/sound'
takes=json.loads((HERE/'takes.json').read_text(encoding='utf8'))['takes']
pcm,SR=sf.read(HERE/'takes.flac')
assert SR==44100
rng=np.random.default_rng(38105)
rand=rng.uniform
def frames(n):return int(round(n*SR))
def filt(x,lo=42,hi=14100):
    return signal.sosfilt(signal.butter(2,[lo,hi],btype='bandpass',fs=SR,output='sos'),x)

def body(x):
    n=frames(.04)
    sums=np.cumsum(np.r_[0,x*x])
    return max(.0001,np.sqrt(np.max(sums[n:]-sums[:-n])/n))

class Layer:
    def __init__(self,d):
        self.buf=np.zeros(frames(d))
    def add(self,sound,level,rate=1,at=0,decay=0,lo=56,hi=14000,reverse=False,take=None):
        # Every strike starts with a recording. Preserve the attack and
        # change the decay of wood, cloth and metal independently.
        pool=takes[sound]
        i,n,_,_=pool[rng.integers(len(pool)) if take is None else take%len(pool)]
        src=pcm[i:i+n]
        if reverse:src=src[::-1]
        offset=frames(at)
        pos=np.arange(max(0,-offset),len(self.buf)-offset)*(rate*rand(.966,1.034))
        pos=pos[pos<n-1]
        if len(pos)<8:return
        sample=filt(np.interp(pos,np.arange(n),src),lo,hi)
        if decay:sample*=np.exp(-np.arange(len(pos))/(SR*decay))
        cut=min(frames(.013),len(sample)//3)
        sample[-cut:]*=np.linspace(1,0,cut)
        sample[:14]*=np.linspace(0,1,len(sample[:14]))
        rms=body(np.pad(sample,(0,frames(.04))))
        a=max(0,offset)
        self.buf[a:a+len(pos)]+=sample*level/(rms*.71+np.max(abs(sample))*.14+1e-6)

    def chips(self,sound,t,n,rate=.9,amount=.23):
        for j in range(n):
            self.add(sound,amount*(1-j/n)**.56,rate*rand(.72,1.45),t+rand(.003,.017)+.011*j**1.35,.014,490,9900)

atlas={};parts=[];total=0
def render(key,s):
    global total
    x=filt(s.buf,39,15100)
    x*=np.minimum(1,np.arange(len(x))[::-1]/frames(.028))
    assert np.max(abs(x))>.03,key
    # Soft peak control, preserve different heights between attacks at runtime.
    x=np.tanh(x*(.23/body(x)))
    x*=min(.84/max(abs(x)),.187/body(x))
    # A little leading air is part of the swing, never part of a contact.
    if '-air-' not in key and '-rise' not in key and '-dash' not in key:
        x=x[max(0,np.argmax(abs(x)>np.max(abs(x))*.07)-38):]
    x=x[:min(len(x),len(x)-int(np.argmax(abs(x[::-1])>.003))+frames(.028))]
    final=imprint(key,x)
    if final is not None:x=final
    atlas[key]=[round(total/SR,7),round(len(x)/SR,7)]
    if '-air-' in key or ('-rise' in key and final is not None):
        power=np.convolve(x*x,np.ones(350),'same')
        atlas[key].append(round(np.argmax(power)/SR,4))
    parts.extend([x,np.zeros(frames(.04))]);total+=len(x)+frames(.04)

# Identifying materials, not pitch-shifted versions of a universal sword.
# Attack, answer sound, armour texture, weapon weight, air speed.
kits={
 'sword': ('nick','steel','iron',1.00,1.03),
 'dagger':('scrape','nick','links',1.21,1.39),
 'spear': ('wood','iron','log',.87,.88),
 'bow':   ('clack','concert','wood',1.08,1.18),
 'hammer':('skin','gong','log',.66,.64),
 'bolt':  ('wood','links','scrape',1.36,1.27),
 'ice':   ('clack','steel','clash',1.55,.8),
 'tide':  ('skin','concert','coat',1.34,.74),
 'fire':  ('frame','cymbal','march',.81,1.17),
 'light': ('nick','concert','links',1.52,1.32)
}
def cut(w,j,k):
    primary,ring,detail,p,speed=kits[w]
    heavy=j>1
    x=Layer(.64 if heavy else .405)
    # The front of the blow should survive on small speakers, before
    # the deeper membrane sound and fragments arrive.
    x.add(primary,.93,p*[1,1.17,.79,.92][j],decay=.049 if w in ('spear','hammer') else .093,take=k+j)
    x.add('skin',.84 if heavy else .6,(.71 if heavy else .98)*p,.004,.07,52,2310,take=k+2*j)
    x.add('coat',.36,.9,.012,.062,240,5600)
    if w=='sword':
        x.add('steel',.55,[.74,1.03,.58,.82][j],.001,.089 if not heavy else .167,290,11100,take=k+j)
        x.add('scrape',.39,1.13-.08*j,.022,.046)
    if w=='dagger':
        x.add('nick',.87,1.19,.002,.038)
        x.add('iron',.51,1.12,.044 if j%2 else .067,.064)
        x.add('skin',.44,1.26,.047,.03)
    if w=='spear':
        x.add('iron',.78,.61,.002,.102,154,9200)
        x.add('log',.46,.79,.019,.053)
        x.chips('wood',.045,4,.77)
    if w=='bow':
        x.add('wood',.64,.93,.009,.048)
        x.add('concert',.37,1.16,.021,.073,take=1+j)
        x.chips('coat',.009,5,1.65)
    if w=='hammer':
        x.add('log',.74,.52,.003,.06)
        x.add('iron',.46,.32,.004,.087)
        x.chips('wood',.035,7,.55,.32)
        x.add('bassdrum',.63,1.06,.012,.152,43,980)
    if w=='bolt':
        x.add('scrape',.49,1.69,.014,.033)
        x.chips('nick',.016,5,1.62,.31)
    if w in ('ice','tide','light','fire'):
        x.add(ring,.55,p,.016,.22)
        x.chips(detail,.035,5,p,.19)
    if j==1:x.add(detail,.35,p*1.38,.039,.043)
    if heavy:
        x.add('bassdrum',.95 if j==3 else .67,1.2 if j==2 else .89,.012,.185,42,910,take=k)
        x.add('frame',.71,.71,.006,.08,54,2100)
        x.add(ring,.36,p*.65,.027,.14)
        x.chips(detail,.027,5,p*.6,.27)
    if j==3:
        x.add('air',.32,speed*1.13,.013,.19)
        x.add('spic',.31,p,.027,.16)
    return x

def air(w,j,k):
    primary,ring,detail,p,speed=kits[w]
    x=Layer(.39)
    x.add('air',1,[1,1.21,.87,.74][j]*speed,0,0,72,12100,j==1)
    x.add('coat',.62,1.08*speed,.001,.131,take=k+2*j)
    if w=='dagger':x.add('air',.81,1.56,.058)
    if w=='hammer':x.add('coat',.88,.44,.015,.184,62,620)
    x.add(detail,.17,p*1.23,.023,.062,510,8900)
    return x

def gesture(w,action,k):
    primary,ring,detail,p,speed=kits[w]
    s=Layer({'guard':.33,'dash':.48,'evade':.52,'parry':.78,'reply':.7,'rise':.46,
             'cast':.5,'step':.67,'release':.38,'bridge':.55,'wave':.51,'end':1.16}[action])
    if action in ('dash','evade'):
        s.add('coat',1.1,speed*1.05,.002,.145,take=2*k)
        s.add('air',.63,speed*1.37)
        s.add(detail,.36,p*1.23,.018,.046)
        s.add(detail,.24,p*.88,.148,.05)
        s.add('skin',.41,p*1.02,.144,.034,86,730)
        if w in ('dagger','spear','light'):s.add('air',.42,1.84,.078)
        if action=='evade':
            s.add(ring,.42,p*1.18,.001,.134)
            s.add('air',.73,.67,.025,0,57,9900,True)
        return s
    if action in ('parry','guard'):
        parry=action=='parry'
        s.add('wood' if w in ('bow','spear') else 'iron',1.08,p*(.7 if parry else .44),0,.075 if parry else .042,take=k)
        s.add('frame',.73,p,.002,.071,66,2490)
        s.add(detail,.49,p*.96,.011,.137)
        s.add(ring,.61,p*(1 if parry else .7),.024,.197 if parry else .049)
        if parry:
            s.add('steel',.69,p*.82,.002,.288,310,11550,take=k+1)
            s.add(primary,.72,p*1.09,.032,.064)
            s.add('bassdrum',.51,1.48,.009,.118)
            s.chips(detail,.04,4,1.26)
        return s
    if action=='reply':
        s.add('skin',1,.78,.003,.069)
        s.add('steel',.68,p*.61,.006,.122)
        s.add('air',.62,speed*1.43,.013)
        s.add('frame',.73,p*.84,.014,.079)
        s.add(primary,.97,p,.001,.088,take=k)
        s.add(detail,.51,p*1.08,.038,.061)
        s.add(ring,.46,p*.82,.068 if w=='dagger' else .033,.179)
        s.chips(detail,.056,6,p)
        return s
    if action=='release':
        s.add('wood',.81,p,.002,.04)
        s.add('concert' if w!='bolt' else 'links',.44,p*.88,.004,.069)
        s.add('spic',.54,p*2.4,.003,.081)
        s.add('air',.63,1.74,.012)
        s.add('coat',.38,1.23,.008,.061)
        s.chips(detail,.018,3,p*1.2)
        return s
    if action in ('rise','cast','bridge'):
        big=action=='rise'
        s.add('coat',.79,speed)
        s.add('air',.86,.81*speed,.012,reverse=big)
        s.add(ring,.53,p,.012,.19)
        s.add(detail,.39,p*1.12,.042,.09)
        if big:s.add('gong' if w in ('spear','hammer','fire') else 'clash',.44,.74,.005,.214)
        if action=='bridge':s.add('air',.55,speed,.078)
        if w in ('bolt','dagger','ice'):s.chips(primary,.018,5,p)
        return s
    last=action=='end'
    s.add('bassdrum',1 if last else .54,1.18,.006,.29 if last else .116,39,890)
    s.add('frame',.71,.8,.002,.076)
    s.add(primary,1,p*.9,0,.122)
    s.add(ring,.64,p*(.86 if last else 1.1),.009,.41 if last else .168)
    s.add('air',.55,.88*speed)
    s.chips(detail,.021,9 if last else 5,p*.96,.36)
    if last:
        s.add('gong' if w in ('spear','hammer','bolt','fire') else 'clash',.55,p*.79,.026,.432)
        s.add('coat',.51,.46,.043)
        s.add('bassdrum',.68,.8,.084,.306,43,790)
        s.chips(primary,.172,12,p*.83,.19)
    return s

for w in kits:
    for j,letter in enumerate('abcd'):
        for k,sfx in enumerate(['','2']):
            render(f'{w}-cut-{letter}'+sfx,cut(w,j,k))
            render(f'{w}-air-{letter}'+sfx,air(w,j,k))
    for act in ['guard','dash','evade','parry','reply','rise','cast','release','bridge','wave','end']:
        for k,sfx in enumerate(['','2'] if act in ('guard','dash','parry','release','wave','reply') else ['']):
            render(f'{w}-{act}'+sfx,gesture(w,act,k))
with sf.SoundFile(SND/'foundry.ogg','w',SR,1,format='OGG',subtype='VORBIS',compression_level=.26) as f:
    data=np.hstack(parts)
    for i in range(0,len(data),4096):f.write(data[i:i+4096])
(ROOT/'src/audio/foundry.js').write_text('// Generated by tools/audio/foundry.py\nexport const foundry={\n'+',\n'.join('  '+json.dumps(k)+': '+json.dumps(row) for k,row in atlas.items())+'\n};\n',encoding='utf-8')
print(len(atlas),len(data)/SR)
