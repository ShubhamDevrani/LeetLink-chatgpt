import assert from 'node:assert/strict'
class Element{
  constructor(){this.children=[];this.isConnected=true}
  append(...kids){this.children.push(...kids)}
  replaceChildren(){this.children.forEach(el=>el.isConnected=false);this.children=[]}
  querySelector(){return this.children.at(-1)}
  remove(){this.isConnected=false}
  button(name){return this.children.find(el=>el.textContent===name&&el.isConnected)}
}
const db={}
global.document={createElement:()=>new Element()}
global.chrome={runtime:{getManifest:()=>({host_permissions:['https://example.invalid/*']})},storage:{
  session:{get:async()=>({session:'session'})},
  local:{get:async()=>({...db}),set:async data=>Object.assign(db,data),remove:async key=>delete db[key]}
}}
Object.defineProperty(navigator,'locks',{value:{request:(_,f)=>f()}})
let approved=false,posts=0,mode='timeout',status='UNKNOWN'
global.confirm=()=>approved
global.fetch=async(url,opts)=>{
  const path=new URL(url).pathname
  if(path==='/me')return Response.json({name:'Member',sub:'first',member:'original',canPost:true,canImage:false})
  if(path==='/status')return Response.json({state:status,post:status==='PUBLISHED'?'urn:li:share:1':undefined,created:1})
  assert.equal(path,'/publish')
  assert(approved)
  assert.equal(JSON.parse(opts.body).sub,'first')
  posts++
  if(mode==='timeout')throw Error('network timeout')
  if(mode==='limit')return Response.json({retry:true,error:'Try later'},{status:429})
  return Response.json({post:'urn:li:share:2'})
}
const {connectUI}=await import('../extension/client.js')
const item={id:'s1',valid:()=>true,caption:()=> 'Test',withImage:()=>false,blob:()=>null}
const box=new Element()
const refresh=()=>connectUI(box,item,()=>{})
const click=label=>box.button(label).onclick()
await refresh()
await click('Post to LinkedIn');assert.equal(posts,0)
approved=true
await click('Post to LinkedIn');assert.equal(posts,1)
assert(!box.button('Post to LinkedIn'));assert.equal(db.post_s1,'Pending original')
await click('Check publication status')
assert(!box.button('Post to LinkedIn'));assert.equal(posts,1)
status='PUBLISHED'
await click('Check publication status')
assert.match(db.post_s1,/^Published /);assert.equal(posts,1)
item.id='s2';mode='limit';await refresh()
await click('Post to LinkedIn');assert(!db.post_s2)
mode='ok';await click('Post to LinkedIn');assert.match(db.post_s2,/^Published /)
await refresh();assert(!box.button('Post to LinkedIn'))
console.log('Simulated client confirmation, recovery and rate limit tests passed')
