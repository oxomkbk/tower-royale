/** Combat medallions only. The silhouettes are designed in a common
 * 96-unit circle so they also fit square desktop keys. No raster scaling,
 * SVG filters, animated paths or draw/update logic in the frame loop. */
const palettes={
  jade:['#062335','#037269','#39e895','#c1fff0'],
  sea:['#0a183e','#025f89','#23e9df','#b1ffff'],
  frost:['#0e1740','#1451af','#39bafc','#bbfcff'],
  iris:['#151347','#5832af','#9771ff','#fcdaff'],
  orchid:['#280f46','#803c9d','#f677ce','#fee2ff'],
  flare:['#340d2a','#b82e17','#ff8220','#fff692'],
  sun:['#2b1925','#92420b','#f3ac30','#fff7a4']
};
const paint=(path,fill='url(#metal)',attrs='')=>'<path fill="'+fill+'" d="'+path+'" '+attrs+'/>';
const light=path=>paint(path,'#fffce6');
const shade=path=>paint(path,'url(#facet)');
const rim=path=>paint(path,'url(#glow)');
const line=(path,w=2,tint='#fffcdb')=>paint(path,'none','stroke="'+tint+'" stroke-width="'+w+'"');
const group=(shape,angle=0,size=1,x=0,y=0)=>'<g transform="translate('+(48+x)+' '+(48+y)+') rotate('+angle+') scale('+size+') translate(-48 -48)">'+shape+'</g>';
const radial=(body,n)=>Array.from({length:n},(_,i)=>group(body,360*i/n)).join('');
const crest=(shape)=>shape+'<g transform="translate(96 0) scale(-1 1)">'+shape+'</g>';
const star=(x,y,r)=>group(light('M48 39Q48 48 57 48 48 48 48 57 48 48 39 48 48 48 48 39'),0,r/9,x-48,y-48);
const gem=paint('M48 34 59 48 48 62 37 48Z')+shade('M48 37 54 48 48 58 43 48Z')+light('M48 40 48 47 43 48Z');
const wing=paint('M16 24Q24 31 40 34L45 50Q27 47 16 24M16 39Q26 46 39 49L44 56Q28 55 16 39M20 52Q32 58 43 59L46 65Q30 64 20 52');
const blade=paint('M48 6 56 27 52 60 48 67 44 60 40 27Z')+shade('M48 8 54 28 49 60Z')+
  paint('M45 82V68Q39 62 28 57L31 52 43 57 48 53 53 57 65 52 68 57Q57 62 51 68V82L48 88Z')+
  light('M48 8 47 57 44 27Z')+group(gem,0,.49,0,14);
const thrust=paint('M48 9 63 40 52 34 50 70 59 56 57 76 48 88 39 76 37 56 46 70 44 34 33 40Z')+
  shade('M48 10 48 35 57 36ZM48 70 48 87 56 74Z');
const rush=paint('M6 62Q26 34 55 31L44 19Q70 21 91 31L65 63 62 47Q41 46 6 72L29 50ZM11 78Q37 54 53 54Q23 72 11 78Z')+
  shade('M22 59Q55 33 88 32L66 53 65 43Q44 44 22 59')+line('M38 37Q55 30 70 31');
const moon=paint('M78 21Q49 12 35 41T66 70L83 60Q48 99 21 66T52 13Q66 12 78 21')+
  shade('M26 31Q9 66 45 74Q17 62 26 31')+star(60,39,20);
const bolt=paint('M55 10 19 55 39 53 26 87 78 31 56 35 71 9Z')+
  shade('M63 13 39 47 28 50 59 11ZM42 49 69 36 37 74Z')+light('M55 12 32 41 59 12Z');
const talon=paint('M15 75 15 64Q15 34 65 21L45 36 87 15 59 43 69 42 50 55 39 52 46 59Q30 62 15 75Z')+
  shade('M19 68Q34 47 74 24L39 53 31 54Z')+line('M9 82Q28 53 67 31',2.7);
const shield=paint('M48 8Q65 22 81 22C81 56 70 72 48 86C23 70 15 53 15 22Q31 21 48 8Z')+
  shade('M48 16 74 28Q72 59 48 77 23 58 22 28Z')+
  rim('M48 17 48 76Q68 62 74 28Z')+crest(light('M25 29 40 34 34 38 39 47Z'))+group(gem,0,1.25,0,-2);
const fracture=paint('M7 67 23 38 34 49 47 14 65 47 70 37 90 67 66 57 69 78 49 64 27 78 32 57Z')+
  shade('M47 20 47 56 58 59ZM23 43 32 55 24 53ZM69 42 72 54 80 58Z')+
  light('M47 17 41 48 34 54Z');
const feather=paint('M48 7Q64 26 51 48L48 61 43 45Q33 23 48 7')+shade('M48 7 48 52Q61 21 48 7');
const flare=radial(feather,7)+group(gem,0,1.4);
const spiral=paint('M10 45Q28 9 73 17C21 24 21 63 61 55Q36 75 16 58L24 59Q10 51 16 37ZM89 44Q73 90 14 71Q65 75 61 48T34 39Q49 20 73 33L68 25Q88 41 73 61Z')+
  star(48,45,13);
const spark=paint('M51 7 57 34 84 27 63 48 85 61 57 60 45 90 38 63 10 70 31 48 12 33 39 36Z')+shade('M51 11 46 50 80 28 53 42ZM47 85 48 50 15 69 41 55Z');
const fan=(shape,s=1)=>group(shape,-28,s*.78,-18,6)+group(shape,28,s*.78,18,6)+group(shape,0,s,0,-3);
const ripple=paint('M9 56Q31 82 72 60L61 68 86 53Q65 86 17 72L42 73Q23 71 9 56Z');
const hood=paint('M48 10C68 19 76 33 73 59L83 69 57 81 66 68Q50 73 24 49L36 78 11 57 21 50Q21 21 48 10')+
  shade('M48 31 69 43 48 69 23 44Z')+crest(light('M30 41 45 46 45 53Z'))+group(gem,0,.52,0,-22);
const dragon=paint('M9 52Q28 27 45 30L35 9 56 26 76 12 69 32 88 27 74 45 84 42Q82 54 65 65L70 70Q51 82 30 79Q60 71 54 51L43 57 32 54 39 62 27 59 13 65Z')+
  shade('M18 56 38 47 43 51 51 49 42 55 33 52ZM50 32 72 19 62 39 80 34 65 50 74 48Q71 59 61 67Q68 52 50 32')+
  paint('M35 37 53 36 41 44Z','#0b2339')+light('M37 38 49 38 42 41ZM11 51 19 48 15 55ZM21 60 29 59 25 67Z');
const impact=paint('M8 59 31 63 17 42 44 59 47 41 54 58 77 35 67 61 92 57 67 72 77 78 50 72 32 82 35 73Z')+
  light('M13 64 47 68 73 64 52 72Z');
const hammer=group(paint('M44 8H52V18H63L67 13H77L82 43H69L65 39H53V80L48 88 43 80V39H31L27 44H14L19 13H29L33 18H44Z')+
  shade('M23 16H28V39H19ZM34 22H62L56 33H36ZM70 16H75L78 38H69Z')+group(gem,0,.8,0,-20),37);
const bottle=paint('M35 12H61V21H57V36C90 59 71 83 48 83S6 59 39 36V21H35Z')+
  shade('M44 24H52V39C83 60 62 78 48 78S13 60 44 39Z')+rim('M25 53Q37 47 49 53T71 53C79 81 21 87 25 53Z')+
  light('M44 44H52V54H62V61H52V71H44V61H34V54H44Z')+line('M32 26H64');
const cross=light('M42 19H54V40H75V52H54V74H42V52H21V40H42Z');
const aim=group(paint('M13 57Q17 31 39 28L48 24 57 28Q79 31 83 57L74 47 76 53Q65 35 48 36T20 53L22 47ZM48 8 59 25 51 22 50 68 57 58 57 74 48 85 39 74 39 58 46 68 45 22 37 25Z')+line('M14 54 48 71 82 54'),42);
const box=paint('M15 32 48 15 81 32 81 68 48 85 15 68Z')+shade('M20 34 46 47 46 78 20 65ZM50 47 76 34 76 65 50 78ZM23 31 48 19 73 31 48 43Z')+
  light('M27 37 56 21 65 25 35 41V60L27 56Z')+star(70,25,13);
const claw=paint('M19 70Q52 62 65 13Q70 59 19 70M15 58Q35 48 45 23Q44 50 15 58M36 81Q76 56 80 27Q79 69 36 81');
const flame=paint('M48 6C40 35 18 37 25 57L13 41Q9 78 44 82C28 65 52 53 49 40Q70 63 54 81Q84 71 79 32L67 51Q72 26 48 6Z')+
  shade('M52 17 41 39 58 31 63 43Z')+star(49,65,14);

const ice=radial(paint('M48 8 54 26 65 21 53 35 50 50 46 50 43 35 31 21 42 26Z')+shade('M48 10 48 41 52 27Z'),6)+gem;
const domain=radial(group(feather,0,.53,0,-20),9)+line('M48 17 75 62 21 62ZM48 79 75 34 21 34Z',3)+gem;
const gate=crest(paint('M10 28 23 36 28 67 14 56ZM22 22 36 31 39 57 34 69Z'));
const rings=line('M10 48A38 22 -28 1 1 86 48A38 22 -28 1 1 10 48',2);
const crescent=paint('M12 76Q25 22 85 16L55 29 71 26Q27 49 12 76');
const rays=paint('M8 58 22 33 68 9 42 30 55 24ZM20 78 64 45 44 65 70 54Z');
const run=group(rush,-11,.94,0,-4)+group(ripple,-21,.7,8,4);
const flight=crest(wing)+group(thrust,0,.88);
const peaks=fan(group(fracture,0,.68),.94)+impact;
const wheel=radial(group(crescent,0,.6,-7,-14),4)+gem;
const diamonds=radial(group(gem,0,.8,0,-27),5);
const flareArrow=group(flame,44,.78,-10,10)+group(thrust,45,1.08);
const constellation=star(24,30,10)+star(76,52,11)+star(65,16,9);
const gateShield=gate+group(shield,0,.89);
const base={
  orbit:['frost',rings+diamonds+star(48,48,18)],
  soul:['frost',wing+group(blade,0,.9,4,0)],
  pulse:['frost',group(wing,0,.85)+group(bolt,0,.8,5,0)+ripple],
  // Wild and touch actions.
  heal:['jade',bottle], guard:['sea',shield], dash:['frost',run], hook:['iris',group(paint('M48 7 79 43 60 38 66 61 50 48V78H46V48L30 61 36 38 17 43Z')+
    shade('M48 9 48 39 70 39ZM34 55 45 40 39 33Z')+line('M18 43Q1 91 51 77T79 43',3),41)],
  attack:['sun',group(blade,41,1.18)],aim:['iris',aim],jump:['sea',flight],use:['sun',box],
  lock:['sea',radial(paint('M22 38 26 23 43 18 40 25 31 27 28 38Z'),4)+group(gem,0,1.25)],
  sprint:['jade',group(rush,-10,.77,0,-11)+group(rush,-10,.77,-2,10)],spar:['flare',group(blade,42)+group(blade,-42)],
  arts:['sea',group(fan(blade,.87),31)],crown:['sun',fan(blade,.94)+ripple],
  moon:['iris',moon],mirrors:['orchid',group(crescent,-83)+crescent+star(52,49,22)],
  mountain:['flare',fracture+ripple],spear:['sun',impact+group(thrust,174,.82,0,-9)],
  plume:['jade',talon+star(63,37,11)],comet:['flare',group(flame,45)+constellation],
  hammer:['sun',hammer],quake:['flare',peaks],bolt:['iris',bolt],
  storm:['iris',group(bolt,-10,.57,-22,8)+group(bolt,-10,.57,22,8)+bolt+ripple],
  // Skill names here are the canonical icon keys in the arena roster.
  dragon:['sea',dragon],wave:['sea',group(spiral,-14)],dragonult:['sun',dragon+star(47,38,9)],
  slash:['iris',crescent+group(crescent,2,.67,13,14)],knives:['orchid',wheel],stealth:['iris',hood],
  execute:['orchid',group(claw,-3)+star(49,38,14)],
  star:['iris',group(rays,0,.94)+group(spark,0,.78,8,-8)],runes:['orchid',domain],
  barrier:['frost',group(shield,0,.95)+group(spark,0,.52)],meteor:['orchid',group(flame,45)+star(40,61,18)],
  wind:['jade',group(talon,8,.9)+ripple],arrows:['jade',group(fan(thrust,.92),30)],rain:['sea',group(fan(thrust,.86),211)],
  boots:['sea',flight],sunarrow:['sun',flareArrow],
  rock:['sun',fracture],shieldwall:['sun',gateShield],charge:['flare',group(rush,-10)+star(70,25,12)],
  waterdragon:['sea',group(dragon,5)+ripple],spring:['jade',rings+cross],bubble:['frost',rings+group(gem,0,1.5)+constellation],lotus:['jade',flare+ripple],
  flame:['flare',flame],feathers:['flare',group(fan(talon,.78),-17)],pillar:['sun',group(flame,0,.93,0,-6)+ripple],
  phoenixstep:['orchid',wing+group(rush,0,.84,3,6)],phoenix:['flare',group(crest(wing),0,1.1,0,-4)+group(flame,0,.74,0,4)],
  sword:['sea',group(blade,42,1.16)],clone:['frost',group(hood,0,.81,-9,-8)+group(rush,-11,.83,4,12)],
  formation:['iris',diamonds+group(blade,0,.82)],swords:['sun',fan(blade,.94)+ripple],
  net:['sea',radial(group(gem,0,.85,0,-25),4)+line('M14 48 48 12 82 48 48 84ZM23 23 73 73M23 73 73 23',3)+star(48,48,16)],
  thunder:['iris',group(domain,0,.87)+bolt],
  snow:['frost',ice],scythe:['sea',group(paint('M14 42Q34 6 83 16Q39 22 28 52L23 42ZM49 16 55 14 46 85H39Z')+gem,18)],
  icespike:['frost',fan(feather,.91)+impact],icearmor:['sea',shield+group(ice,0,.48)],
  blizzard:['frost',group(ice,8)+ripple]
};

const cache=new Map();
function render(type,tone){
  const [ink,baseTint,accent,edge]=palettes[tone],shape=base[type][1];
  const plate=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
   <defs>
    <radialGradient id="field" cx=".56" cy=".39" r=".7">
     <stop stop-color="${accent}"/><stop offset=".42" stop-color="${baseTint}"/>
     <stop offset=".81" stop-color="${ink}"/><stop offset="1" stop-color="#040814"/>
    </radialGradient>
    <linearGradient id="metal" x1="0" y1=".1" x2=".4" y2="1">
     <stop stop-color="#ffffff"/><stop offset=".36" stop-color="${edge}"/>
     <stop offset=".55" stop-color="#fffde6"/><stop offset=".82" stop-color="${accent}"/>
     <stop offset="1" stop-color="${edge}"/>
    </linearGradient>
    <linearGradient id="facet" x2=".83" y2=".45">
     <stop stop-color="${accent}"/><stop offset=".92" stop-color="${ink}"/>
    </linearGradient>
    <linearGradient id="glow" x2=".3" y2=".85">
     <stop stop-color="${baseTint}"/><stop offset=".75" stop-color="${accent}"/>
    </linearGradient>
    <g id="mark">${shape}</g>
   </defs>
   <rect width="96" height="96" fill="url(#field)"/>
   <path d="M0 68 31 28 95 0 43 39 94 18 21 89 63 38 0 87Z" fill="${edge}" opacity=".23"/>
   <path d="M-9 56Q67 -7 98 9Q33 17 13 69ZM-2 89Q71 60 103 19Q86 60 31 79L58 67Z" fill="${accent}" opacity=".75"/>
   <path d="M11 69Q14 9 69 9 14 20 11 69M19 86Q74 78 93 29Q84 77 19 86" fill="${edge}" opacity=".65"/>
   <g transform="translate(0 3)" stroke="${ink}" stroke-width="4" opacity=".83" stroke-linejoin="round"><use href="#mark"/></g>
   <use href="#mark"/>
   ${star(24,24,9)}${star(74,67,7)}
  </svg>`;
  return 'url("data:image/svg+xml,'+encodeURIComponent(plate.replace(/>\s+</g,'><'))+'")';
}

export function battleArt(type,tone=base[type]?.[0]){
  if(!tone||!base[type])return '';
  const id=type+tone;
  if(!cache.has(id))cache.set(id,render(type,tone));
  return cache.get(id);
}

export function skillArt(h,i){
  const skill=i<0?h.passive:h.skills[i];
  // The same labels describe different effects in the two modes.
  if(h.id==='xingli'&&i<0)return battleArt('orbit');
  if(h.id==='jianchen'&&i<0)return battleArt('soul');
  if(h.id==='leisun'&&i<0)return battleArt('pulse');
  if(h.id==='lingxi'&&i<0)return battleArt('wave','frost');
  if(h.id==='lingxi'&&i===1)return battleArt('spring');
  if(h.id==='lingxiao'&&i===1)return battleArt('dash','jade');
  if(h.id==='zhuguang'&&i===2)return battleArt('boots','jade');
  if(h.id==='leisun'&&i===2)return battleArt('boots','frost');
  if(h.id==='zhenyue'&&i===0)return battleArt('hammer','flare');
  if(h.id==='zhenyue'&&i===3)return battleArt('quake','sun');
  return battleArt(skill.icon);
}
