import {randomUUID,createHash} from 'node:crypto';
import {places} from '../lib/places.mjs';
import {rewardRules} from '../lib/reward-rules.mjs';
const rules=rewardRules();
const key='gng:preview:rewards:v1';
const shops=places.map(r=>r[1]);
const cas="if (redis.call('GET',KEYS[1]) or '') ~= ARGV[1] then return 0 end redis.call('SET',KEYS[1],ARGV[2]); return 1";
async function redis(command) {
  const r=await fetch(process.env.GNG_REDIS_REST_URL,{method:'POST',headers:{Authorization:'Bearer '+process.env.GNG_REDIS_REST_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(command),signal:AbortSignal.timeout(4500)});
  const data=await r.json();
  if(!r.ok||data.error) throw new Error('storage');
  return data.result;
}
// 共有テストのみ。実際の決済、店舗精算には使用しない。
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private,no-store');
  const fail=(status,error)=>res.status(status).json({error});
  if(process.env.VERCEL_ENV==='production'||!process.env.GNG_REDIS_REST_URL||!process.env.GNG_REDIS_REST_TOKEN)
    return fail(503,'共有テストは停止中です。');
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||
    req.headers.origin!=='https://'+req.headers.host) return fail(403,'リクエストを確認してください。');
  const action=req.body;
  if(!action||JSON.stringify(action).length>4096)return fail(400,'入力が長すぎます。');
  let token=req.headers.cookie?.match(/(?:^|;\s*)__Host-gng-test=([a-f\d-]{36})(?:;|$)/)?.[1];
  if(!token){
    if(action.type!=='read')return fail(401,'再読み込みしてください。');
    token=randomUUID();
    res.setHeader('Set-Cookie','__Host-gng-test='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000');
  }
  const user=createHash('sha256').update(token).digest('hex');
  try {
    for(let i=0;i<4;i++){
      const old=await redis(['GET',key]);
      const db=old?JSON.parse(old):{reviews:[],coupons:[]};
      let view;
      try { view=rules.apply(db,user,action,shops,Date.now(),randomUUID); }
      catch(e){return fail(400,e.message);}
      if(action.type==='read'||await redis(['EVAL',cas,1,key,old||'',JSON.stringify(db)]))return res.status(200).json(view);
    }
    return fail(409,'更新が重なりました。再読み込みしてください。');
  } catch {return fail(503,'現在データを取得できません。再度お試しください。');}
}
