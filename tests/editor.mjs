// Lightweight adapter exercises the actual editor module without a Chrome binary.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const html=fs.readFileSync('extension/index.html','utf8')
class Element{
  constructor(){this.value='';this.children=[];this.isConnected=true}
  add(el){this.children.push(el)}
  append(...els){this.children.push(...els)}
  replaceChildren(){this.children=[]}
  getContext(){return new Proxy({measureText:t=>({width:t.length*40})},{get:(o,k)=>o[k]||(()=>{})})}
}
const ids=Object.fromEntries([...html.matchAll(/ id="(.*?)"/g)].map(m=>[m[1],new Element()]))
let listener
const db={}
const storage={local:{async setAccessLevel(){},async get(){return structuredClone(db)},async set(o){Object.assign(db,structuredClone(o))},async remove(keys){for(const k of [keys].flat())delete db[k]}}}
global.chrome={storage,action:{onClicked:{addListener(){}}},runtime:{getManifest:()=>({}),getURL:f=>'chrome-extension://test/'+f,onMessage:{addListener:f=>listener=f},sendMessage:m=>new Promise(resolve=>listener(m,{url:'chrome-extension://test/index.html'},resolve))}}
vm.runInNewContext(fs.readFileSync('extension/worker.js','utf8'),{chrome})
global.document={getElementById:id=>{assert(ids[id],id);return ids[id]},querySelectorAll:()=>[],createElement:()=>new Element(),documentElement:{classList:{toggle(){}}}}
const nativeTimeout=global.setTimeout;global.setTimeout=(fn,ms)=>nativeTimeout(fn,ms).unref()
global.window=global;global.scrollTo=()=>{};global.matchMedia=()=>({});global.addEventListener=()=>{};global.Option=Element;global.confirm=()=>true
global.location={hash:'#home'}
global.FormData=class extends Map{constructor(){super([['number','1'],['title','Two Sum'],['runtime','0']])}}
await import('../extension/app.js')
await new Promise(r=>setImmediate(r))
assert.equal(ids.stats.children.length,4)
await ids.entry.onsubmit({preventDefault(){},target:{reset(){}}})
location.hash='#'+location.hash
await onhashchange()
assert.match(ids.copy.value,/Two Sum/);assert.match(ids.copy.value,/0 ms/)
const original=ids.copy.value
ids.regen.onclick();assert.notEqual(ids.copy.value,original)
ids.reset.onclick();assert.equal(ids.copy.value,original)
ids.tags.value='Arrays';ids.tags.onchange();assert.match(ids.copy.value,/#Arrays/)
ids.remove.onclick();assert(ids.download.disabled)
ids.restore.onclick();assert(!ids.download.disabled)
ids.copy.value='New draft';await ids.save.onclick();assert.equal(db.rows[0].caption,'New draft')
const stale=await chrome.runtime.sendMessage({type:'save',id:db.rows[0].id,revision:0,caption:'stale'});assert(stale.error);assert.equal(db.rows[0].caption,'New draft')
await ids.skip.onclick();assert.equal(db.rows[0].state,'SKIPPED')
await ids.clear.onclick();assert(!db.rows)
console.log('Simulated editor and worker passed')
