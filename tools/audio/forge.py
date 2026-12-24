"""Render original physical-model combat sounds to a gap-isolated mono sound atlas.

Run with Python 3, NumPy, SciPy and soundfile >= 0.13. No input recordings.
Units are seconds, Hz and relative pressure. Preserve the 55 ms silent margins
when encoding so Vorbis block overlap never borrows an adjacent transient.
"""
from pathlib import Path
from zlib import crc32
import json
import numpy as np
import soundfile as sf
from scipy import signal

SR = 44100
TAU = 2 * np.pi
PVP = Path(__file__).resolve().parents[2]
ROOT = PVP / 'public' / 'sound'
GAP = round(.055 * SR)
rng = np.random.default_rng(27)


def r(a, b):
    return rng.uniform(a, b)


def grid(length):
    return np.arange(round(length * SR)) / SR


def band(x, low=0, high=0, order=2):
    kind = 'bandpass' if low and high else 'highpass' if low else 'lowpass'
    freq = [low, high] if low and high else low or high
    f = signal.butter(order, freq, kind, fs=SR, output='sos')
    return signal.sosfilt(f, x)


def texture(t, low, high):
    x = band(rng.standard_normal(len(t)), low, high)
    return x / (np.std(x) + 1e-10)


def ring(t, hz, *formants):
    # Resonator cluster with bandwidth proportional to each resonator frequency.
    x = np.zeros_like(t)
    for q, gain, spread in formants:
        x += texture(t, hz*q*(1-spread), hz*q*(1+spread)) * gain
    return x


def env(t, rise, decay):
    return -np.expm1(-t / rise) * np.exp(-t / decay)


def wave(f):
    return np.sin((TAU / SR) * np.cumsum(f) + r(0, TAU))


def track(t, *levels):
    return np.interp(t, np.linspace(0, t[-1], len(levels)), levels)


class Take:
    def __init__(self, length):
        self.mix = np.zeros(round(SR * length))

    def add(self, at, x):
        size = min(len(x), len(self.mix) - round(SR * at))
        if size <= 0:
            return
        # Smooth the splice at the far end, never smear an attack.
        n = min(size // 3, 170)
        y = self.mix[round(SR * at):][:size]
        y += x[:size]
        if n:
            y[-n:] -= x[size-n:size] * np.linspace(0, 1, n)

    def puff(self, at, vol, low, high, decay, rise=.0005):
        t = grid(5*decay + rise)
        self.add(at, vol * env(t, rise, decay) * texture(t, low, high))

    def cloud(self, at, vol, low, high, d, rough=.3):
        t = grid(d)
        x = texture(t, low, high)
        self.add(at, vol * x * np.sin(t*np.pi/d)**1.8 *
                 np.exp(rough*np.tanh(texture(t, 0, 27))))

    def grains(self, at, vol, d, n, hz, length, fall=2.3):
        # Distinct impacts within one break. Scale resonant frequency and
        # decay together as for small pieces of wood, gravel or ice.
        for pos in np.sort(rng.random(n)**1.5):
            amp = r(.28, 1) * vol * np.exp(-fall * pos)
            pitch = hz * r(.55, 1.6)
            tail = length * hz/pitch * r(.64, 1.25)
            t = grid(tail*4 + .002)
            x = texture(t, pitch*.51, min(pitch*2.83, 18750))*.7
            x += np.sin(t*TAU*pitch) + .33*np.sin(t*TAU*pitch*1.72)
            self.add(at + pos*d, amp*x*env(t, .00017, tail))

    def body(self, at, vol, bottom=73, decay=.079):
        # A hard stop followed by a membrane settling at much lower tension.
        t = grid(decay*5)
        f = bottom * (1 + 2.7*np.exp(-t/.0063) + .67*np.exp(-t/(decay*.4)))
        p = wave(f) + .45*wave(f*1.69 + 11) + .24*wave(f*2.36 + 22)
        self.add(at, vol*np.tanh(p*1.6)*env(t, .0018, decay))
        self.puff(at, .51*vol, bottom*1.2, bottom*5.7, decay*.62)
        self.puff(at+.008, .29*vol, bottom*.56, bottom*1.79, decay*1.25, .009)

    def crack(self, at, vol, hz=2600, tail=.012):
        self.puff(at, vol, hz*.45, min(15600,hz*2.78), tail, .00017)
        self.puff(at+r(.002, .008), vol*.57, hz*.18, hz*1.1, tail*1.72)
        self.grains(at+.004, vol*.88, tail*4, 9, hz*1.37, .0027)

    def steel(self, at, vol, hz, tail, long=False):
        # A flexural mode series, two detuned plates and a bowed friction bed.
        modes = [1, 1.49, 2.31, 3.76, 4.88, 6.72, 8.97, 10.23, 14.07]
        if long:
            modes = [1, 2.012, 2.967, 4.08, 5.41, 6.78, 8.05, 9.84, 12.72]
        for i, ratio in enumerate(modes):
            h = ratio * hz * r(.991, 1.009)
            if h > 14000:
                break
            decay = tail * r(.63,1.25) / (1 + i*.18)
            t = grid(decay*5)
            vibrato = 1 + r(.003, .013)*np.exp(-t/.042)
            a = wave(h*vibrato) + .7*wave(h*vibrato*r(.993,1.009)+r(1,7))
            gain = vol*r(.68, 1.03)/(1+i*.34)
            self.add(at, gain*env(t, .00043, decay)*a)
        self.puff(at, .66*vol, hz*1.5, min(14600,hz*8), tail*.22)

    def scrape(self, at, vol, d, start, end, width=1):
        t = grid(d)
        a = t/d
        freq = start * (end/start)**a
        drift = texture(t, 0, 33)
        dry = sum(wave(freq*(1+drift*.035)*j) / (j**.75) for j in (1, 1.21, 2.03, 3.16))
        pulse = np.clip(.8 + .65*texture(t, 13, 188), .1, 1.3)
        rough = texture(t, start*.6, min(16000, max(start,end)*2.6))
        self.add(at, vol*np.sin(a*np.pi)**width * pulse * (.64*dry+rough))

    def swing(self, at, vol, d, hz, bite=.2):
        # Turbulent air across the blade. High frequencies briefly open up
        # at the nearest point then close off faster than the pressure wave.
        t = grid(d)
        speed = t / d
        rip = np.exp(.18*texture(t, 0, 32))
        impulse = np.exp(-((speed-.4)/.294)**2)
        f = np.interp(speed, [0,.28,.42,.63,1], [1,1.7,1.44,.81,.47]) * hz
        whistle = wave(f*(1+.032*texture(t,0,41))) + .62*wave(f*2.675)
        edge = ring(t, hz, (1,.86,.54), (2.69,.39,.41), (5.04,.25,.33))
        hiss = texture(t, 2200, 12300)
        env_air = np.sin(speed*np.pi)**1.3
        self.add(at, vol*env_air*rip*(impulse*(edge+whistle*bite)
                                      + .31*hiss*impulse**4))
        self.cloud(at+.059*d, vol*.56, hz*.22, hz*.81, d*1.1)

    def rubble(self, at, vol, size=1):
        self.grains(at, vol, size*.37, 25, 311/size, .011*size)
        self.grains(at+.027, .7*vol, size*.64, 63, 1678/size, .006*size)
        self.puff(at, .43*vol, 152, 1123, size*.079)
        self.puff(at+.012, .26*vol, 1104, 5190, size*.11)

    def peal(self, at, vol, length=.97):
        self.body(at,.97*vol,r(46,62),.107)
        self.puff(at+.019, vol*.56, 36, 143, length*.23, .024)
        t=grid(length)
        peaks = .21 + .84*np.abs(texture(t,0,7))
        tail = .41*texture(t,85,305) + .25*texture(t, 251,911) + .11*texture(t,630,2801)
        self.add(at, vol*tail*peaks*env(t,.016,length*.26))

    def burn(self, at, vol, d):
        t = grid(d)
        x = texture(t,97,476) + .61*texture(t,637,2180) + .22*texture(t,2047,7021)
        flutter = .07 + np.abs(texture(t,1,23))
        self.add(at, vol*x*flutter*env(t,.032,d*.36))
        self.grains(at+.015, vol*.55, d, round(108*d), 2780,.0023,1.6)

    def bolt(self, at, vol, d=.29):
        # A discharge follows an ionisation channel before the main return.
        self.crack(at, vol*.75, 3721, .007)
        for i in range(6):
            amp = vol*np.exp(-.24*i)
            off = at+d*(.013+i*r(.085,.14))
            self.puff(off, amp, 711, 7050, r(.004,.021))
            self.puff(off, amp*.63, 240, 825, .02)
        self.scrape(at, vol*.34, d*.67, 2781, 417, 1.65)
        self.grains(at, vol*.79,d,44,2564,.0024)

    def voice(self, at, vol, d, freq):
        # Airflow pulses through two coupled, irregular vocal folds.
        t=grid(d)
        f = freq*track(t,.69,1.13,1.57,1.42,1.39,1.15,1.29,.91,.79,.62)
        f *= 1 + .059*texture(t,0,26) + .011*texture(t,0,109)
        voiced = np.zeros_like(t)
        for ratio in [1, .7071]:
            phase = (np.cumsum(f*(ratio+.04*texture(t,0,43)))/SR)%1
            voiced += (1-phase)**11 - .093
        voiced += .083 * texture(t,125,2802)
        voice = np.zeros_like(t)
        for hz,w,q in [(358,.73,3.6),(719,1,4.5),(1020,.66,3.4),(2116,.53,4.3),(3562,.15,2)]:
            b,a=signal.iirpeak(hz*r(.88,1.12),q,SR)
            voice += w * signal.lfilter(b,a,voiced)
        out = np.tanh(voice*3.7) + .85*band(voiced,48,420)
        out *= 1 + .17*texture(t,0,12)
        self.add(at, vol*out*track(t,0,.92,1,1,.76,.77,.49,.23,0))


# Blade speed, air colour, main bending mode, contact mass (low Hz = heavy).
WEAPONS = {
    'sword': (.229,485,1073,99), 'dagger': (.161,738,1552,138),
    'spear': (.249,367,755,87), 'hammer': (.323,247,303,63),
    'bow': (.231,572,383,117), 'bolt': (.187,658,647,108),
}
BURSTS = {'sword':[.14,.36,.59], 'dagger':[.19,.39], 'spear':[.34],
          'hammer':[.26,.62], 'bow':[.32,.56,.8], 'bolt':[.18,.44,.68]}


def twang(s,at,v,hz):
    # Short plucked string with a sharp loss of tension and a flexing limb.
    t=grid(.29)
    f=hz*(1+.32*np.exp(-t/.017)-.12*t/.29)
    for i in range(1,9):
        s.add(at,v/i**.62 * wave(f*i*(1+.004*i**2))*env(t,.0006,.103/i**.42))
    s.crack(at,v*.44,1806,.006)
    s.grains(at+.017,v*.41,.092,8,808,.005)


def weapon_swing(w):
    d,hz,metal,mass=WEAPONS[w]
    s=Take(.52)
    if w in ('bow','bolt'):
        twang(s,0,.86,r(157,179) if w=='bow' else r(242,277))
        s.swing(.009,.38,d,hz,.4)
        s.scrape(.066,.116,.185,r(1683,2099),423,.86)
        if w=='bolt':
            s.steel(.013,.27,metal,.047)
            s.bolt(.001,.43,.115)
    else:
        s.swing(0,1,d*r(.96,1.12),hz*r(.82,1.22),.12 if w=='hammer' else .27)
        s.puff(.011,.17,440,3170,d*.32,.014)
        if w=='dagger':
            s.swing(.054,.54,.149,hz*1.29)
        if w=='sword':
            s.scrape(.032,.21,.154,1127,2390)
            s.steel(.06,.14,r(1175,1511),.093)
        if w=='spear':
            s.cloud(.037,.36,160,636,.268)
            s.scrape(.043,.25,.173,r(701,1011),275)
        if w=='hammer':
            s.grains(.01,.11,.145,16,385,.009)
            s.cloud(0,.83,76,178,.289)
            s.rubble(.087,.15,.65)
    return s


def contact(w):
    _,hz,metal,mass=WEAPONS[w]
    s=Take(.53)
    h=metal*r(.87,1.12)
    s.body(.001,1.21,mass*r(.91,1.05),r(.045,.078))
    s.puff(0,.69,193,994,.041)
    s.crack(0,.68,3650 if w in ('sword','dagger','bolt') else 1970,r(.007,.012))
    s.puff(.01,.22,87,306,r(.061,.088))
    if w=='sword':
        s.steel(.003,.4,h,.107)
        s.steel(.02,.165,1.74*h,.097)
        s.scrape(.003,.41,.122,2351,690)
    elif w=='spear':
        s.grains(.001,.61,.105,14,665,.009)
        s.steel(.004,.37,h,.092)
        s.scrape(.005,.24,.144,1342,541)
        s.puff(.013,.41,1432,5826,.046)
    elif w=='dagger':
        s.steel(.001,.37,h,.072)
        s.swing(.002,.62,.183,794,.29)
        s.grains(.013,.41,.075,9,1830,.003)
    elif w=='bow':
        s.grains(.002,.73,.087,19,1179,.005)
        s.puff(.006,.36,313,578,.067)
        s.steel(.007,.18,h,.047)
    elif w=='hammer':
        s.rubble(.003,.68,.83)
        s.steel(.004,.37,h,.097)
        s.body(.018,.72,75,.11)
    elif w=='bolt':
        s.bolt(.018,.46,.191)
        s.steel(.007,.33,h,.068)
    return s


def technique(w,ultimate=False):
    # Ultimates open on the cast and crest on the arena's pulse clock.
    # Contact confirmations remain separate, so a miss has no flesh thud.
    times=BURSTS[w] if ultimate else [0]
    s=Take(times[-1]+(1.49 if ultimate else .95))
    if ultimate:
        rise=times[0]
        s.swing(0,.75,rise*1.89,247)
        s.scrape(.002,.23,rise,355,1140,.79)
        s.body(.001,.6,132,.057)
        s.puff(0,.17,2200,5111,rise*.47)
        if w=='spear':
            s.voice(.011,1.41,1.37,79)
        if w=='hammer':
            s.grains(0,.34,.48,28,530,.011)
        if w=='bolt':
            s.bolt(.012,.4,rise)
        if w=='bow':
            twang(s,0,.63,243)
            s.burn(.043,.38,.62)
        if w=='sword':
            s.steel(.003,.39,739.99,.34,True)
        if w=='dagger':
            s.scrape(0,.43,.14,3171,754)
    for i,t in enumerate(times):
        last=i==len(times)-1
        v=1 if last else .63+i*.086
        if ultimate and last:
            s.peal(t,.89 if w in ('hammer','spear','bolt') else .61)
        if w=='sword':
            # A descending fan of separate blades. Scattered high overtones
            # hang in the air after the third horizontal cut.
            s.swing(t,.71*v,.248,454+53*i)
            s.crack(t,.44*v,2645)
            for j in range(6):
                p=t+.013*j
                h=[1175,880,739.99,587.33,440,293.66][j]
                s.steel(p,.19*v,h,.196 if last else .107,True)
                s.scrape(p,.161*v,.242,r(1286,2849),r(401,1110))
            s.puff(t,.48*v,275,921,.13)
            s.grains(t+.081,.19*v,.491,14,3310,.017)
        elif w=='dagger':
            for j in range(2):
                s.scrape(t+j*.071,.48*v,.155,2874,671 if j else 1539)
                s.swing(t+j*.071,.73*v,.137,755+j*181,.46)
                s.steel(t+j*.067,.24*v,1617+j*314,.063)
            s.puff(t,.37*v,3360,8130,.071)
            s.steel(t+.084,.19*v,1318.51,.208,True)
            s.cloud(t+.021,.33*v,131,471,.288)
            s.body(t,.73*v,109)
        elif w=='spear':
            s.swing(t,.81,.361,348,.45)
            s.puff(t,.72,220,1019,.15)
            s.crack(t,.88,2061)
            s.steel(t,.39,587,.23)
            s.steel(t+.02,.43,293,.19)
            s.scrape(t+.023,.27,.245,968,2113)
            s.rubble(t+.029,.62)
        elif w=='bow':
            if not ultimate:
                twang(s,0,.73,221)
            s.burn(t,.49*v,.76)
            s.scrape(t+.008,.23*v,.341,1330,264)
            s.cloud(t,.36*v,146,412,.358)
            s.body(t,.78*v,83,.108)
            s.crack(t,.36*v,2809)
            for j in range(3):
                s.swing(t+j*.052,.42*v,.275,428+j*123,.51)
        elif w=='hammer':
            s.rubble(t,1.23*v,1.3 if last else .94)
            s.steel(t,.57*v,183,.15)
            s.body(t,1.4*v,68,.138)
            s.crack(t,.87*v,942,.032)
            s.body(t+.063,.65*v,52,.17)
        elif w=='bolt':
            s.bolt(t,.75*v,.293)
            s.steel(t+.035,.19*v,522,.099)
            s.scrape(t+.028,.19*v,.269,870,1871,.8)
            s.bolt(t+.081,.52*v,.171)
            s.peal(t+.008,.77*v,.63)
            s.puff(t+.059,.36*v,255,1102,.137)
    return s


SHORT = {'flesh','armor','guard','snap','rush','land','spark','stone','twang'}
LONG = {'finisher','quake','thunder','dragon','chime','charge','light'}
VARIANTS = {'flesh','armor','guard','parry','rush','stone','land','snap','shatter','spark'}


def accent(k):
    s=Take(.63 if k in SHORT else 1.28 if k not in LONG else 2.09)
    if k=='flesh':
        s.body(.001,1.37,r(83,105),.06)
        s.puff(0,.83,282,949,.035)
        s.crack(.001,.58,1407,.009)
        s.grains(.004,.62,.112,23,808,.007)
        s.grains(.002,.29,.069,19,2525,.004)
    elif k=='armor':
        s.crack(0,1,3497,.009)
        s.steel(.001,.58,r(510,713),.109)
        s.steel(.002,.32,r(1150,1591),.094)
        s.steel(.046,.19,r(770,913),.049)
        s.grains(0,.49,.116,23,2574,.0044)
        s.body(.001,.71,116,.047)
    elif k=='crush':
        s.body(0,1.68,61,.099)
        s.grains(0,1.22,.154,13,387,.009)
        s.crack(.005,.97,1421,.024)
        s.peal(.027,.64,.69)
        s.puff(.015,.59,159,642,.115)
    elif k=='quake':
        s.peal(0,1.34,1.78)
        s.puff(.001,.63,155,741,.16)
        s.rubble(.007,.89,1.41)
        s.rubble(.267,.47,1.19)
        s.grains(.29,.32,1.26,34,430,.023)
        s.peal(.453,.34,.94)
    elif k=='snap':
        s.crack(0,1,r(1667,3013),.006)
        s.grains(.002,.63,.047,9,1080,.0031)
        s.grains(.001,.53,.053,9,608,.0051)
        s.puff(.001,.83,224,686,.012)
        s.grains(.031,.18,.142,6,1645,.007)
    elif k=='guard':
        s.body(.002,1.16,r(116,147),.057)
        s.steel(.001,.66,r(271,343),.08)
        s.steel(.029,.41,r(563,711),.058)
        s.crack(.001,.83,1715,.013)
        s.grains(.004,.59,.109,14,1598,.008)
    elif k=='parry':
        # Separate crossguard clack and blade chatter from the harmonic ring.
        s.crack(.001,.82,3556,.014)
        s.crack(.032,.53,2986,.007)
        s.body(.001,1.17,94,.105)
        s.steel(.001,.45,r(922,1111),.198)
        s.steel(.019,.31,1479.98,.231,True)
        s.steel(.061,.24,1174.66,.214,True)
        s.scrape(.014,.31,.157,1537,3221)
        s.grains(.042,.35,.33,47,3471,.0045)
    elif k=='perfect':
        # Time folds in, hangs, then the trailing air moves outward.
        s.swing(.001,.94,.238,487,.31)
        s.cloud(.061,.59,42,146,.366)
        s.steel(.037,.23,880,.318,True)
        s.steel(.116,.19,1318.5,.347,True)
        s.scrape(0,.37,.145,1940,541)
        s.swing(.162,.37,.389,211,.31)
        s.cloud(.112,.24,1140,4796,.485)
    elif k=='finisher':
        s.crack(.001,.91,1932,.024)
        s.body(.001,1.62,71,.09)
        s.swing(0,.64,.21,255)
        s.steel(.007,.34,438,.28)
        s.steel(.018,.23,880,.43,True)
        s.peal(.019,1.17,1.38)
        s.rubble(.009,.57)
        s.grains(.103,.27,.757,35,2866,.019)
    elif k=='riposte':
        s.crack(0,.88,2753,.012)
        s.steel(.007,.45,697,.137)
        s.scrape(.002,.51,.151,2620,417)
        s.body(.001,1.32,98,.083)
        s.swing(0,.67,.253,436)
        s.steel(.056,.26,1175,.21,True)
        s.grains(.03,.63,.199,33,1762,.007)
    elif k=='rush':
        s.swing(.001,.87,r(.255,.319),r(241,349))
        s.cloud(.002,.35,2601,9371,.184)
        s.grains(.016,.34,.148,39,1700,.002)
        s.cloud(.086,.26,627,4048,.347)
    elif k=='land':
        s.body(.001,1,r(69,96),.075)
        s.puff(.002,.61,312,1151,.071)
        s.rubble(.004,.57,r(.57,.97))
        s.grains(.027,.39,.29,16,438,.008)
    elif k=='hook':
        s.crack(0,.93,2401,.014)
        s.steel(0,.61,698,.057)
        s.swing(.01,.71,.316,451,.34)
        for i in range(16):
            p=.022 + i*.013 + i*i*.00058
            s.steel(p,.196*np.exp(-i*.093),r(1250,2453),.018)
        s.scrape(.013,.32,.399,990,389)
    elif k=='fire':
        s.burn(.001,.81,1.11)
        s.body(.001,.74,69,.112)
        s.swing(0,.67,.365,301)
        s.crack(0,.38,1663,.024)
        s.grains(.029,.49,.75,61,2329,.0022)
    elif k=='ice':
        s.crack(.001,.68,3811,.012)
        s.grains(.001,.83,.43,52,3238,.009)
        s.grains(.012,.42,.64,43,4597,.006)
        s.puff(.008,.44,1047,8510,.115)
        for i in range(12):
            s.steel(i*.018,.19/(1+i*.14),r(1550,3300),r(.06,.177),True)
        s.body(.001,.63,158,.054)
    elif k=='spark':
        s.bolt(.001,1,r(.16,.34))
        s.grains(.009,.57,.38,22,4336,.004)
    elif k=='tide':
        s.puff(.002,.74,130,493,.19)
        s.puff(.022,.46,882,11567,.21,.04)
        s.cloud(.023,.51,291,1294,.401)
        s.cloud(.173,.27,2390,9803,.59)
        # A cascade of contracting cavities makes a broad liquid spray.
        for i in range(119):
            p=r(0,1)**1.5
            t=grid(r(.008,.045))
            f=r(261,2153) * (1+.62*p)
            s.add(.012+.81*p, .32*np.exp(-1.79*p)*env(t,.0005,.009)*wave(f*(1+55*t)))
    elif k=='light':
        s.swing(.001,.67,.495,531,.13)
        s.puff(.001,.4,431,1465,.19,.031)
        for i,h in enumerate([293.66,440,587.33,880,1318.51,1479.98]):
            s.steel(.007+i*.049,.28/(1+i*.23),h,.36,True)
        s.grains(.114,.25,.756,43,2455,.019)
    elif k=='thunder':
        s.bolt(0,.73,.209)
        s.peal(.014,1.26,1.63)
        s.peal(.177,.73,1.19)
        s.peal(.408,.47,.97)
        s.puff(.011,.73,148,832,.165)
        s.grains(.021,.64,.39,19,875,.011)
    elif k=='beast':
        s.voice(0,1.27,.83,139)
        s.burn(.015,.31,.68)
        s.puff(0,.37,266,2427,.22)
    elif k=='dragon':
        s.voice(0,1.21,1.87,79)
        s.voice(.172,.43,1.27,143)
        s.burn(.037,.38,1.43)
        s.peal(.123,.46,1.68)
    elif k=='stone':
        s.rubble(0,1.02,r(.65,.98))
        s.puff(.001,.54,330,2300,.039)
        s.body(.003,.72,96,.067)
    elif k=='shatter':
        s.crack(.001,.77,2701,.013)
        s.grains(.001,.77,.175,27,1589,.007)
        s.grains(.004,.81,.53,64,2964,.011,1.57)
        s.grains(.057,.51,.59,38,4227,.009,1.74)
        s.puff(.003,.37,387,7821,.23)
        s.body(0,.58,134,.067)
        for i in range(6):
            s.steel(.014+i*r(.019,.067),.23/(1+.23*i),r(1053,3714),.072)
    elif k=='twang':
        twang(s,0,.93,222)
        s.puff(.003,.41,623,4500,.06)
    elif k=='chime':
        for at,hz,amp in [(0,587.33,.45),(.073,880,.39),(.145,1174.66,.31),(.224,1760,.2)]:
            s.steel(at,amp,hz,.33,True)
        s.swing(.001,.33,.281,390)
        s.puff(.002,.39,1421,7826,.086)
        s.grains(.051,.27,.433,43,2951,.007)
    elif k=='charge':
        s.scrape(.001,.31,.702,164,598)
        s.cloud(0,1,82,254,.876)
        s.cloud(.179,.72,423,2905,.549)
        s.cloud(.231,.41,771,4902,.577)
        s.grains(.183,.37,.463,44,1914,.007,.13)
        s.steel(.517,.27,440,.193,True)
        s.swing(.476,.49,.476,424,.36)
    else:
        raise KeyError(k)
    return s


def early_reflections(x,wet):
    # Mono early reflections keep their shape after the runtime stereo pan.
    t=grid(.642)
    impulse=texture(t,134,5381)*env(t,.012,.118)
    impulse*=.85/np.linalg.norm(impulse)
    for tap,amp in [(.011,.48),(.019,.37),(.031,-.28),(.043,.25),(.061,-.19)]:
        impulse[round(SR*tap*r(.88,1.13))] += amp
    return x + wet*signal.fftconvolve(x,impulse)[:len(x)]


def loudest(x):
    # Maximum 40 ms rectangular RMS, with 5 ms overlap steps.
    frame=round(.04*SR)
    en=np.cumsum(np.r_[0,x*x])
    return np.sqrt(np.max(en[frame::220] - en[:-frame:220])/frame)


def master(s,name):
    x=s.mix
    wet=.17 if name.endswith(('hit','swing')) or name in SHORT else .32
    x=early_reflections(x,wet)
    x=band(x,36,14830,3)
    x=x-.24*band(x,3300,6600)+.14*band(x,96,324)
    x=x/np.max(np.abs(x))
    # Compress only enough to retain sharp transient edges on small speakers.
    target=.176
    lo,hi=.12,5.7
    for j in range(10):
        sat=(hi+lo)*.5
        y=np.tanh(sat*x)*(.748/np.tanh(sat))
        if loudest(y)<target:
            lo=sat
        else:
            hi=sat
    y*=min(1,.183/loudest(y))
    y[:8]*=np.linspace(0,1,8)
    y[-1100:]*=np.linspace(1,0,1100)
    end=min(len(y),np.flatnonzero(abs(y)>.0013)[-1]+round(.024*SR))
    y=y[:end]
    y[-240:]*=np.linspace(1,0,240)
    return y.astype('float32')


def keys(legacy=False):
    # Keep the old design available for offline comparison. Do not make
    # browsers decode unused synthetic attacks alongside the recorded bank.
    if legacy:
        for w in WEAPONS:
            for kind in ['swing','hit','art','ult']:
                yield w+'-'+kind, 3 if kind in ('swing','hit') else 1
    for k in ('flesh armor crush quake snap guard parry perfect finisher riposte '
              'rush land hook fire ice spark tide light thunder beast dragon stone '
              'shatter twang chime charge').split():
        if not legacy and k in ('guard','crush','parry','perfect','twang','tide','light'):
            continue
        yield k, 3 if k in VARIANTS else 1


def render(legacy=False):
    global rng
    markers={}
    data=[np.zeros(GAP,dtype='float32')]
    frames=GAP
    for name,variants in keys(legacy):
        for i in range(variants):
            key=name + (str(i+1) if i else '')
            rng=np.random.default_rng(crc32(key.encode()))
            if '-' in name:
                weapon,kind=name.split('-')
                s=(weapon_swing(weapon) if kind=='swing' else contact(weapon) if kind=='hit'
                   else technique(weapon,kind=='ult'))
            else:
                s=accent(name)
            y=master(s,name)
            markers[key]=[round(frames/SR,7),round(len(y)/SR,7)]
            data.extend([y,data[0]])
            frames+=len(y)+GAP
    return markers,np.concatenate(data)


def encode(data,path):
    # Small writes also work on Windows with the default thread stack.
    with sf.SoundFile(path,'w',SR,1,format='OGG',subtype='VORBIS',compression_level=.18) as out:
        for i in range(0,len(data),4096):
            out.write(data[i:i+4096])
    x,sr=sf.read(path)
    assert sr==SR and x.shape==data.shape
    return x


def main():
    ROOT.mkdir(exist_ok=True,parents=True)
    markers,data=render()
    path=ROOT/'forge.ogg'
    x=encode(data,path)
    for key,(start,d) in markers.items():
        a,b=round(start*SR),round((start+d)*SR)
        pk=np.abs(x[a:b]).max()
        data[a:b]*=min(1,.783/pk)
    x=encode(data,path)
    assert np.isfinite(x).all() and np.max(np.abs(x)) < .98
    rows=[]
    for key,(start,d) in markers.items():
        a,b=round(start*SR),round((start+d)*SR)
        y=x[a:b]
        peak=20*np.log10(np.max(np.abs(y)))
        rms=20*np.log10(loudest(y))
        assert rms > -24 and np.max(abs(x[b+915:b+1398]))<.001
        print(f'{key:<15} {d:.3f}s  peak {peak:5.1f}  rms40 {rms:5.1f}')
        rows.append('  '+json.dumps(key)+': '+json.dumps([start,d]))
    prefix='// Generated by tools/audio/forge.py. Start and length in seconds at 44100 Hz.\n'
    source=prefix+'export const forge = {\n'+',\n'.join(rows)+'\n};\n'
    (PVP/'src/audio/forge.js').write_text(source,encoding='utf-8')
    print(f'{len(markers)} takes, {len(data)/SR:.3f} s, {path.stat().st_size} bytes')


if __name__=='__main__':
    main()
