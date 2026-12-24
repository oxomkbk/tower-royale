"""Original music for the Cloud Highlands game.

Lantern Court (lobby) is 16 bars at 90 BPM. Pass Through Clouds (field,
drums, surge, climax) is 32 bars at 120 BPM with one shared transport. Returning
Crane (win) and River at Dusk (lose) are one-shots with a full decay.

Cache the acoustic takes once with 'python tools/audio/score_players.py --fetch'.
Run from pvp with 'python tools/audio/score.py'. An optional list of stem
names limits the render. Use --check to audit already rendered files.
Requires numpy, scipy and soundfile >= 0.13.
All times in composition functions are quarter notes (4 per bar).
"""
import sys
import numpy as np
from score_stage import Stage, SR, OUT, sf

# Harmonic map shared by the four synchronous 32-bar layers. Bass, open
# fifth, inner part, top part, four notes for the zither's broken chords.
H={
  'd':(38,45,53,57,62,65,69,74),
  'b':(34,41,50,57,58,62,65,69),
  'f':(41,48,53,57,60,65,69,72),
  'c':(36,43,52,55,60,64,67,72),
  'g':(31,38,50,53,58,62,67,70),
  'a':(33,40,49,55,57,61,64,69),
  'm':(33,40,48,55,57,60,64,69),
  's':(33,40,50,55,57,62,64,69),
  'D':(38,45,54,57,62,66,69,74),
  'G':(31,38,50,55,59,62,67,74),
  'A':(33,40,49,57,61,64,69,73),
  'B':(35,42,50,54,59,62,66,71),
  'E':(40,47,55,59,62,64,67,71),
}
CH='dbfcdbga'+'bcdfbgsa'+'gbdcbcsa'+'dbfcbgsa'
HOME='DGBADGAA'+'BGDEBGAD'


def strings(s,i,key,v=1):
    chord=H[key]
    p=s.play
    for j,(pan,level) in enumerate(zip((-.16,.32,-.52,.51),(.59,.29,.48,.36))):
        p('cello' if chord[j]<57 else 'violin',i*4,chord[j],4.1,v*level,pan,.46)
    p('violin',i*4+.24,chord[2]+12,3.7,.27*v,.67,.61)
    p('strings',i*4+.27,chord[2]+12,3.66,.15*v,-.64,.74,delay=.02)


def run(s,start,notes,k='harp',v=.31,pan=-.51,gap=.084):
    for j,n in enumerate(notes):
        s.play(k,start+j*gap,n,1.45,v*(.72+.28*j/len(notes)),pan+j*.049,.56)


def line(s,first,phrases,v,pan=.08,k='bamboo'):
    # (pitch, duration in eighth notes). Zero denotes a rest.
    for i,bar in enumerate(phrases):
        t=4*(i+first)
        for j,(n,d) in enumerate(bar):
            if n:
                level=v*(1.08 if d>=3 else .84 if d<2 else 1)
                if k in ('bamboo','reed'):
                    sound='reed' if j==0 or d>=3 and i%2 else 'bamboo'
                    s.play('flute',t-.047,n,.474*d,level*.94,pan,.5)
                    s.play(sound,t,n,.46*d,level*.184,-pan,.61)
                elif k=='harp':
                    s.play('concert',t,n,d*.51,level*.92,pan,.42)
                    s.play(k,t,n,d*.46,level*.28,-pan,.54,delay=.012)
                else:s.play(k,t,n,d*.46,level,pan,.62)
            t+=d*.5
        assert t==4*(i+first+1),(i,t)


# Battle motif in sixteenths. On the pickup the second A anticipates
# the jump to D by a single semiquaver. Keep the same point of arrival
# across layers, including when the higher parts enter mid-phrase.
LEAP=[(69,3),(69,1),(74,5),(72,1),(74,2),(77,3),(76,1)]
REPLY=[(74,3),(74,1),(77,4),(79,2),(77,2),(74,3),(72,1)]
CALL=[
    LEAP,REPLY,
    [(69,3),(69,1),(72,5),(74,1),(77,2),(81,3),(79,1)],
    [(79,6),(76,2),(72,4),(0,2),(67,2)],
    LEAP,[(74,3),(74,1),(77,5),(74,1),(72,2),(69,4)],
    [(70,3),(74,1),(79,5),(77,3),(74,4)],
    [(73,7),(69,3),(0,2),(64,2),(69,2)],
]
ANSWER=[
    [(77,3),(77,1),(81,4),(82,3),(81,1),(77,2),(74,2)],
    [(79,3),(79,1),(84,6),(81,2),(79,2),(76,2)],
    [(77,6),(76,2),(74,3),(72,1),(69,4)],
    [(72,5),(74,1),(77,2),(81,6),(0,2)],
    [(82,3),(81,1),(77,4),(74,6),(77,2)],
    [(79,3),(77,1),(74,4),(70,6),(74,2)],
    [(76,4),(74,3),(76,1),(81,6),(79,2)],
    [(76,4),(73,4),(69,3),(0,3),(69,2)],
]
RIDGE=[
    [(67,6),(70,2),(74,6),(0,2)],
    [(65,3),(65,1),(70,6),(69,2),(65,2),(62,2)],
    [(69,6),(72,2),(74,6),(77,2)],
    [(76,4),(74,2),(72,2),(67,4),(0,4)],
    [(65,3),(65,1),(70,5),(69,1),(70,2),(74,4)],
    [(67,3),(67,1),(72,5),(70,1),(72,2),(76,4)],
    [(69,3),(69,1),(74,3),(74,1),(76,3),(76,1),(81,4)],
    [(79,3),(76,1),(73,4),(0,4),(64,2),(69,2)],
]
CROWN=[
    LEAP,REPLY,
    [(69,3),(69,1),(72,5),(69,1),(72,2),(77,3),(76,1)],
    [(76,6),(74,2),(72,4),(0,2),(67,2)],
    [(70,3),(70,1),(74,5),(72,1),(74,2),(77,4)],
    [(79,4),(77,2),(74,2),(70,6),(74,2)],
    [(76,3),(76,1),(81,5),(79,1),(81,2),(86,4)],
    [(85,5),(81,1),(76,2),(73,4),(0,4)],
]
THEME=CALL+ANSWER+RIDGE+CROWN


def tune(i):
    t=4*i
    for n,d in THEME[i]:
        if n:yield t,n,d*.25
        t+=d*.25
    assert t==4*(i+1),i


def field():
    """Solo flute, harp and a dark string choir, also playable on their own."""
    s=Stage(timed=True)
    p=s.play
    for i,key in enumerate(CH):
        t=i*4
        chord=H[key]
        rise=20<=i<=22
        # Inner voices change bow within the bar while the bass sustains.
        for j,(pan,level) in enumerate([(-.16,.74),(.36,.31),(-.62,.51),(.61,.43)]):
            n=chord[j]
            p('cello' if n<57 else 'violin',t,n,3.91 if j<2 else 2.47,
              level,pan,.38)
            if j>1:
                p('violin',t+2.5,n+(12 if j==2 else 0),1.4,level*.74,-pan,.45)
        p('concert',t,chord[0]+12,2.4,1.38,-.24,.33)
        patterns=(
            [(2,1),(6,2),(8,4),(11,3),(14,4)],
            [(2,1),(4,3),(7,4),(10,5),(12,4),(14,3)],
            [(3,1),(6,4),(8,5),(10,4),(14,2)],
            [(2,1),(6,3),(8,4),(11,2)],
        )
        for j,(step,part) in enumerate(patterns[i%4]):
            if 16<=i<20 and j%2:continue
            pitch=chord[part]+(12 if part<2 else 0)
            p('concert',t+step*.25,pitch,1.08,.5 if j%2 else .66,.4,.38)
            if step in (6,10,14):p('lute',t+step*.25,pitch,.69,.21,.57,.38)
        for u,n,d in tune(i):
            # The airy layer outlines just the long notes. On a full mix
            # this frees the lead-in for the brass and short bow strokes.
            if d<.49:continue
            pitch=n-12 if 8<=i<16 or n>79 else n
            harp=(8<=i<12 or 16<=i<20 or i>=28)
            v=1.08 if d>.85 else .81
            p('concert' if harp else 'flute',u,pitch,d*.94,v,-.23,.45)
            if not harp and d>=.75:
                p('concert',u,pitch-12,.87,.56,.41,.41)
            if harp and d>=1:
                p('flute',u,pitch,d*.92,.53,.27,.51)
        if i in (2,6,9,13,18,26,29):
            p('jade',t+2,chord[4]+12,3.3,.16,-.28,.72)
        if i in (7,15,23,31):
            run(s,t+3.12,[45,49,52,57,61,64,69,73,76,81],k='concert',v=.59,gap=.086)
        if i in (3,11,19,27):
            p('press',t+2.49,67,1.3,.43,-.47,.48)
        if rise:
            p('concert',t+3.5,chord[5],.71,.63,-.47,.37)
    s.write('field',-19)


def lobby():
    s=Stage(90,16)
    p=s.play
    for i,key in enumerate(HOME):
        t=i*4
        chord=H[key]
        strings(s,i,key,.83)
        p('concert',t,chord[0]+12,3,1.16,-.22,.58)
        for j,dt in enumerate([.51,1.02,2.49,3.01,3.5]):
            if (i%4==0 and j==1) or (i%4==3 and j>2):continue
            n=chord[[2,3,5,4,3][j]]
            p('concert' if j!=2 else 'harp',t+dt,n,2,(.57 if j!=2 else .54),-.34,.48)
        if i in [0,3,7,10,15]:
            p('jade',t+.031,chord[4]+12,4,.27,.48,.71)
        if i in [3,7,14]:
            run(s,t+3.43,[47,50,54,57,59,62,64,66,69],v=.41,gap=.06)
        if i in [1,5,11,13]:
            p('press',t+2.52,69,1.4,.59,.44,.57)
    phrase=[
        [(74,3),(76,1),(78,2),(81,2)],
        [(83,2),(81,1),(78,1),(76,2),(74,2)],
        [(71,3),(74,1),(76,2),(78,2)],
        [(76,4),(0,4)],
        [(69,1),(74,3),(76,1),(78,3)],
        [(79,2),(78,1),(76,1),(71,3),(74,1)],
        [(73,3),(69,1),(71,2),(73,2)],
        [(76,3),(69,2),(0,3)]
    ]
    reply=[
        [(66,2),(71,1),(74,1),(78,2),(76,2)],
        [(74,3),(71,1),(67,4)],
        [(69,3),(74,1),(76,1),(78,1),(81,2)],
        [(79,2),(76,2),(71,2),(0,2)],
        [(74,3),(76,1),(78,2),(81,2)],
        [(83,3),(81,1),(78,2),(76,2)],
        [(74,1),(73,2),(71,1),(69,2),(73,2)],
        [(74,5),(0,3)]
    ]
    line(s,0,phrase[:4],1.3,.24,'harp')
    line(s,4,phrase[4:],1.03,.14)
    line(s,8,reply[:4],1.16,.32,'harp')
    line(s,12,reply[4:],1.06,.13)
    s.write('lobby',-19.6)


# The bass head and the two higher skins play complementary patterns.
# First four bars state the rhythm, second four give the drum answer.
DRIVE=[
    ([0,3,4,9,12], [2,6,7,10,14]),
    ([0,3,4,8,11,14], [2,6,9,10,12,15]),
    ([0,3,4,9,12], [2,6,7,10,13,15]),
    ([0,6,8,12], [2,4,7,10,11,14]),
    ([0,3,4,9,12], [2,6,8,10,14]),
    ([0,3,4,10,12], [2,6,7,9,14,15]),
    ([0,4,7,10,14], [2,3,6,9,12,13]),
    ([0,6,8], [2,3,4,9,10,11]),
]
CHASE=[
    ([0,4,6,10,12], [2,3,7,8,11,14,15]),
    ([0,3,6,8,11,14], [2,4,7,10,12,13]),
    ([0,4,7,8,12], [2,3,6,10,11,14]),
    ([0,3,6,8,14], [2,4,5,7,10,12,13]),
]
BREAK=[
    ([0,6,8], [3,4,10,12,15]),
    ([0,3,4,10], [2,7,8,12,14]),
    ([0,6,8,14], [2,3,4,10,11,12]),
    ([0,4,8], [2,3,6]),
]


def war_drums(s,i):
    p=s.play
    t=4*i
    lifts,reply=DRIVE[i%8]
    if 8<=i<15 or 20<=i<23 or i in (28,29,30):lifts,reply=CHASE[i%4]
    if 16<=i<20:lifts,reply=BREAK[i%4]
    if i in (23,31):lifts,reply=([0,3,4],[2,6,7])
    vol=.85 if 16<=i<20 else .97 if i<8 else 1.06
    for j,step in enumerate(lifts):
        dt=t+step*.25
        strong=step%4==0
        v=vol*(1.09 if not step else .98 if strong else .8 if step%2==0 else .69)
        # Tune the low drum up from a very deep orchestral bass drum.
        # Tighten the release so the next strike has its own transient.
        p('bassdrum',dt,69 if strong else 74,.76 if strong else .46,v*1.02,-.06,.16)
        p('frame',dt,58 if strong else 64,.71,v,.16,.22,.012)
        if strong:
            p('war',dt,40,.77,v*.35,-.15,.25,.004)
        if i>=24 and strong and step!=4:
            p('frame',dt,70,.61,v*.46,-.51,.29,.021)
    for j,step in enumerate(reply):
        dt=t+step*.25
        v=(.44 if step%2 else .73)*vol
        p('frame',dt,65+((j*3+i)%8),.49,v,-.56 if j%2 else .49,.27)
        if step in (7,11,15):
            p('march',dt,67,.46,v*.51,.34,.18,.011)
    if i in (0,8,12,20,24,28):
        p('clash',t,60,3.4,.48 if i%8==0 else .3,.51,.35)
    if i in (7,15,22,30):
        p('pull',t+2.12,60,1.89,.36,-.45,.43)
    # A close snare provides the backbeat. A displaced ghost stroke on
    # the other side of the stage makes the strong beats feel larger.
    back=[8] if 16<=i<20 else [4] if i in (23,31) else [4,12]
    for step in back:
        dt=t+step*.25
        v=vol*(.91 if step==4 else 1.1)
        p('march',dt,56,.93,v,-.21,.28,.006)
        p('march',dt,63,.64,v*.33,.48,.23,-.022)
        p('wood',dt,63,.41,v*.18,.36,.19)
    if i in (23,31):
        # One beat of air, followed by a triplet pickup.
        for j in range(3):
            dt=t+3+j/3
            p('frame',dt,68-4*j,.71,.69+.12*j,.6-.5*j,.24)
            p('march',dt,64-j,.64,.39+.19*j,.08,.19,.013)
        return
    # Swung, staggered high strokes answer the low heads. Silence under
    # the breakdown and the last pickup keeps the pulse from fatiguing.
    if i!=19:
        for j in range(8):
            if 16<=i<20 and j%2==0:continue
            p('sand',t+.5*j,60,.29,(.18 if j%2 else .11)*vol,.51,.16,.012)
            if (i>=24 or 8<=i<16) and j in (1,3,5):
                p('sand',t+.5*j+.262,60,.23,.08,-.59,.19)
    if i%4==3 or i in (21,22,30):
        n=8 if i%8==7 else 6 if i%4==3 else 4
        for j in range(n):
            dt=t+4-(n-j)*.125
            p('march',dt,58+j%2*3,.37,(.24+.58*j/n)*(.61 if j%2 else 1),
              -.29+.51*j/n,.26)
            if j%2==0:
                p('frame',dt,72-j*2,.63,.6+.3*j/n,.57-.94*j/n,.29,.016)


def drums():
    s=Stage(timed=True)
    for i in range(32):war_drums(s,i)
    s.write('drums',-21.1)


def surge():
    """Galloping low bows and answering horns, independent of the top line."""
    s=Stage(timed=True)
    p=s.play
    # Semiquaver grid. Two desks trade up-bows around the melodic accent.
    # Empty slots let the antiphonal drums and blade transients through.
    pulse=[
        [(0,4),(2,3),(3,2),(4,4),(6,3),(8,5),(9,3),(10,4),(12,5),(14,3),(15,4)],
        [(0,4),(2,3),(3,4),(4,5),(6,4),(7,5),(8,6),(10,5),(11,4),(12,3),(14,4)],
        [(0,4),(2,3),(4,5),(5,4),(6,3),(8,4),(10,3),(11,2),(12,4),(13,3),(14,2)],
        [(0,4),(2,3),(3,4),(4,5),(6,4),(7,3),(8,4),(10,4),(12,5),(14,6)],
    ]
    for i,key in enumerate(CH):
        t=i*4
        chord=H[key]
        breaks=i in (23,31)
        soft=16<=i<20
        amp=.77 if soft else 1.05 if i>=20 else .96
        accents=DRIVE[i%8][0]
        if 8<=i<15 or 20<=i<23 or i in (28,29,30):accents=CHASE[i%4][0]
        if soft:accents=BREAK[i%4][0]
        if breaks:accents=[0,3,4]
        for j,step in enumerate(accents):
            n=chord[0 if step%4==0 else 1]
            v=amp*(1.24 if step%4==0 else .86)
            p('spic',t+step*.25,n,.54 if step%4==0 else .33,v,-.22,.19)
            p('spic',t+step*.25,n+12,.38,v*.64,.49,.21,.016)
        for j,(step,part) in enumerate(pulse[i%4]):
            if (breaks and step>=8) or (soft and step%4):continue
            dt=t+step*.25
            accent=step in accents
            n=chord[part]
            v=amp*(.93 if accent else .44 if step%2 else .62)
            p('string',dt,n,.34 if accent else .235,v,-.63,.23)
            if accent or step%2:
                p('spic',dt,n-12,.31,v*.74,.57,.23,.019)
            if i>=24 and accent:
                p('string',dt,n+12,.31,v*.5,.66,.28,.011)
        # The middle register takes the hook in isolation during a duel.
        for j,(dt,n,d) in enumerate(tune(i)):
            if d<=.25 and j!=1:continue
            lower=n-12 if n<=79 else n-24
            v=amp*(.69 if d<.5 else 1.11 if d>=1 else .89)
            p('horns',dt,lower,d*.84,v,.36,.33)
            if d>=.75:
                p('cello',dt,lower-12,d*.87,v*.69,-.37,.34,.012)
            if (i>=20 or i%8<2) and j==1:
                p('spic',dt,lower,.29,.89,-.48,.24)
        if not breaks:
            p('horns',t,chord[0]+12,1.48 if i%2 else 2.24,.58,-.48,.37,.02)
            p('horns',t+2.5,chord[1]+12,.83,.51,-.38,.34,.019)
        if i in (3,7,11,15,19,23,27,31):
            notes=[chord[j] for j in (2,3,4,5,6,7)]
            run(s,t+3.02,notes,k='concert',v=.64,gap=.158)
            for j,n in enumerate(notes):
                p('string',t+3+j/6,n,.19,.34+.063*j,.55,.31)
    s.write('surge',-21.6)


def climax():
    """The complete tune, a brass challenge and the high string reprise."""
    s=Stage(timed=True)
    p=s.play
    for i in range(32):
        t=4*i
        chord=H[CH[i]]
        for j,(dt,n,d) in enumerate(tune(i)):
            # A clear, short articulation at the end of a long note. The
            # answering desk takes over while the first desk changes bow.
            v=1.18 if d>=1 else 1.02 if d>=.5 else .84 if j==1 else .66
            top=n+12 if 24<=i<29 else n
            inner=n-12 if (8<=i<16 or i>=29) else n
            brass=n-12 if n>=79 or 16<=i<20 else n
            pan=-.47 if i<16 or i>=24 else .44
            p('violin',dt,top,d*.935,v*(.97 if top>84 else 1.21),pan,.34)
            p('violin',dt,inner,d*.98,v*.81,-pan,.39,.014)
            if d<=.5 or j==0:
                p('string',dt,n,.29,.74*v,-.61,.24)
                p('string',dt,n-12,.31,.54*v,.58,.31,.012)
            if i<16 or i>=20 or d>=1:
                p('trumpet',dt,brass,d*.84,v*(.81 if i<8 else .66),.34,.35)
            if d>=.75:
                p('flute',dt,top if top<86 else n,d*.83,.49*v,.43,.37,.019)
                p('horns',dt,n-12,d*.88,.62*v,-.46,.36)
            if j==0 and (i>=20 or i%4==0):
                p('horns',dt,chord[1]+12,.57,.84,-.58,.37)
                p('trumpet',dt,chord[4],.52,.5,.57,.36,.018)
        # A short rising countermelody pushes against the held notes.
        if i in (3,7,11,15,19,23,27,31):
            for j,n in enumerate([chord[k] for k in (2,3,4,5)]):
                p('spic',t+3+j*.25,n,.26,.67+.13*j,.42,.27)
                p('string',t+3+j*.25,n+12,.27,.49+.15*j,-.55,.31)
        elif i in (1,5,9,12,17,20,21,25,28,29):
            for dt,k,d in [(0,5,1.43),(1.5,4,.92),(2.5,3,1.4)]:
                n=chord[k]
                p('violin',t+dt,n,d,.61,.63,.4)
                p('cello',t+dt,n-12,d,.69,-.57,.38,.021)
        if i%4==0:
            p('cymbal',t,59 if i%8 else 63,4.5,.55,.49,.45)
        if i in (0,8,24):
            p('gong',t,59,5.5,.5,-.58,.52)
        if i in (7,15,23,31):
            p('pull',t+2.78,60,1.22,.51,-.51,.41)
            for j in range(6):
                p('march',t+3+j/6,61,.36,.21+.096*j,.43,.3)
                if j%2:p('frame',t+3+j/6,64-j,.53,.71,.41-.19*j,.3,.021)
        if i in (0,4,8,12,20,22,24,26,28,30):
            for dt,pan in [(0,-.56),(.75,.53),(1,-.23)]:
                p('frame',t+dt,68 if dt else 58,.7,.64,pan,.31,.017)
    s.write('climax',-21.3)


def victory():
    s=Stage(120,3,False)
    p=s.play
    for t,key,d in [(0,'G',2),(2,'A',2),(4,'D',4.9)]:
        c=H[key]
        for j,n in enumerate(c[:4]):
            p('cello' if n<58 else 'violin',t,n,d,.79,-.58+j*.37,.57)
            p('horns' if j<2 else 'trumpet',t,n+12,d*.86,.86 if not j else .39,.38-j*.28,.58)
        p('bassdrum',t,58,2.5,1.45,.1,.43)
        p('war',t+.025,42,2.5,1.12,-.19,.54)
        p('cymbal',t,59,3.6,.53,.3,.51)
    for dt,n in [(0,69),(.52,74),(1.5,78),(2,76),(3,81),(3.54,76),(4,86)]:
        p('violin',dt,n,2.6 if dt==4 else .87,1.44,.2,.57)
        p('concert',dt,n-12,2.5,1.31,-.23,.65)
    run(s,4.35,[50,54,57,62,66,69,74,78,81,86],v=.69,gap=.12)
    p('jade',6.39,81,3.66,.59,.19,.71)
    s.write('win',-18.3)


def defeat():
    s=Stage(112,3,False)
    p=s.play
    for t,key,d in [(0,'b',2),(2,'a',2),(4,'d',4.6)]:
        chord=H[key]
        for j,n in enumerate(chord[:4]):
            p('cello',t,n,d,.75,-.48+j*.31,.47)
        p('concert',t,chord[0]+12,d,1.14,-.32,.59)
    p('war',0,33,2.75,1.37,.12,.62)
    p('war',4,32,2.75,1.04,-.05,.63)
    for t,n,d in [(.14,69,1.27),(1.55,65,.43),(2.06,64,1.89),(4.07,62,2.9)]:
        p('flute',t,n,d,1.06,.12,.62)
        p('harp',t+.15,n,2,.96,-.45,.58)
    p('jade',5.39,69,2.87,.34,.32,.71)
    s.write('lose',-20)


def check():
    # Inspect the decoded assets. At a loop boundary a one-sample slope
    # consistent with the surrounding waveform is preferable to a fade.
    frames={'lobby':1881600,'field':2822400,'drums':2822400,
            'surge':2822400,'climax':2822400,'win':264600,'lose':283500}
    gains={'field':.62,'drums':.98,'surge':.78,'climax':1}
    battle=np.zeros((frames['field'],2),dtype='f')
    stems={}
    for name,n in frames.items():
        y,sr=sf.read(OUT/(name+'.ogg'),dtype='float32')
        assert sr==SR and y.shape==(n,2) and np.isfinite(y).all(),name
        level=20*np.log10(np.std(y))
        peak=20*np.log10(np.max(np.abs(y)))
        assert -23<level<-16 and peak<-.8,name
        if name in ('win','lose'):
            assert np.max(abs(y[-441:]))<.001,name+' tail'
        else:
            slopes=np.diff(np.concatenate([y[-4410:],y[:4410]]),axis=0)
            assert np.all(abs(slopes[4409])<6*np.std(slopes,axis=0)),name+' seam'
            if name!='lobby':
                stems[name]=y
                battle+=y*gains[name]
        print(f'{name:6}  {n} frames  RMS {level:.2f}  peak {peak:.2f} dBFS')
    # The runtime may move between layers during a phrase. Test the
    # intermediate mixes in addition to the fully engaged orchestra.
    for heat in (.25,.5,.65,.8,.92):
        surge=np.clip((heat-.4)*2.3,0,1)
        climax=np.clip((heat-.68)/.29,0,1)
        faders=[1-.16*surge-.22*climax,.98*np.clip((heat-.07)*1.72,0,1),
                .78*surge,climax]
        partial=np.zeros_like(battle)
        for k,g in zip(gains,faders):
            if g:partial+=stems[k]*g
        assert np.max(np.abs(partial))<.96,f'heat {heat} headroom'
    overlap=battle+(1-gains['field'])*stems['field']
    print(f'Crossfade peak {20*np.log10(np.max(np.abs(overlap))):.2f} dBFS')
    assert np.max(np.abs(overlap))<.98,'crossfade headroom'
    print(f'Full score  peak {20*np.log10(np.max(np.abs(battle))):.2f} dBFS')
    assert np.max(np.abs(battle))<.96,'full score headroom'


if __name__=='__main__':
    if sys.argv[1:]==['--check']:
        check()
        raise SystemExit
    tracks={'lobby':lobby,'field':field,'drums':drums,'surge':surge,'climax':climax,
            'win':victory,'lose':defeat}
    for name in sys.argv[1:] or tracks:
        tracks[name]()

