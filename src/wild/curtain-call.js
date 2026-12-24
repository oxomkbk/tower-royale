import {weapons} from '../audio/stage.js';
import {voiceKey} from '../audio/actors.js';
import {encore} from '../audio/encore.js';
import {sample} from './curtain-score.js';
import {warcry} from '../audio/warcry.js';

// Spoken time is measured from the stage cut. The fourth field is an
// articulation guide: O/U round, I/E spread, M closes, A opens. Times are
// marked by ear on each performance, including anticipation of consonants.
const lines={
  jianchen:[
    [[1.02,'好久没遇上，'],[2.76,'能接我三剑的人了。'],3.46,'1.12a 1.31o 1.46m 1.54e 1.69u 1.93a 2.92e 3.12i 3.26o 3.45a 3.66i 3.94e 4.16a'],
    [[.69,'这一剑，我输了。'],[2.53,'下次，换我来破。'],3.59,'.8e .93i 1.17a 1.63o 1.89u 2.14e 2.7i 2.81a 3.02i 3.61u 3.78o 4.02a 4.12m 4.23o']],
  yueying:[
    [[.39,'嘘，别回头。'],[2.55,'月亮都看见了。'],3.6,'.53u 1.36m 1.46i 1.67u 2.02o 2.7u 3.02a 3.63o 3.84a 4.05i 4.28e'],
    [[1.36,'你听见了？'],[2.18,'我明明连呼吸都停了。'],3.81,'1.59i 1.83i 2.01e 2.27o 2.36m 2.49i 2.66m 2.74i 3.19i 3.49u 3.66i 3.93o 4.21i 4.59e']],
  lingxiao:[
    [[.31,'哈！这一枪，'],[2.72,'够不够你记一辈子？'],3.51,'.49a 1.46e 1.63i 1.85a 2.94o 3.08m 3.16u 3.27o 3.43i 3.68m 3.78e 3.94i'],
    [[1.36,'旗还没倒……'],[2.91,'谁说我站不起来！'],3.63,'1.54i 1.66a 1.75m 1.84e 2.07a 3.06e 3.23o 3.37o 3.51a 3.59m 3.69u 3.9i 4.13a']],
  zhenyue:[
    [[1.01,'这就倒啦？'],[3.02,'我才刚热完身呐！'],3.88,'1.18e 1.35o 1.53a 1.84a 2.49a 2.75a 3.28o 3.46a 3.71a 3.83e 4.02a 4.18e 4.29a'],
    [[3.06,'都到我身后来。'],null,3.77,'3.31o 3.44a 3.58o 3.79e 4.02o 4.15a']],
  zhuguang:[
    [[1.16,'中了！'],[2.25,'漂亮！'],2.76,'1.29o 1.51e 2.34m 2.49a 2.64i 2.79a'],
    [[1.22,'差一点……'],[2.69,'我还有一箭！'],3.06,'1.39a 1.56i 1.71e 2.81o 2.96a 3.05o 3.16i 3.27a']],
  leisun:[
    [[1.16,'数过了。'],[2.69,'一发都没浪费。'],3.43,'1.28u 1.46o 1.65e 2.85i 3.03a 3.24o 3.35m 3.45e 3.62a 3.89e'],
    [[.91,'手滑了……'],[2.57,'好吧，你比我快。'],3.81,'1.08o 1.29a 1.47e 2.76a 2.89m 2.97a 3.56i 3.68m 3.8i 3.92o 4.07a']]
};
export const finaleDuration=5.68;
export const cues={
  jianchen:{color:'#65edff',breakAt:.85},
  lingxiao:{color:'#ffbd55',breakAt:.96},
  yueying:{color:'#ffa0ed',breakAt:.77},
  zhuguang:{color:'#a7ffd2',breakAt:.91},
  zhenyue:{color:'#ff8937',breakAt:1.04},
  leisun:{color:'#ad9cff',breakAt:.83}
};

export class CurtainCall{
  constructor(audio,hero,won){
    const [first,last,stress,lips]=lines[hero][won?0:1];
    const weapon=weapons[hero],beat=cues[hero].breakAt;
    this.audio=audio;this.hero=hero;
    this.lines=[first,last].filter(Boolean).map(([at,text])=>({at,text}));
    this.phonemes=lips.split(' ').map(v=>[parseFloat(v),v.at(-1)]);
    // Retain the gesture hit in real seconds, give the close-up time to
    // breathe, and bring all twelve exits back onto the orchestra downbeat.
    this.clock=[[0,0],[beat,beat],[1.89,1.56],[stress,2.69],[4.56,3.45],[finaleDuration,4.45]];
    this.timeKey=[];
    const endSound=won?'seal':'stone';
    this.cues=won?[
      [.05,weapon+'-rise',.27,.86],[beat-.18,weapon+'-air-b',.42,.92],
      [beat,weapon+'-end',.33,1],[beat+.045,'thump',.32,.83],
      [4.22,'flyby',.29,.86],[4.55,endSound,.32,1.03],[4.66,'chime',.24,1.19]
    ]:[
      [.06,'land',.38,.82],[beat-.29,weapon+'-guard',.18,.92],
      [beat,'cloth',.37,.9],[4.17,'rush',.19,.71],[4.5,endSound,.31,.8]
    ];
    // The archer retains her existing cast takes. Do not speak a line for
    // which the matching recording isn't available.
    if(hero==='zhuguang'){
      const parts=won?[[.2,'inhale',.34],[1.22,'finish',.82],[2.33,'won',.91]]:
        [[.69,'gasp',.48],[1.29,'low',.81],[2.06,'inhale',.33],[2.75,'rally',.89]];
      for(const [at,cue,volume] of parts){
        const key=voiceKey(hero,cue);
        this.cues.push([at,key,volume,1]);this.end=at+warcry[key][1];
      }
    }else{
      const key='vo-'+hero+'-curtain-'+(won?'win':'loss');
      this.cues.push([.024,key,1,1]);this.end=.024+encore[key][1];
    }
    this.cues.sort((a,b)=>a[0]-b[0]);
    this.handles=[];
  }
  actionTime(t){
    if(t>=finaleDuration)return 4.45+t-finaleDuration;
    return sample(this.clock,t,this.timeKey)[0];
  }
  frame(t){
    const a=this.audio;
    for(const cue of this.cues){
      const [at,key,volume,rate]=cue;
      if(cue.sent||t<at-.12)continue;
      cue.sent=true;
      const vocal=key.startsWith('vo-');
      if(vocal&&encore[key]&&a.running&&a.cast?.enabled&&!a.mix.buffers?.encore&&a.mix.load&&t<.36){
        cue.sent=false;continue;
      }
      if(t-at>.41||!a.running||vocal&&!a.cast?.enabled)continue;
      const f=a.play(key,volume,{priority:4,spread:0,rate,delay:Math.max(0,at-t),offset:encore[key]?Math.max(0,t-at):0,bus:vocal?'hero':'sfx'});
      if(!f)continue;
      this.handles.push(f);
      if(vocal){
        this.line=f;
        if(volume>.5)a.mix.clearForLine(f.end,true);
      }
    }
    // The recording clock also handles slow displays and initial audio latency.
    const f=this.line;
    if(!f||!a.running||!a.mix.voices.has(f)||!f.jaw)return 0;
    const at=((a.x.currentTime-f.start+.017)*f.rate+f.skip)*40;
    if(at<0||at>=f.jaw.length)return 0;
    const i=Math.floor(at),first=+f.jaw[i];
    return (first+((+f.jaw[i+1]||0)-first)*(at-i))/9;
  }
  reset(){
    this.stop();
    for(const cue of this.cues)cue.sent=false;
  }
  stop(){
    const a=this.audio;
    for(const f of this.handles)if(a.mix.voices.has(f))a.mix.release(f,a.x.currentTime);
    this.handles.length=0;this.line=null;
  }
}
