"""Offline instrument and room renderer for Cloud Highlands."""
from score_players import player
import math
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfilt, sosfiltfilt, oaconvolve
import soundfile as sf

SR = 44100
OUT = Path(__file__).resolve().parents[2] / 'public' / 'sound' / 'score'
TAU = 2*np.pi
sine = np.sin


def times(seconds):
    return np.arange(round(seconds*SR), dtype='f')/SR


def contour(t, *points):
    x,y=zip(*points)
    return np.interp(t,x,y).astype('f')


def filt(y,lo=0,hi=0,order=2):
    kind = 'band' if lo and hi else 'low' if hi else 'high'
    sos = butter(order,(lo,hi) if lo and hi else lo or hi, kind,fs=SR,output='sos')
    return sosfilt(sos,y).astype('f')


def noise(r,t,lo,hi):
    y=filt(r.standard_normal(len(t), dtype='f'),lo,hi)
    return y/(np.std(y)+1e-8)


def hz(m):
    return 440*2**((m-69)/12)


def phase(freq):
    return (np.cumsum(freq,dtype='d')*(TAU/SR)).astype('f')


def wobble(r,t,scale):
    return contour(t,*zip(np.arange(0,t[-1]+scale,scale),r.uniform(-1,1,len(np.arange(0,t[-1]+scale,scale)))))


def pluck(r,f,d,k):
    # Excitation position cancels specific partials. Stiffer upper harmonics
    # go sharp and die fast. The left hand bends after the initial contact.
    t=times(d+.6)
    y=np.zeros_like(t)
    bend=0.
    if k=='press':
        bend=contour(t,(0,0),(.19,0),(.31,.067),(.37,.062),(.58,.056),(.71,.006),(.88,0))
    p=phase(f*(1+.006*np.exp(-t*29)+.002*sine(t*31)*np.minimum(1,t*2)+bend))
    joint=r.uniform(.115,.217)
    for j in range(1,min(29,int(14000/f))):
        fj=j*f
        w=math.sin(joint*j*np.pi)*j**-.83
        w*=.75+1.1*np.exp(-((fj-450)/195)**2)+.51*np.exp(-((fj-1030)/407)**2)
        pj=p*(j*math.sqrt(1+.000077*j*j))
        decay=1.22+.4*j**.92+.00069*fj
        if k=='lute': decay*=1.74
        y+=w*(sine(pj)+.43*sine(pj*1.0027+j*.14))*np.exp(-t*decay)
    y+=.24*noise(r,t,800,8100)*np.exp(-t*136)
    y+=.27*noise(r,t,214,600)*np.exp(-t*46)
    return y*(1-np.exp(-t*3300))*np.minimum(1,(t[-1]-t)/.54)


def wind(r,f,d,k):
    # Open pipe bore and edge noise, upper partials following breath
    # pressure. The player approaches some pitches from below.
    t=times(d+.135)
    depth=np.minimum(1,t/(.29 if k=='reed' else .52))
    vib=sine(TAU*t*r.uniform(4.89,5.6)+.38*wobble(r,t,.14))*depth
    rise=.074 if k=='reed' else .022
    lift=1-rise*np.exp(-(t/.043)**2)+.004*np.exp(-((t-.075)/.035)**2)
    freq=f*(lift+.0049*vib+.0024*wobble(r,t,.068)-.023*np.maximum(0,t-d+.115))
    p=phase(freq)
    body=contour(t,(0,0),(.012,.08),(min(.098,d*.43),1),(d*.65,.87),(d,.54),(t[-1],0))
    body*=1+.048*vib+.08*wobble(r,t,.056)
    y=sine(p)+.28*body*sine(2*p+.3)+.121*sine(3*p-.5)
    y+=body**2*(.083*sine(4*p)+.092*sine(5*p+.85)+.046*sine(6*p+.8))
    y+=.054*noise(r,t,710,5400)+.097*noise(r,t,f*.88,f*1.16)
    y+=.28*noise(r,t,1700,5800)*np.exp(-t*33)
    return y*body


def section(r,f,d,k):
    # Bowed desk and horn section. Each player has its own attack timing,
    # tuning, vibrato speed, pitch drift and phrase envelope.
    horn=k=='horn'
    short=k=='bow'
    tail=.1 if short else .31 if horn else .51
    att=min((.043 if short else .137 if horn else .51),d*.49)
    t=times(d+tail)
    depth=np.minimum(1,t/.26)
    swell=contour(t,(0,0),(att*.35,.23),(att,1),(d*.75,.65 if short else .98),(d,.39 if short else .78),(d+tail*.44,.24),(t[-1],0))
    y=np.zeros_like(t)
    for i in range(4 if horn else 6):
        vib=sine(TAU*r.uniform(4.53,6.1)*t+r.uniform(0,6))*depth
        p=phase(f*(r.uniform(.994,1.006)+.0038*wobble(r,t,.12)+.0047*vib-.032*np.exp(-t*44)))
        p+=r.uniform(0,6)
        if horn:
            tone=.92*sine(p)+.93*sine(2*p)+.59*sine(3*p)+.23*sine(4*p)
            tone+=swell*(.34*sine(5*p)+.31*sine(6*p)+.146*sine(7*p)+.138*sine(8*p))
            tone+=.145*swell**2*(sine(9*p)+sine(11*p))
        else:
            tone=(np.mod(p,TAU)/np.pi-1)+.12*sine(p*2)+.07*sine(p*3)
        y+=tone*np.maximum(0,1+.11*vib+.19*wobble(r,t,.217))
    if not horn:
        y=filt(y,40,min(9500,2100+f*3.2))
        y+=.49*filt(y,319,649)+.18*filt(y,1830,2740)
        y+=noise(r,t,1160,6280)*(.044+.24*np.exp(-t*38))
    return y*swell


def bell(r,f,d,k):
    t=times(d+.43)
    y=np.zeros_like(t)
    for a,v,l in [(1,1,1),(1.998,.32,1.4),(2.793,.19,2.5),(4.16,.09,3.11),(5.43,.09,5)]:
        y+=v*sine(TAU*t*a*f)*np.exp(-t*l*1.6)
    return y*(1-np.exp(-t*360))*np.minimum(1,(t[-1]-t)/.43)


def percussion(r,f,d,k):
    t=times(d)
    start=np.minimum(1,t/.0014)
    tail=np.minimum(1,(d-t)/min(.19,d*.3))
    if k=='wash' or k=='pull':
        y=noise(r,t,1400,12200)*.54+noise(r,t,420,4200)*.49
        for j in range(46):
            freq=r.uniform(650,9100)
            y+=.086*sine(TAU*t*freq)*np.exp(-t*freq/3900)
        if k=='pull':
            return y*start*tail*(t/d)**2.7
        return y*start*tail*np.exp(-t*1.66)
    if k=='sand':
        return noise(r,t,4500,14000)*np.exp(-t*32)*start*tail
    if k=='wood':
        y=noise(r,t,600,4500)*np.exp(-t*95)
        for f0 in [612,855,1281,2961]:
            y+=.85*sine(t*TAU*f0*r.uniform(.98,1.03))*np.exp(-t*41)
        return y*start*tail
    # Two membrane pitches, multiple nonharmonic edge modes, tension
    # falling with amplitude. A head slap followed by reflected stick.
    f*=r.uniform(.978,1.024)
    p=phase(f*(1+.34*np.exp(-t*14)+1.26*np.exp(-t*100)))
    decay=3.55+.031*f
    y=np.zeros_like(t)
    for j,(a,v) in enumerate([(1,1),(1.084,.52),(1.59,.5),(2.14,.45),(2.30,.3),(2.67,.26),(3.19,.18),(4.56,.1),(5.26,.082)]):
        y+=v*sine(p*a+r.uniform(-.2,.2))*np.exp(-t*decay*(1+j*.28))
    y+=.63*noise(r,t,110,610)*np.exp(-t*18)
    y+=.72*noise(r,t,810,3900)*np.exp(-t*112)
    y+=.32*noise(r,t,1310,6000)*np.exp(-np.abs(t-.019)*58)
    if k=='snare':
        y+=1.45*noise(r,t,900,8650)*np.exp(-t*14)
    return np.tanh(y*.92)*start*tail


instruments={'harp':pluck,'press':pluck,'lute':pluck,'reed':wind,'bamboo':wind,
             'strings':section,'horn':section,'bow':section,'jade':bell}


@lru_cache(maxsize=384)
def note(k,n,d,v,timed=False):
    seed=sum((i+1)*ord(c)*17401 for i,c in enumerate(k))+n*19+v
    r=np.random.default_rng(seed)
    y=player(k,n,d,r,v,timed)
    if y is None:y=instruments.get(k,percussion)(r,hz(n),d,k)
    # Match the strongest 80 ms to keep the lead legible at every pitch.
    l=SR*8//100
    slices=y[:len(y)//l*l].reshape((-1,l))
    peak=np.sqrt(np.max(np.mean(slices*slices,axis=1)))
    if peak<1e-6:raise ValueError((k,n,d,'silent sample'))
    return (y/peak).astype('f')


def room(y,loop):
    t=times(3.26)
    out=np.empty_like(y)
    for ch in [0,1]:
        r=np.random.default_rng(340+ch)
        ir=filt(r.standard_normal(len(t),dtype='f'),139,5700)
        ir*=np.minimum(1,np.maximum(0,(t-.016)*22))*np.exp(-t*3.14)
        ir+=noise(r,t,420,1230)*np.minimum(1,np.maximum(0,(t-.029)*9))*np.exp(-t*2.4)*.39
        ir/=np.linalg.norm(ir)
        for i in range(7):ir[int(SR*r.uniform(.023,.117))]+=.27*r.uniform(-1,1)
        wet=oaconvolve(y[:,ch]*.75+y[:,1-ch]*.36,ir)
        out[:,ch]=wet[:len(y)]
        if loop:out[:len(wet)-len(y),ch]+=wet[len(y):]
    return out


def space_for_combat(y,name):
    """Keep the centre clear for voices and the body of melee impacts.

    Cut only the shared mid channel. Wrapped, zero-phase filters leave
    the loop point and the relative timing of all four stems intact.
    """
    guard=SR//8
    mid=np.pad(y.mean(axis=1),guard,mode='wrap')
    for lo,hi,amount in [(115,290,.18),(1450,4100,.26 if name=='climax' else .21)]:
        band=butter(2,(lo,hi),'bandpass',fs=SR,output='sos')
        cut=sosfiltfilt(band,mid,padlen=0)[guard:-guard]
        y-=amount*cut[:,None]
    # A shared phrase envelope builds into the octave reprise and makes
    # a pocket for the break. Start/end match, including on a solo stem.
    marks=[0,8,14,16,23,28,31,32,36,40,46,47,48,54,59,62,64]
    levels=[0,-.35,.16,.35,0,.48,0,-1.3,-1.16,-.35,.51,-1,.63,.47,.57,.32,0]
    gain=np.interp(np.arange(len(y))/SR,marks,10**(np.array(levels)/20))
    if name in ('field','surge'):
        # Thin the backing on the entrances of the brass choir. All four
        # stems can briefly run at their maximum during a rapid heat jump.
        for beat,hold in [(16,.41),(48,.14),(52,.13)]:
            start=int((beat-.066)*SR)
            n=round((.3+hold)*SR)
            gain[start:start+n]*=np.interp(np.arange(n)/SR,
                                            [0,.066,.066+hold,.3+hold],[1,.69,.69,1])
    y*=gain[:,None]


class Stage:
    def __init__(self,tempo=120,bars=32,loop=True,*,timed=False):
        self.beat=60/tempo
        self.loop=loop
        self.timed=timed
        self.n=round(SR*self.beat*bars*4)
        self.mix=np.zeros((self.n+SR*8,2),dtype='f')
        self.space=np.zeros_like(self.mix)
        self.rng=np.random.default_rng(133)

    def play(self,k,beat,n,length,gain,pan=0,wet=.4,delay=0):
        r=self.rng
        if self.timed:
            delay-=dict(violin=.054,cello=.049,string=.044,spic=.041,
                        horns=.049,trumpet=.028,concert=.009,flute=.042,
                        clash=.038,frame=.009,march=.009,bassdrum=.006).get(k,0)
        onset=round((beat*self.beat+delay+r.uniform(-.005,.005))*SR)
        if self.loop:onset%=self.n
        if onset>=self.n:return
        onset=max(0,onset)
        y=note(k,n,round(length*self.beat,4),int(r.integers(0,3 if length<1.4 else 2)),self.timed)
        v=gain*r.uniform(.92,1.08)
        for c in [0,1]:
            g=v*np.sqrt(1+pan*(2*c-1))
            self.mix[onset:onset+len(y),c]+=g*y
            self.space[onset:onset+len(y),c]+=g*wet*y

    def write(self,name,db):
        if self.loop:
            for buf in [self.mix,self.space]:
                buf[:len(buf)-self.n]+=buf[self.n:]
        y=self.mix[:self.n]+room(self.space[:self.n],self.loop)
        if self.timed:space_for_combat(y,name)
        if not self.loop:y[-SR:]*=np.linspace(1,0,SR)[:,None]
        y*=10**(db/20)/np.std(y)
        if name=='drums':
            # Stereo-linked lookahead on occasional coincident bass drum hits.
            # Smooth the gain across the seam, preserving the transient waveform.
            peaks=maximum_filter1d(np.abs(y).max(axis=1),883,mode='wrap')
            gain=.46/np.maximum(.46,peaks)
            for _ in range(2):
                gain=uniform_filter1d(gain,441,mode='wrap')
            y*=gain[:,None]
        # Soft saturation above the knee protects the Vorbis encoder.
        ab=np.abs(y)
        y[ab>.58]=np.sign(y[ab>.58])*(.58+.239*np.tanh((ab[ab>.58]-.58)/.239))
        OUT.mkdir(parents=True,exist_ok=True)
        path=OUT/(name+'.ogg')
        with sf.SoundFile(path,'w',SR,channels=2,format='OGG',subtype='VORBIS',compression_level=.31) as fp:
            for i in range(0,len(y),8192):fp.write(y[i:i+8192])
        z,sr=sf.read(path,dtype='float32')
        assert sr==SR and len(z)==self.n
        print(name,round(len(z)/SR,5),'s, rms',round(20*np.log10(np.std(z)),2),
              'peak',round(20*np.log10(np.max(abs(z))),2),'dBFS, seam',np.round(z[0]-z[-1],4),flush=True)
