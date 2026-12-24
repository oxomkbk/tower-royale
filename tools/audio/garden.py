"""Original contact foley, interface cues and ambient loops.
Run with Python 3, numpy, scipy and soundfile. No network or input assets.
"""
from pathlib import Path
import json
import numpy as np
from scipy import signal
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/sound'
OUT.mkdir(parents=True, exist_ok=True)
SR = 44100
TAU = np.pi * 2
rng = np.random.default_rng(50798)
rand = rng.uniform

def clock(d):
    return np.arange(round(d * SR)) / SR

def grain(t, lo, hi):
    x = signal.sosfilt(signal.butter(2, [lo, hi], btype='bandpass', fs=SR, output='sos'), rng.normal(size=len(t)))
    return x / (x.std() + 1e-8)

def env(t, duration, attack=.0008):
    return np.minimum(t / attack, 1) * np.exp(-t / duration)

def mode(t, f, length, rise=.001):
    return env(t, length, rise) * np.sin(TAU * f * t)

def put(x, snd, time):
    i = int(SR * time)
    n = min(len(x)-i, len(snd))
    if n > 0:
        x[i:i+n] += snd[:n]

def splash(t, amount):
    # A surface tear followed by the air bubbles trapped in the returning water.
    x = .45*grain(t,160,490)*env(t,.044,.008) + .1*grain(t,1200,4800)*env(t,.083,.019)
    u = clock(.075)
    for i in range(amount):
        f = rand(460,3500)
        bubble = np.sin(TAU*u*f*(1+u*rand(1,6))) * env(u,rand(.002,.015),.0008)
        put(x,bubble*rand(.04,.21),rng.beta(1,3)*(t[-1]-.07))
    return x

index, pieces, offset = {}, [], 0
def record(key, x):
    global offset
    x *= np.clip((len(x)-1-np.arange(len(x)))/750,0,1)
    x = np.tanh(x / np.max(abs(x)) * 1.55)*.827
    index[key] = [round(offset / SR,7), round(len(x) / SR,7)]
    pieces.extend([x, np.zeros(3000)])
    offset += len(x) + 3000

for floor in ('tile','path','leaves','wade'):
    for take in ('','2','3','4'):
        t = clock(.39)
        heel = rand(76,102)
        x = grain(t,48,141)*env(t,.026,.005)*.38
        x += np.sin(TAU*t*(heel+82*np.exp(-84*t)))*env(t,.029,.003)*.56
        x += grain(t,170,420)*env(t,.017)*.34
        u = clock(.11)
        put(x,grain(u,98,285)*env(u,.022,.008)*.26,rand(.044,.085))
        if floor=='tile':
            x += .16*grain(t,820,2650)*env(t,.009)
            x += mode(t,rand(435,486),.022)*.27
            put(x,.1*grain(u,1700,3400)*env(u,.017),rand(.032,.057))
        elif floor=='wade':
            x += splash(t,53)
        else:
            for _ in range(24 if floor=='path' else 41):
                f = rand(440,2800)
                rustle = grain(u,f,2.8*f)*env(u,rand(.002,.011 if floor=='path' else .02))
                put(x,rustle*rand(.016,.086),rand(0,.1 if floor=='path' else .18))
        # A little cloth and metal following the ankle, never on the downbeat.
        put(x,grain(u,600,3700)*env(u,.021,.014)*.033,rand(.09,.13))
        record(floor+take,x)

for k in ('spray','brush','cloth','gravel'):
    for take in ('','2'):
        t = clock(.81)
        x = .65*splash(t,195) if k=='spray' else np.zeros_like(t)
        u=clock(.168)
        for _ in range(86):
            a = rng.beta(1.34,3.95)*.7
            f = rand(355,3790 if k!='cloth' else 1100)
            burst = grain(u,f,f*2)*env(u,rand(.003,.028),rand(.001,.008))
            if k=='gravel':
                burst += mode(u,f*.61,.018)
            put(x,burst*rand(.03,.16),a)
        if k in ('brush','spray'):
            x+=.153*grain(t,240,860)*env(t,.126,.04)
        record(k+take,x)

# Ceramic latch, layered wooden clack, scroll and short tuned bronze gestures.
for k,notes in {
    'click':[81], 'deny':[50], 'open':[69], 'coin':[86,93], 'heal':[66,69,76],
    'seal':[62,69,74,81], 'kill':[50,57,64,69], 'fallen':[50,45],
    'call':[62,69], 'fanfare':[50,57,62,69,74,81], 'gate':[81,86]
}.items():
    t=clock({'click':.14,'coin':.32,'open':.32,'deny':.19,'gate':.45}.get(k,1.43))
    x=grain(t,418,2160)*env(t,.007)*.16+grain(t,127,530)*env(t,.023,.004)*.21
    if k in ('open','heal','seal','call'):
        x+=grain(t,600,3800)*env(t,.088,.07)*.084
    for i,n in enumerate(notes):
        f=440*2**((n-69)/12)
        y=0
        ring={'click':.021,'deny':.034,'open':.034,'coin':.061,'gate':.11}.get(k,.22)
        for ratio,level in [(1,.5),(2.003,.16),(2.78,.124),(4.237,.061),(5.86,.027)]:
            y+=level*mode(t,f*ratio,ring/np.sqrt(ratio),.002)
            y+=level*.41*mode(t,(f+2.4)*ratio,.91*ring/np.sqrt(ratio),.004)
        put(x,y,i*(.043 if k=='coin' else .084))
    record(k,x)

def write(k,x):
    with sf.SoundFile(OUT/(k+'.ogg'),'w',SR,1 if x.ndim==1 else 2,
                      format='OGG',subtype='VORBIS',compression_level=.25) as file:
        for i in range(0,len(x),4096):
            file.write(x[i:i+4096])

# Air torn by the fletching. The whistle falls sharply at the closest
# pass, then disappears behind the listener. The latch is a separate cue.
for k in ('flyby','flyby2','flyby3','latch','latch2','latch3'):
    if k.startswith('flyby'):
        t=clock(.36)
        edge=rand(1070,1520)
        f=edge*(.92-.38*np.tanh((t-.069)*33))
        doppler=np.sin(TAU*np.cumsum(f)/SR)
        air=grain(t,360,1460)+.57*grain(t,1550,6700)
        x=(air+.48*doppler)/(1+((t-.068)/.037)**2)
        x*=np.minimum(1,t/.015)
    else:
        t=clock(.22)
        x=grain(t,1150,4100)*env(t,.009)+.46*grain(t,270,840)*env(t,.027)
        x+=mode(t,rand(1160,1320),.026)*.39
        put(x,grain(t,1940,7250)*env(t,.004)*.67,rand(.019,.027))
        put(x,grain(t,443,2090)*env(t,.018)*.38,rand(.063,.087))
    record(k,x)
atlas=np.concatenate(pieces)
write('garden',atlas)
(ROOT/'src/audio/garden.js').write_text('// Generated by tools/audio/garden.py. Seconds in garden.ogg.\nexport const garden='+json.dumps(index,indent=2)+';\n',encoding='utf-8')

def loop(x, k):
    n=SR
    fade=np.linspace(0,np.pi/2,n)[:,None]
    x[:n]=x[:n]*np.sin(fade)+x[-n:]*np.cos(fade)
    x=x[:-n]
    write(k,x*.71/np.max(abs(x)))

# Crossfaded stereo beds. The weather swells at different speeds on each bank.
t=clock(25)
sky,brook=[],[]
for channel in range(2):
    drift=.6+.21*np.sin(t*.84+channel*.52)+.16*np.cos(t*1.913)
    b=grain(t,57,305)*.42+grain(t,210,640)*.21+grain(t,1300,3790)*.105
    sky.append(b*drift)
    brook.append((.62+drift*.28)*(.48*grain(t,90,380)+.24*grain(t,390,1300)+.16*grain(t,1450,8200)))
def place(beds,a,x,pan):
    put(beds[0],x*np.sqrt(1-pan),a)
    put(beds[1],x*np.sqrt(pan),a+.0006*(1-pan))

for _ in range(277):
    u=clock(.3)
    f=rand(530,3240)
    wave=np.sin(TAU*u*f*(1+u*2))*env(u,rand(.004,.018),.002)
    place(brook,rand(0,24.9),wave*rand(.17,.74),rand(.05,.95))
for _ in range(46):
    u=clock(.61)
    place(sky,rand(0,24.5),grain(u,rand(600,1300),4300)*env(u,.117,.1)*rand(.039,.162),rand(.05,.95))
for a,pan in ((1.7,.12),(9.16,.82),(16.71,.42),(21.1,.74)):
    for i in range(int(rand(2,5))):
        u=clock(rand(.08,.18))
        f=rand(1920,2510)+np.sin(np.linspace(0,np.pi*rand(.93,1.5),len(u)))*rand(120,530)
        wave=np.sin(TAU*np.cumsum(f)/SR)*np.sin(np.pi*u/u[-1])**2
        place(sky,a+i*.194,wave*.136,pan)
loop(np.column_stack(sky),'grove')
loop(np.column_stack(brook),'river')
print('Rendered',len(index),'cues + two stereo beds.')
