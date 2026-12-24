/** Three connected actions ring the blade. No attack is synthesized and
 * the camera has no say in when the reward occurs. Time uses arena seconds. */
export const chordTime=2.4;
export function chargeEdge(s,u,target,defence=false){
  if(!u?.hero||u.dead||!target||s.time<u.ringReady)return;
  if(defence){
    // Store a possible riposte, but defence alone cannot cash it in.
    u.notes=2;u.noteEnd=s.time+chordTime;
    return;
  }
  if(target.guard&&Math.cos(target.yaw-Math.atan2(u.x-target.x,u.z-target.z))>.12)return;
  if(u.noteTick===s.tick)return; // one cleave can contact a whole crowd
  u.noteTick=s.tick;
  const count=s.time<u.noteEnd?u.notes+1:1;
  u.noteEnd=s.time+chordTime;
  if(count<3){u.notes=count;return}
  u.notes=0;u.noteEnd=0;u.ringReady=s.time+1.15;
  u.resonantUntil=s.time+4;
  u.stamina=Math.min(100,u.stamina+16);
  u.artsCD=Math.max(0,u.artsCD-1);
  s.emit('chime',u,{target,x:target.x,y:target.y+(target.boss?1.85:target.hitHeight??1.04),z:target.z});
}
