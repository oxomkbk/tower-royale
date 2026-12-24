"""Offline contact edits for six weapons. Source licences in takes.json and impact.py.

Called from foundry.py. All layers and early reflections are printed in mono so
the live mixer still spends one spatial source per weapon, including volleys.
Run python tools/audio/finishers.py --check to audit the encoded game asset.
"""
from pathlib import Path
import json
import sys
import numpy as np
import soundfile as sf
from scipy import signal

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SR = 44100
# Leading material, shaft/ring, crack, low drum speed, nominal first R hit.
# The game retimes the rising breath to the actual hero clock at playback.
VOICE = {
    'sword':  ('iron',   'steel',   'nick',   .96, .14),
    'dagger': ('nick',   'scrape',  'clack', 1.08, .19),
    'spear':  ('wood',   'log',     'iron',   .86, .34),
    'bow':    ('clack',  'concert', 'wood',   .91, .32),
    'hammer': ('log',    'gong',    'iron',   .76, .26),
    'bolt':   ('links',  'scrape',  'nick',  1.01, .18),
}
# Duration, strongest 40ms RMS, decay time of the core.
CUT = {'cut-c': (.43, .193, .085), 'cut-d': (.65, .209, .133),
       'reply': (.46, .201, .094), 'wave': (.31, .163, .071),
       'end': (1.22, .215, .168)}
IMPRESSIONS = {}


def frames(t):
    return round(SR*t)


def band(x, lo, hi):
    sos = signal.butter(2, (lo, hi), btype='band', fs=SR, output='sos')
    return signal.sosfilt(sos, x)


def power(x):
    n = min(frames(.04), len(x))
    a = np.cumsum(np.r_[0., x*x])
    return max(1e-7, np.sqrt(np.max(a[n:]-a[:-n])/n))


def load():
    wav, sr = sf.read(HERE/'takes.flac')
    assert sr == SR
    for key, rows in json.loads((HERE/'takes.json').read_text(encoding='utf8'))['takes'].items():
        IMPRESSIONS[key] = [wav[i:i+n] for i,n,*_ in rows]
    hits, sr = sf.read(HERE/'impact.flac')
    IMPRESSIONS['knock'] = [signal.resample_poly(x[round(.0057*sr):], SR, sr)
                            for x in hits.reshape(5, round(.27*sr))]


class Print:
    def __init__(self, duration, rng):
        self.y = np.zeros(frames(duration))
        self.rng = rng

    def add(self, kind, gain, speed, at, decay, lo, hi, take=0, bend=0, swell=0):
        # Change playback speed continuously during the initial compression.
        # Offset and envelope belong to the actual take, never a test oscillator.
        group = IMPRESSIONS[kind]
        raw = group[take % len(group)]
        offset = frames(at)
        t = np.arange(max(0,-offset), len(self.y)-offset) / SR
        pos = SR*speed*(t+bend*.055*(1-np.exp(-t/.055)))
        count = np.searchsorted(pos, len(raw)-1)
        if count < 8:
            return
        t = t[:count]
        x = band(np.interp(pos[:count], np.arange(len(raw)), raw), lo, hi)
        x *= np.minimum(1,t/max(.00036,swell))*np.exp(-t/decay)
        x *= np.minimum(1,(t[-1]-t)/.012)
        start = max(0, offset)
        self.y[start:start+count] += gain*x/(.79*power(x)+.075*max(abs(x)))

    def scatter(self, kind, times, level, rate, decay=.025):
        r = self.rng
        for j, t in enumerate(times):
            self.add(kind, level*(1-j/len(times))**.57, rate*r.uniform(.75,1.28),
                     t+r.uniform(-.004,.004), decay, 380, 10500, r.integers(6))

    def distance(self, energy):
        # A scattering response from recorded fabric texture. Only the
        # material moves away. Keep the pressure below 270 Hz point-like.
        cloth = np.concatenate([IMPRESSIONS['coat'][i] for i in (2,6,4)])
        t = np.arange(len(cloth))/SR
        grain = band(cloth,270,5800)
        # Equalise the texture before convolving. Individual sleeve movements
        # should never come back as a second hit at a fixed delay.
        energy_rms = signal.fftconvolve(grain*grain,
                                        np.ones(384)/384, mode='same')
        grain /= np.sqrt(np.maximum(energy_rms, 1e-8))
        ir = grain*np.exp(-t/.317)*np.clip((t-.021)/.105,0,1)
        ir /= np.linalg.norm(ir)
        for t, v in ((.046,.41), (.087,-.29), (.134,.22), (.209,.18)):
            ir[frames(t)] += v
        wet = signal.oaconvolve(band(self.y,270,6700), ir)[:len(self.y)]
        self.y += energy*power(self.y)*wet/power(wet)

    def finish(self, level, fade=.07):
        x = band(self.y, 34, 14700)
        x *= np.minimum(1, np.arange(len(x))[::-1]/frames(fade))
        # Leave 2 dB of headroom for the codec and the separate armour layer.
        x = np.tanh(.228*x/power(x))
        return x*min(.78/max(abs(x)), level/power(x))


def intake(w, seed):
    """Accelerating cloth and air. Leave a brief pocket before the hit."""
    material, ring, _, rate, first = VOICE[w]
    p = Print(first+.015, np.random.default_rng(seed))
    p.add(material, .51, rate*1.3, 0, .027, 290, 8500, 2)
    p.add('coat', .69, rate, 0, .164, 310, 5600, 3, swell=.035)
    p.add(ring, .71, rate*.91, .009, .17, 385, 6100, 0, bend=-.23)
    p.add('air', .96, .78*rate, first-.045-.106/(.78*rate), .48, 96, 13100)
    p.add('coat', .6, 1.42, first-.100, .145, 890, 12400, 6)
    t = np.arange(len(p.y))/SR
    p.y *= np.interp(t, [0,first*.54,first-.038,first-.009], [.48,.64,1,0])
    return p.finish(.16, .031)


def imprint(key, base):
    """Revoice a foundry take, preserving the original weapon's texture."""
    w, action = key.rstrip('234').split('-', 1)
    if w not in VOICE or action not in (*CUT, 'rise'):
        return None
    if not IMPRESSIONS:
        load()
    i = list(VOICE).index(w)
    alt = int(key.endswith('2'))
    seed = 4530 + 51*i + 17*alt
    if action == 'rise':
        return intake(w, seed)
    seconds, level, decay = CUT[action]
    k = list(CUT).index(action)
    hit = (alt*2+k+i)%4
    p = Print(seconds, np.random.default_rng(seed+k))
    material, ring, chip, r, _ = VOICE[w]
    wave, last, reply = action=='wave', action=='end', action=='reply'
    big = last or action=='cut-d'
    pitch = r*(1.18 if wave else 1.08 if reply else .96 if big else 1.02)
    # Preserve the old hit's patina without duplicating its bass drum.
    old = band(base, 375, 8800)
    n = min(len(old),len(p.y))
    p.y[:n] += old[:n]*np.exp(-np.arange(n)/(SR*.07))*.35/power(old)
    p.add(material, .91, pitch, 0, .047, 185, 11900, hit)
    p.add('knock', .83, 1.02/pitch, .0003, .031, 445, 7700, hit)
    p.add(chip, .43, pitch*.87, .002, .022, 720, 10700, hit+1)
    # One descending low pressure wave, followed by a shorter mid-band
    # shell audible on small speakers. The body/plate bus remains separate.
    p.add('bassdrum', .91 if wave else 1.23, pitch*(.62 if big else .76),
          .003, decay, 37, 130, (k+i)%3, bend=.61)
    p.add('frame', .73, pitch*1.02, .007, .072, 123, 680, alt, bend=.22)
    p.add('coat', .33, .88, .004, .071, 450, 6200, hit)
    if reply:
        p.add('iron', .83, 1.11, .007, .067, 1350, 12500, i)
    if w == 'sword':
        # A whistle of blades passing one after another along the edge.
        p.add('steel', .81, .79, .014, decay*1.45, 510, 9600, alt)
        p.scatter('nick', [.037,.076,.13,.21,.32,.49] if last else [.043,.071], .46, .84)
        if big:
            p.add('steel', .54, .53, .09, .38, 620, 6700, 1, swell=.069)
        if last:
            p.scatter('iron', [.116,.17,.201,.237,.37,.632], .51, .71, .085)
            p.add('clash', .29, .72, .132, .62, 628, 6300, swell=.18)
    elif w == 'dagger':
        # The return cut is a second contact in the recording, never
        # a delayed combat event capable of striking after a cancellation.
        lag = .061 if last else .034 if wave or reply else .049
        p.add('scrape', .79, pitch, 0, .039, 280, 11100, 2)
        p.add('knock', .82, .91, lag, .065, 112, 4600, hit+1)
        p.add('iron', .89, .84, lag+.001, .085, 610, 10500, hit)
        if last:
            p.add('air', .59, .74, .038, .29, 156, 8500)
            p.add('steel', .51, 1.16, .094, .31, 780, 10500, 1)
            p.add('scrape', .38, .52, .159, .287, 650, 7800, 1, bend=-.28)
    elif w == 'spear':
        p.add('log', .98, .81, .003, .071, 136, 4400, hit)
        p.add('iron', .68, .65, .002, .115, 583, 9400, hit)
        p.scatter('wood', [.029,.081,.149,.241,.39] if last else [.031,.058], .39, .73)
        if big:
            p.add('gong', .57, .66, .017, .38, 135, 3900, bend=-.22)
            p.add('air', .65, .73, .018, .215, 130, 7100, bend=-.28)
    elif w == 'bow':
        p.add('wood', .78, .94, .005, .046, 190, 6700, hit)
        p.add('concert', .7, 1.08, .012, decay, 220, 6500, 2, bend=.12)
        # A sizzle of individual falling arrows between the three waves.
        p.scatter('clack', [.019,.054,.086,.111,.162,.201,.253,.31,.37,.46,.58]
                  if last else [.012,.047,.092,.133], .38, 1.01)
        if big:
            p.add('cymbal', .47, .67, .012, .37, 1230, 7600, swell=.084)
            p.add('coat', .61, .46, .003, .26, 210, 4100, 1)
    elif w == 'hammer':
        p.add('skin', .86, .57, .005, .128, 90, 930, hit)
        p.add('log', .71, .58, .016, .062, 153, 6400, hit+1)
        p.scatter('log', [.041,.068,.177,.28,.438] if last else [.041,.084], .47, .66, .042)
        if last:
            p.scatter('wood', [.071,.123,.183,.32,.37,.58,.682], .33, .62, .051)
            p.add('bassdrum', .45, .52, .292, .26, 43, 480, 1, bend=.53, swell=.081)
        if big:
            p.add('gong', .46, .43, .016, .42, 116, 5900, swell=.098)
            p.add('bassdrum', .69, .48, .123, .21, 39, 210, 2, bend=.56)
    elif w == 'bolt':
        p.add('scrape', .67, 1.21, .008, .045, 610, 10700, 2)
        p.scatter('links', [.019,.045,.089,.143,.19,.231,.35] if last else [.018,.049], .52, 1.27)
        if big:
            p.add('march', .56, .61, .067, .121, 110, 5500, 1)
            p.add('clash', .54, .44, .084, .295, 245, 7400, bend=.65)
        if last:
            p.add('march', .39, .45, .192, .135, 105, 3100, 2, bend=.44)
            p.scatter('links', [.149,.173,.235,.242,.383,.52], .37, .92, .048)
    if last:
        p.add('air', .44, .44, .04, .33, 85, 5100)
        p.distance(.225)
    elif big or reply:
        p.distance(.13)
    return p.finish(level)


def check():
    js = (ROOT/'src/audio/foundry.js').read_text(encoding='utf8')
    atlas = json.loads(js.split('=',1)[1].rstrip(' ;\n'))
    data, sr = sf.read(ROOT/'public/sound/foundry.ogg')
    assert sr == SR and data.ndim == 1
    contacts = []
    for key, (start, seconds, *crest) in atlas.items():
        w, part = key.rstrip('234').split('-',1)
        if w not in VOICE:
            continue
        x = data[frames(start):frames(start+seconds)]
        if part=='rise':
            assert crest and crest[0]<VOICE[w][-1], key
        if part not in CUT:
            continue
        attack = np.argmax(abs(x)>.15*max(abs(x)))/SR
        contacts.append((attack, max(abs(x)), power(x)))
        assert attack<.004 and max(abs(x))<.94 and .13<power(x)<.23, key
    assert len(contacts)==54
    print('Encoded contacts', len(contacts), 'min/max onset (ms), peak, RMS40')
    print(np.round(np.array([np.min(contacts,0),np.max(contacts,0)])*[1000,1,1],4))


if __name__ == '__main__' and sys.argv[1:] == ['--check']:
    check()
