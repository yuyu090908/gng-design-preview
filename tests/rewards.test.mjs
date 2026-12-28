import test from 'node:test';
import assert from 'node:assert/strict';
import {rewardRules} from '../lib/reward-rules.mjs';
import handler from '../api/rewards.mjs';
import {randomUUID} from 'node:crypto';
const rules=rewardRules(), shops=['first','second'];
const review={type:'post',visited:true,rating:1,body:'夕方に訪問したときは比較的静かでした。駅を出たところに案内がなく迷いました。',notes:['','','']};
const details=['会計前にサービス料の説明がありました','窓際の対応は少し時間がかかりました','最寄り駅を出てから歩いて十分程度'];
function setup(){
 const db={reviews:[],coupons:[]};
 const run=(input,user='a',time=1)=>rules.apply(db,user,{shop:'first',...input},shops,time,randomUUID);
 const balance=()=>run({type:'read'}).balance;
 return {db,run,balance};
}
test('投稿の必須条件・重複・補足コピペ',()=>{
 const {run,balance}=setup();
 for(const change of [{visited:false},{body:'短い'},{body:'あ'.repeat(90)},{shop:'unknown'},{rating:7},{notes:[details[0],details[0],'']}]){
   assert.throws(()=>run({...review,...change}));
 }
 assert.equal(run(review).balance,20);
 assert.throws(()=>run({...review,body:review.body+'追記'}));
 assert.throws(()=>run({...review,shop:'second'}));
 assert.equal(balance(),20);
});
test('低評価でも同じポイント・自己いいねと重複を阻止・加算は10人まで',()=>{
 const {run,balance}=setup();
 const view=run({...review,notes:details});
 assert.equal(view.balance,50);
 const like={type:'like',id:view.reviews[0].id};
 assert.throws(()=>run(like));
 for(let i=0;i<11;i++)run(like,'other'+i);
 assert.throws(()=>run(like,'other1'));
 assert.equal(balance(),100);
});
test('店舗・利用者ごとの割引券、返還、二重利用・残高不足の拒否',()=>{
 const {run,balance}=setup();
 const exchange={type:'exchange',cost:100};
 assert.throws(()=>run(exchange));
 const r=run({...review,notes:details});
 for(let i=0;i<10;i++)run({type:'like',id:r.reviews[0].id},'reader'+i);
 assert.throws(()=>run({...exchange,cost:1}));
 const code=run(exchange).coupons[0].code;
 assert.equal(balance(),0);
 assert.throws(()=>run({type:'use',code},'other'));
 assert.throws(()=>run({type:'use',code,shop:'second'}));
 run({type:'cancel',code});
 assert.throws(()=>run({type:'cancel',code}));
 assert.equal(balance(),100);
 const used={type:'use',code:run(exchange).coupons[0].code};
 run(used);
 assert.throws(()=>run(used));
 assert.throws(()=>run({...used,type:'cancel'}));
 assert.equal(balance(),0);
});
test('Redis 互換ストアへの同時書き込み競合を再検査し二重付与を防止',async t=>{
 const {places}=await import('../lib/places.mjs');
 const store={value:null}, old=process.env;
 process.env={...old,VERCEL_ENV:'preview',GNG_REDIS_REST_URL:'https://test.invalid',GNG_REDIS_REST_TOKEN:'test'};
 t.after(()=>{process.env=old});
 t.mock.method(globalThis,'fetch',async (_,options)=>{
  const cmd=JSON.parse(options.body);
  let result=store.value;
  if(cmd[0]==='EVAL'){
    result=Number((store.value||'')===cmd[4]);
    if(result)store.value=cmd[5];
  }
  return {ok:true,json:async()=>({result})};
 });
 const shop=places[0][1];
 async function request(body,cookie){
   const res={setHeader(k,v){if(k==='Set-Cookie')this.cookie=v.split(';')[0]},status(code){this.code=code;return this},json(data){this.data=data}};
   await handler({headers:{origin:'https://test.invalid',host:'test.invalid',cookie,'content-type':'application/json'},method:'POST',body:{shop,...body}},res);
   return res;
 }
 const a=await request({type:'read'}), b=await request({type:'read'});
 const {data}=await request(review,a.cookie);
 const like={type:'like',id:data.reviews[0].id};
 const results=await Promise.all([request(like,b.cookie),request(like,b.cookie)]);
 assert.deepEqual(results.map(x=>x.code).sort(),[200,400]);
 assert.equal((await request({type:'read'},a.cookie)).data.balance,25);
 process.env.VERCEL_ENV='production';
 assert.equal((await request(like,b.cookie)).code,503);
});
