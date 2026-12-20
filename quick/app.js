import {parseResult} from './import.js'
const detector=!!chrome.runtime.getManifest().content_scripts
const connected=!!chrome.runtime.getManifest().host_permissions
import {tones,caption,summary,heading,metric,award} from './engine.js'
import {decode,render,jpeg} from './image.js'
import {connectUI} from './client.js'
const $=id=>document.getElementById(id)
const defaults={theme:'System',tone:'Professional',tags:'#LeetCode #DSA #CodingJourney',days:90,quality:'.92',notify:true,milestones:true}
let posts={},rows,p,r,i=0,photo,timeout,dirty=false
function say(t){
  $('notice').textContent=t;$('notice').hidden=false
  clearTimeout(timeout);timeout=setTimeout(()=>$('notice').hidden=true,5000)
}
window.addEventListener('unhandledrejection',e=>say(e.reason?.message||'Operation failed. Please try again.'))
async function send(type,extra={}){
  const res=await chrome.runtime.sendMessage({type,...extra})
  if(!res||res.error||(!res.ok&&type!=='list'&&type!=='prefs'))throw Error(res?.error||'Result no longer available. Refresh the page.')
  return res
}
for(const t of Object.keys(tones))for(const id of ['tone','defaultTone'])$(id).add(new Option(t))
const theme=matchMedia('(prefers-color-scheme: dark)')
function apply(){document.documentElement.classList.toggle('dark',p.theme==='Dark'||(p.theme==='System'&&theme.matches))}
theme.onchange=apply
function release(){photo?.close();photo=null;$('file').value=''}
let current='',epoch=0,undoText
async function route(){
  if(dirty&&!confirm('Leave without saving your caption changes?')){history.replaceState(null,'','#'+current);return}
  const request=++epoch
  dirty=false;release()
  $('paste').value=''
  $('undo').hidden=true
  undoText=undefined
  const data=await send('list')
  const marks=connected?await chrome.storage.local.get(data.rows.map(x=>'post_'+x.id)):{}
  if(request!==epoch)return
  rows=data.rows;posts=marks;p={...defaults,...data.prefs};apply()
  current=location.hash.slice(1)||'home'
  r=rows.find(item=>item.id===current)
  const page=r?'editor':['new','settings'].includes(current)?current:'home'
  for(const el of document.querySelectorAll('main>section'))el.hidden=el.id!==page
  window.scrollTo(0,0)
  if(page==='home')dashboard()
  if(page==='settings'){
    $('tracking').hidden=!detector
    for(const el of $('preferences').elements)if(el.name){
      if(el.type==='checkbox')el.checked=!!p[el.name]
      else el.value=p[el.name]??''
    }
    connectUI($('connection'),null,say,async kind=>{
      const title=kind==='text'?'LinkeCode text test':'LinkeCode image test'
      const list=await send('list')
      const existing=list.rows.find(x=>x.source==='sample'&&x.title===title)
      if(existing){location.hash=existing.id;return}
      const id='u'+crypto.randomUUID()
      await send('add',{id,data:{title},sample:kind})
      location.hash=id
    })
  }
  if(r){
    const item=r
    $('heading').textContent=heading(r)
    $('meta').textContent=(r.source==='sample'?'TEST DRAFT':r.source==='manual'?'ENTERED':'DETECTED')+'   /   '+new Date(r.at).toLocaleString()
    $('detail').textContent=[r.difficulty,r.language,...['runtime','memory'].map(k=>metric(r,k)&&k+' '+metric(r,k))].filter(Boolean).join('  •  ')
    $('back').href='https://leetcode.com/problems/'+(r.slug||'')
    $('tags').value=r.tags??p.tags;$('tone').value=r.tone??p.tone
    i=0;generate();$('copy').value=r.caption??$('copy').value;count()
    $('card').hidden=!!r.textOnly;paint()
    connectUI($('account'),{id:item.id,caption:()=>$('copy').value,withImage:()=>!$('card').hidden,blob:()=>image(),valid:()=>r===item},say)
  }
}
function dashboard(){
  const {observed,streak,unique}=summary(rows)
  const published=rows.filter(x=>posts['post_'+x.id]?.startsWith('Published ')).sort((a,b)=>Number(posts['post_'+b.id].split(' ').at(-1))-Number(posts['post_'+a.id].split(' ').at(-1)))
  $('published').textContent='Confirmed API posts · '+published.length+(published.length?'  /  Most recent result shared · '+heading(published[0]):'')
  $('published').hidden=!connected
  $('scope').textContent=detector?'These counts reflect retained detected submissions only.':'These counts cover results you entered here. Dates reflect entry time.'
  $('status').textContent=detector&&p.detect&&!p.paused?'Detection enabled':'Manual mode'
  $('stats').replaceChildren()
  const counted=detector?observed:rows
  const stats=detector?[['Accepted',observed.length],['Problems',unique],['Day streak',streak]]:
    [['Results',rows.length],['Ready',rows.filter(x=>x.state==='PREVIEW_READY').length],['Drafts',rows.filter(x=>x.state==='DRAFT').length]]
  stats.push(['Skipped',counted.filter(x=>x.state==='SKIPPED').length])
  for(const [label,value] of stats){
    const box=document.createElement('div'),num=document.createElement('strong')
    box.className='panel';num.textContent=value;box.append(label,num);$('stats').append(box)
  }
  $('counts').textContent=['Easy','Medium','Hard'].map(d=>d+' · '+counted.filter(x=>x.difficulty===d).length).join('     /     ')
  const list=$('history');list.replaceChildren()
  for(const item of rows.filter(x=>!$('filter').value||x.state===$('filter').value)){
    const row=document.createElement('div'),a=document.createElement('a'),sub=document.createElement('small'),del=document.createElement('button')
    row.className='row';a.href='#'+item.id;a.textContent=heading(item)
    sub.textContent=[posts['post_'+item.id]?.replace(/^Pending .*$/,'Check status')?.replace(/ \d{13}$/,''),item.source,new Date(item.at).toLocaleDateString(),item.difficulty,item.state==='PREVIEW_READY'?'Ready':item.state].filter(Boolean).join(' · ')
    del.textContent='Delete';del.onclick=async()=>{if(confirm('Delete this local result and its caption?')){await send('delete',{id:item.id,revision:item.revision});route()}}
    a.append(sub);row.append(a,del);list.append(row)
  }
  if(!list.children.length){
    const a=document.createElement('a');a.href='#new';a.textContent='Add an accepted result →'
    list.append('No results here yet. ',a)
  }
}
$('filter').onchange=dashboard
$('parse').onclick=()=>{
  try{
    const fields=parseResult($('paste').value)
    const form=$('entry')
    if([...form.elements].some(el=>el.name&&el.value)&&!confirm('Replace existing fields with pasted results?'))return
    form.reset()
    for(const [key,value] of Object.entries(fields))form.elements.namedItem(key).value=value
    $('paste').value=''
    say('Review the imported fields before creating your preview.')
  }catch(e){say(e.message)}
}
let creating=false
$('entry').onsubmit=async e=>{
  e.preventDefault()
  if(creating)return
  const data=Object.fromEntries(new FormData(e.target))
  if(data.runtime)data.runtime+=' ms'
  if(data.memory)data.memory+=' MB'
  const id='u'+crypto.randomUUID()
  creating=true
  try{await send('add',{id,data});e.target.reset();location.hash=id}finally{creating=false}
}
function count(){$('counter').textContent=$('copy').value.length+' / 3000'}
function checkpoint(){
  undoText=$('copy').value
  $('undo').hidden=false
}
$('undo').onclick=()=>{
  if(undoText===undefined)return
  $('copy').value=undoText;undoText=undefined;$('undo').hidden=true;dirty=true;count()
}
function generate(){
  $('copy').value=caption(r,$('tone').value,i,$('tags').value,p.template,p.milestones?award(rows,r):'')
  count()
}
$('copy').oninput=()=>{dirty=true;count()}
$('regen').onclick=()=>{checkpoint();i++;generate();dirty=true}
$('tone').onchange=()=>{checkpoint();generate();dirty=true}
$('reset').onclick=()=>{checkpoint();i=0;$('tone').value=p.tone;$('tags').value=p.tags;generate();dirty=true}
$('tags').onchange=()=>{
  checkpoint()
  const tags=caption(r,'Minimal',0,$('tags').value,'{hashtags}')
  $('copy').value=[$('copy').value.replace(/(?:^|\n)(?:#[\p{L}\p{N}_]+\s*)+$/u,'').trimEnd(),tags].filter(Boolean).join('\n\n')
  dirty=true;count()
}
function getText(){
  const t=$('copy').value
  if(!t.trim()||t.length>3000)throw Error('Use 1 to 3,000 characters.')
  return t
}
$('save').onclick=async()=>{
  const item=r,caption=getText(),tone=$('tone').value,tags=$('tags').value,textOnly=$('card').hidden
  const result=await send('save',{id:item.id,revision:item.revision,caption,tone,tags,textOnly})
  if(r!==item)return
  item.revision=result.revision
  dirty=caption!==$('copy').value||tone!==$('tone').value||tags!==$('tags').value||textOnly!==$('card').hidden
  say('Caption saved locally')
}
$('skip').onclick=async()=>{if(dirty&&!confirm('Skip and discard unsaved edits?'))return;await send('skip',{id:r.id,revision:r.revision});dirty=false;location.hash='home'}
$('clipboard').onclick=async()=>{const t=getText();try{await navigator.clipboard.writeText(t);say('Copied to clipboard')}catch{$('copy').select();say('Press Ctrl+C or ⌘C to copy')}}
function paint(){
  const off=$('card').hidden
  $('kind').textContent=off?'Text only':photo?'Custom crop':'Result card'
  $('download').disabled=off;$('crop').hidden=!photo||off
  if(off)$('card').width=1
  if(!off)render($('card'),r,p,photo,{zoom:+$('zoom').value,x:+$('x').value,y:+$('y').value})
}
for(const k of ['x','y','zoom'])$(k).oninput=paint
$('replace').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const file=$('file').files[0],item=r
  if(!file)return
  const next=await decode(file)
  if(item!==r){next.close();return}
  release();dirty=true;photo=next;$('zoom').value=1;$('x').value=$('y').value=.5;$('card').hidden=false;paint()
}
$('restore').onclick=()=>{dirty=true;release();$('card').hidden=false;paint()}
$('remove').onclick=()=>{dirty=true;release();$('card').hidden=true;paint()}
const image=()=>$('card').hidden?null:jpeg($('card'),+p.quality)
$('download').onclick=async()=>{
  const a=document.createElement('a')
  a.download='LinkeCode-'+(r.number||'result')+'.jpg';a.href=URL.createObjectURL(await image());a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('preferences').onsubmit=async e=>{
  e.preventDefault()
  const prefs=Object.fromEntries(new FormData(e.target))
  for(const el of e.target.elements)if(el.type==='checkbox')prefs[el.name]=el.checked
  if(+prefs.days<+p.days&&!confirm('Remove results older than '+prefs.days+' days?'))return
  await send('prefs',{prefs});p=prefs;apply();say(detector?'Saved. Reload open problem tabs to update detection.':'Settings saved.')
}
for(const key of ['clear','erase'])$(key).onclick=async()=>{
  if(confirm(key==='clear'?'Permanently remove local results and captions?':'Erase local data and sign out? Disconnect first to end server access immediately.')){
    await send(key)
    // Clear forms, temporary images and page state as well as persisted data.
    dirty=false
    if(typeof location.replace==='function')location.replace('index.html?cleared='+Date.now()+'#home')
    else location.hash='home'
  }
}
$('export').onclick=async()=>{
  const data=await send('list')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify({format:1,results:data.rows},null,2)],{type:'application/json'}))
  link.download='LinkeCode-history.json';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
window.onhashchange=route
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
route()
