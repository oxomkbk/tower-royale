"""Optional offline vocal session. Uses the project's configured speech service
only with --record. No code here is executed or deployed by the game.
"""
from pathlib import Path
import json, base64, re, os, uuid, argparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT=Path(__file__).resolve().parents[2]
CACHE=ROOT.parent/'.checks'/'warcry'
# Callouts follow action, first, second, third, escape, parry, answer, ultimate, finish, low.
# Short exertion and pain are directed separately to avoid spoken narration.
book={
 'zhenyue':('male_qingcang','重锤山神，浑厚低沉、粗粝有力的成年男中音，怒吼时有胸腔共鸣。','砸！裂地！站我身后！让开！起！挡住了！还你一锤！山河，听令！躺下吧。还撑得住。'),
 'jianchen':('male_ruyayichen','冷静锋利的青年剑客，清亮男声，克制自信，吐字轻快，最后一剑有爆发力。','斩！剑来！随风！结阵！借过！慢了。回锋！万剑，归宗！收剑。气还没尽。'),
 'lingxiao':('male_m191','英勇豪迈的年轻龙枪将军，男声强劲透亮，带有军人果断的气魄。','破！龙吟！突阵！逆鳞！走！看枪！吃我一枪！苍龙，破阵！再来！我还能战。'),
 'zhuguang':('male_kailangdidi','年轻的天才弓手，明亮清澈的青年男声，利落带笑，自信敏捷。','中！三连！箭雨！追风！闪！别急！正中！一箭，贯日！中了！差一点。'),
 'yueying':('female_zhixingnv','敏捷的双刃女刺客，低音冷冽的年轻女声，语速快，带一丝冷笑，最后决绝爆发。','切！月刃！追！隐！空了。太慢。轮到我了！残月，断影！安静了。失算了。'),
 'leisun':('female_yingyujiaoxue','干练飒爽的年轻女性雷电猎手，嗓音清脆利落，战斗指挥官般锐利果断。','放！穿云！收网！电闪！闪开！偏了。反击！雷霆，落！命中。得换个位置。'),
 'xingli':('female_tuanzi','灵动而自信的年轻女法师，明亮上扬，俏皮灵巧，有战斗中的爆发力。','去！飞星！牵引！星幕！溜啦！挡！接招！群星，坠落！抓到你啦！好险。'),
 'lingxi':('female_wenroushunv','坚定温柔的海潮女祭司，清澈温润的成年女声，像在风浪中呼唤同伴。','起！潮来！回春！护住！踏浪！退！回潮！万川，归海！风平了。别倒下。'),
 'yanhuang':('female_tvbnv','威严炽烈的火焰女战神，成熟有力的中低音，标准普通话，字头爆发，末尾高亢。','燃！飞羽！焚！涅槃！让开！休想！还给你！烈焰，焚天！化作灰烬。火还没熄。'),
 'xuanming':('male_shenyeboke','冷峻威严的冰原君王，极低沉成熟男低音，语调斩钉截铁，压迫感。','碎！霜刃！封！冰甲！退后！徒劳。跪下！永冬，降临！归于沉寂。无妨。')
}
# Additional highlands performances in dramatic order: caught the blow,
# answer, escape, heavy attack, hurt but standing, reversal, cast and kill.
duel={
 'zhenyue':('就这点劲？','还给你！','擦着了。','给我趴下！','腿还站得住。','再接一锤！','镇海！','过瘾！'),
 'jianchen':('看清了。','破绽！','险些。','断！','手别抖。','一剑足矣。','剑落！','到此为止。'),
 'lingxiao':('挡得住！','回马枪！','好险！','破阵！','枪还在。','杀回去！','龙起！','痛快！'),
 'zhuguang':('猜到了！','回头看！','差点中招。','穿过去！','稳住手。','我还有一箭！','天火！','漂亮！'),
 'yueying':('抓到你了。','看这边！','扑空了。','封喉！','得快点了。','还没完！','月隐！','嘘。'),
 'leisun':('拦下了！','换我了！','想得美。','穿甲！','手有点麻。','最后一发！','落雷！','清了。')
}
def batch(hero,part):
    speaker,direction,lines=book[hero]
    if part=='duel':
        tags=['confident','shouting','hurried','angry','panting','shouting','shouting','tired']
        text='\n'.join('['+tag+']'+phrase for tag,phrase in zip(tags,duel[hero]))
        acting='近身交锋，直接冲对手说。格开后挑衅，猛力反击，擦肩躲过，劈下重击。中段疼痛喘气自语，接着拼命怒吼，放绝招后松一口气。短促有力，句间换气留白，每句独立。'
    elif part=='breath':
        text='[inhales][angry]哈！\n[grunts][shouting]嘿呀！\n[in pain]唔！[gasps]\n[grunts][in pain]呃啊！\n[pants][angry]再来！[exhales]'
        acting='贴近话筒的真实武打拟音，声音短而有冲劲，开头两次挥击爆发，随后是中拳时两次猝不及防的痛哼，最后气喘着咬牙起身。每次分开，留自然气口。'
    elif part=='power':
        call=re.split('[。！]',lines)[7]
        text='[shouting]哈！[angry]嘿！[shouting]喝啊！[in pain]呃！[in pain]啊！[shouting]'+call+'！'
        acting='刀光剑影中的全力战斗，喊出来！每句短促有力，从腹腔爆发。中间两次是重击受伤的痛哼。最后一句怒吼出大招。'
    elif part=='effort':
        text='哈！嘿！喝啊！呃！唔！啊！'
        acting='挥刀两声短喝、一次全力进攻的怒吼，然后三次被击中吃痛的闷哼。真实发力呼气，独立分开，不要笑。'
    else:
        text=lines
        acting='激烈格斗中，喊出每招！每句独立，留清晰停顿。瞬间爆发，字短有力。最后一句受伤气喘。'
    return speaker,text,direction+acting
def render(hero,part):
    base=CACHE/(hero+'-'+part)
    if base.with_suffix('.mp3').exists() and base.with_suffix('.json').exists():return
    speaker,text,instr=batch(hero,part)
    key=os.environ.get('VOLC_TTS_API_KEY')
    if not key:
        src=(ROOT/'接口.txt').read_text(encoding='utf-8-sig')
        key=re.search(r'(?m)^VOLC_TTS_API_KEY=([^\s]+)',src).group(1).strip("'\"")
    body=dict(model_id='doubao-seed-tts-3.0',text=text,language_code='zh',
              output_format=dict(format='mp3',sample_rate=48000),enable_subtitle=True,
              voice_settings=dict(speed=1.06 if part=='lines' else 1.04,instructions=[instr]))
    req=Request('https://voice.cn-beijing.volces.com/api/v3/text-to-speech/multi_'+speaker+'_v3_uranus_bigtts/streaming',
        headers={'Content-Type':'application/json','X-Request-Id':str(uuid.uuid4()),'X-Api-Key':key},
        data=json.dumps(body,ensure_ascii=False).encode('utf-8'))
    chunks=[];marks=[]
    try:
        with urlopen(req,timeout=75) as response:
            for line in response:
                s=line.decode().strip().removeprefix('data:').strip()
                if not s.startswith('{'):continue
                d=json.loads(s)
                if d.get('event')=='audio':chunks.append(base64.b64decode(d['audio']))
                if d.get('event')=='alignment':marks.append(d.get('alignment',d.get('words',{})))
                if d.get('event')=='error':
                    msg=str(d['error']).replace(key,'***')
                    print(hero,re.sub('[a-zA-Z0-9-]{23,}','***',msg)[:190]);return False
    except HTTPError as err:
        print(hero,part,'speech HTTP',err.code);return False
    except URLError as err:
        print(hero,part,'speech network unavailable',type(err.reason).__name__);return False
    if not chunks:raise RuntimeError('no samples')
    CACHE.mkdir(exist_ok=True,parents=True)
    base.with_suffix('.mp3').write_bytes(b''.join(chunks))
    base.with_suffix('.json').write_text(json.dumps(marks,ensure_ascii=False),encoding='utf8')
    print(hero,part,len(chunks),len(marks),flush=True)
    return True
if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--record',action='store_true',required=True)
    cli.add_argument('hero',nargs='+',choices=list(book))
    cli.add_argument('--part',default='all',choices=['lines','effort','power','duel','breath','all'])
    args=cli.parse_args()
    for hero in args.hero:
        if args.part in ('duel','breath') and hero not in duel:cli.error('Highlands cast only')
        for part in ['lines','effort','power'] if args.part=='all' else [args.part]:
            if render(hero,part) is False:raise SystemExit(1)
