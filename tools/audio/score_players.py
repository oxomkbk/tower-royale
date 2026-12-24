"""Acoustic orchestra for Pass Through Clouds.

Single-note recordings: VS Chamber Orchestra Community Edition, CC0 1.0.
Recorded by Sam Gossner & Simon Dalzell. Sample cutting by Elan Hickler
(Soundemote). https://github.com/sgossner/VSCO-2-CE
License: https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE

Run this file with --fetch once to cache the selected CC0 source recordings.
Only the completed mixes are loaded by the game. The cache may be relocated
with VSCO_CACHE. No sample player, fetch or external service at runtime.
"""
from pathlib import Path
import os
from urllib.parse import quote
import numpy as np
import soundfile as sf
from functools import lru_cache

SOURCE='https://raw.githubusercontent.com/sgossner/VSCO-2-CE/440300901dfe9275fd84e0b7763af1f8443ae62e/'
CACHE=Path(os.environ.get('VSCO_CACHE',Path(__file__).resolve().parents[3]/'.checks/audio/vsco'))
PERC='VSCO 1 Percussion/'
DRUMS=PERC+'drums/'
LIBRARY={
    'violin':('Strings/Violin Section/susVib/VlnEns_susVib_{}_v2.wav',
              {57:'A2',62:'D3',66:'F#3',69:'A3',72:'C4',76:'E4',79:'G4',83:'B4',86:'D5'}),
    'cello':('Strings/Cello Section/susvib/susvib_{}_v3_1.wav',
             {36:'C1',43:'G1',47:'B1',50:'D2',53:'F2',57:'A2',60:'C3'}),
    'spic':('Strings/Cello Section/spic/spic_{}_v2_RR1.wav',
            {36:'C1',43:'G1',47:'B1',50:'D2',53:'F2',57:'A2',60:'C3'}),
    'string':('Strings/Violin Section/Spic/VlnEns_Spic_{}_v2_rr1.wav',
              {57:'A2',62:'D3',66:'F#3',69:'A3',72:'C4',76:'E4',79:'G4'}),
    'horns':('Brass/F Horn/sus/MOHorn_sus_{}_v3_1.wav',
             {43:'G1',46:'A#1',50:'D2',53:'F2',57:'A2',60:'C3'}),
    'trumpet':('Brass/Trumpet/sus/Sum_SHTrumpet_sus_{}_v3_rr1.wav',
               {57:'A2',60:'C3',63:'D#3',67:'G3',70:'A#3',74:'D4',77:'F4'}),
    'flute':('Woodwinds/Flute/susvib/LDFlute_susvib_{}_v1_1.wav',
             {60:'C3',64:'E3',69:'A3',72:'C4',76:'E4',81:'A4',84:'C5'}),
    'concert':('Strings/Harp/KSHarp_{}_mf.wav',
               {50:'D2',57:'A2',60:'C3',64:'E3',67:'G3',71:'B3',74:'D4',81:'A4',84:'C5',88:'E5',91:'G5',95:'B5'}),
    'bassdrum':(DRUMS+'bass/bdrum_{}.wav',{0:'f_1',1:'ff_1',2:'fff_2'}),
    'frame':(DRUMS+'other/ethnic/giant/mallet/EthnicLargeMallet_hit_{}.wav',{0:'f_1',1:'ff_1',2:'ff_2'}),
    'march':(DRUMS+'snare/drum3_marching/snare3_{}.wav',{0:'f_1',1:'f_2',2:'mp_1'}),
    'clash':(PERC+'varMetal/Cymbals/clash/crash_hit_{}.wav',{0:'ff_loose',1:'mp_loose'}),
    'cymbal':(PERC+'varMetal/Cymbals/susp/susp_hit_{}.wav',{0:'softmall_ff',1:'softmall_mp'}),
    'gong':(PERC+'varMetal/Gong/gong_hit_{}.wav',{0:'f'}),
}


@lru_cache(maxsize=92)
def raw(k,n):
    path=CACHE/f'{k}{n}.wav'
    if not path.exists():
        raise FileNotFoundError(f'Run python tools/audio/score_players.py --fetch first. Missing {path}')
    channels,sr=sf.read(path,dtype='float32',always_2d=True)
    y=channels.mean(axis=1)
    # Cut leading room tone, preserve the intake of breath and bow/contact.
    impulse=k in ('concert','spic','string') or n<12
    start=np.argmax(abs(y)>.061*np.max(abs(y)))
    start=max(0,start-round(sr*(.006 if impulse else .039)))
    return y[start:],sr


@lru_cache(maxsize=92)
def downbeat(k,n):
    """Cue the performance by bow / breath onset, preserving the lead-in.

    These takes include different amounts of bow noise. The quietest
    strings need ~200 ms of run-in, longer than a sixteenth at 120 BPM.
    Measure on the complete take, independent of written note duration.
    """
    y,sr=raw(k,n)
    w=round(.005*sr)
    count=min(154,len(y)//w)
    env=np.std(y[:count*w].reshape(count,w),axis=1)
    onset=np.argmax(env>.32*env.max())*w
    return max(0,onset-round(.029*sr))


def player(k,n,d,r,variant,timed=False):
    if k not in LIBRARY:return
    from scipy.signal import butter,sosfilt
    samples=LIBRARY[k][1]
    percussion=min(samples)<12
    if percussion:
        key=variant%len(samples)
        offset=(n-60)/12
    else:
        # Recorded harp takes use scientific pitch names while the orchestra
        # follows the sampler convention, i.e. C4 vs C3 for middle C.
        midi=n+(12 if k=='concert' else 0)
        key=min(samples,key=lambda j:abs(midi-j))
        offset=(midi-key)/12
    wave,rate=raw(k,key)
    if timed and k in ('violin','cello','string','spic','flute','horns'):
        wave=wave[downbeat(k,key):]
    speed=2**offset*rate/44100*r.uniform(.986 if percussion else .997,
                                          1.014 if percussion else 1.003)
    short=k in ('spic','string')
    struck=percussion or short or k=='concert'
    tail=.175 if not struck else .151 if short else .42
    if timed:
        if short:tail=.072
        elif not struck:tail=min(.115,d*.52)
        elif percussion:tail=min(.31,d*.49)
    t=np.arange(round((d+tail)*44100))/44100
    idx=t*(44100*speed)
    y=np.interp(idx,np.arange(len(wave)),wave,right=0)
    y=sosfilt(butter(2,28 if percussion or k=='cello' else 69,
                     'high',fs=44100,output='sos'),y)
    attack=.003 if struck else .024 if timed else .043
    y*=np.minimum(1,t/attack)
    if struck:
        y*=np.minimum(1,(t[-1]-t)/tail)
    else:
        u=t/d
        # Independent swells across a section, legato bow changes and
        # relaxed releases. Keep the sample's actual vibrato and rosin.
        y*=np.interp(u,[0,.19,.61,.88,1,1+tail/d],
                     [.64,.97,r.uniform(.86,1.2),.95,.64,0])
    if d<.25 and not struck:y*=np.minimum(1,(t[-1]-t)/.13)
    return y.astype('f')


def fetch():
    from urllib.request import urlopen
    from concurrent.futures import ThreadPoolExecutor
    CACHE.mkdir(parents=True,exist_ok=True)
    def get(entry):
        k,n,path=entry
        dst=CACHE/f'{k}{n}.wav'
        if dst.exists():return
        for i in range(3):
            try:
                with urlopen(SOURCE+quote(path),timeout=25) as r:
                    data=r.read()
                if data[:4]!=b'RIFF':raise ValueError('Expected RIFF')
                dst.write_bytes(data)
                return
            except Exception as exc:
                if i==2:raise RuntimeError(f'Cannot cache {path}') from exc
    with ThreadPoolExecutor(6) as pool:
        entries=[(k,n,path.format(f)) for k,(path,bank) in LIBRARY.items() for n,f in bank.items()]
        list(pool.map(get,entries))
    print(len(entries),'source takes cached.')


if __name__=='__main__':
    import sys
    if sys.argv[1:]==['--fetch']:fetch()
