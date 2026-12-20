import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db={},listener={}
const hook={addListener:f=>listener.handle=f}
const chrome={runtime:{onMessage:hook,getURL:x=>'chrome-extension://test/'+x},action:{onClicked:{addListener(){}}},storage:{local:{async setAccessLevel(){},async get(){return structuredClone(db)},async set(v){Object.assign(db,structuredClone(v))}}}}
vm.runInNewContext(fs.readFileSync('extension/worker.js','utf8'),{chrome})
function tab(){
  let check,click,nodes=[]
  const node=(innerText,dataset={})=>({innerText,dataset,childElementCount:0,checkVisibility:()=>true,getClientRects:()=>[1],querySelector:()=>null,matches:()=>false})
  const location={pathname:'/problems/two-sum/'}
  const document={body:{},addEventListener(k,f){if(k==='click')click=f},querySelectorAll:q=>q.startsWith('h1')?[node('1. Two Sum')]:q.startsWith('[class')?[node('Easy')]:nodes}
  const sendMessage=m=>new Promise(resolve=>listener.handle(m,{url:'https://leetcode.com'+location.pathname},resolve))
  vm.runInNewContext(fs.readFileSync('extension/content/detect.js','utf8'),{chrome:{runtime:{sendMessage,onMessage:{addListener(){}}}},document,location,window:{addEventListener(){}},crypto,CSS:{escape:x=>x},MutationObserver:class{observe(){}disconnect(){}},setInterval:f=>check=f,setTimeout(){},clearTimeout(){},clearInterval(){}})
  return {location,arm:()=>click({isTrusted:true,target:{closest:()=>node('Submit')}}),result(id,v='Accepted',stats='Runtime 0 ms Beats 81% Memory 10 MB Beats 50% Language C++'){
    nodes=[{...node(v),parentElement:node(v+' '+stats,{submissionId:id})}]
    check?.()
  }}
}
const wait=()=>new Promise(r=>setImmediate(r))
db.prefs={detect:true,notify:false}
const a=tab(),b=tab();await wait()
a.result('10');a.arm();a.result('10');await wait();assert(!db.rows)
a.arm();a.result('11','Wrong Answer');await wait();assert(!db.rows)
for(const t of [a,b]){t.arm();t.result('12')}
await wait();assert.equal(db.rows.length,1);assert.equal(db.rows[0].runtimePct,'81');assert.equal(db.rows[0].language,'C++')
a.arm();a.result('13','Accepted','Runtime 1 ms');b.arm();b.result('14','Accepted','Memory 12 MB')
await wait();assert.equal(db.rows.length,3);assert(!db.rows[0].runtime && !db.rows[1].memory)
a.arm();a.location.pathname='/problems/different/';a.result('15')
db.prefs.paused=true;b.arm();b.result('16');await wait();assert.equal(db.rows.length,3)
console.log('Simulated detector and worker passed')
