/** The weapon displaces air before contact. Only an actual hit supplies
 * the impact, so missing and cancelling stay audibly distinct. */
const metals={jianchen:1360,lingxiao:884,yueying:1820,zhuguang:1140};
const pitch=[1,1,1.19,.79,1.48];
export function sweep(a,e,t,v){
  const {combo,counter,windup}=e;
  const weight=combo>2||counter;
  const peak=counter?4800:combo===3?1600:combo===2?4050:2900;
  const onset=t+windup*.28;
  a.nz(onset,windup*.94,245,v*(weight?.51:.38),'sfx','bandpass',1.07,peak);
  a.tone(onset,weight?76:144,peak*.164,windup*.91,v*.055,'triangle');
}
export function impact(a,e,t,v){
  const {u,target,combo,counter,heavy}=e;
  // Multiple enemies can be cleaved in one tick. Do not stack bass transients.
  if(!a.ok('wild-edge-'+u.id,.035))return;
  const metal=target.guard||target.armor||target.kind==='golem';
  const pitchHz=(metals[u.hero]||1250)*pitch[combo];
  const bass=target.guard?156:heavy?81:119;
  a.drum(t,bass,v*(heavy?.47:.31),heavy?.224:.129,'sfx');
  a.nz(t,.083,metal?6100:3550,v*(metal?.61:.45),'sfx','highpass',.81,metal?2420:580);
  a.nz(t+.009,heavy?.19:.11,670,v*.53,'sfx','lowpass',1.5,105);
  a.tone(t+.005,pitchHz,pitchHz*.93,metal?.36:.134,v*(metal?.106:.065),'triangle');
  if(metal||counter){
    a.tone(t+.019,pitchHz*1.49,pitchHz*1.45,.29,v*.072);
    a.nz(t+.036,.125,5200,v*.16,'sfx','bandpass',2.2,1750);
  }
  if(combo===3||counter)a.drum(t+.024,54,v*.28,.285,'sfx');
}
export function footstep(a,m,side){
  const water=m.y<-.12,t=a.x.currentTime,gain=(m.sprinting?.095:.061)*(side==='l'?.92:1);
  a.nz(t,water?.156:.052,water?2170:500,gain,'sfx','bandpass',.74,water?5010:127);
  a.tone(t,water?182:132,52,.074,gain*.52,'triangle');
  if(!water)a.nz(t+.018,.079,m.sprinting?2920:1730,gain*.68,'sfx','bandpass',1.25,730);
}
