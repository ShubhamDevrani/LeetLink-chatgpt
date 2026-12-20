const db = chrome.storage.local
const ready = db.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})
const openEditor = (id='') => chrome.tabs.create({url:chrome.runtime.getURL('index.html#'+encodeURIComponent(id))})
chrome.action.onClicked.addListener(()=>openEditor('settings'))
let queue = Promise.resolve()
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  queue = queue.then(()=>handle(msg,sender)).then(reply).catch(()=>reply({error:'Unable to save. Check storage and reopen LinkeCode.'}))
  return true
})
async function handle(m,s){
  await ready
  const local = s.url?.startsWith(chrome.runtime.getURL('index.html'))
  const slug = s.url?.match(/^https:\/\/leetcode\.com\/problems\/([a-z0-9-]+)\//)?.[1]
  if(!local && !slug) return {}
  let {prefs={},rows=[]}=await db.get(['prefs','rows'])
  if(m.type==='prefs' && local){
    prefs=m.prefs
    await db.set({prefs})
  }
  const kept=rows.filter(r=>Date.now()-r.at<(prefs.days||90)*86400000)
  if(kept.length!==rows.length){
    await db.remove(rows.filter(x=>!kept.includes(x)).map(x=>'post_'+x.id))
    await db.set({rows:kept})
  }
  rows=kept
  if(local && m.type==='prefs') return {ok:true}
  if(local && m.type==='list') return {prefs,rows}
  if(local && m.type==="clear"){await db.remove(["rows",...rows.map(x=>"post_"+x.id)]);return {ok:true}}
  if(local && m.type==='erase'){await db.clear();await chrome.storage.session.clear();return {ok:true}}
  if(!local && m.type==='enabled') return {on:!!prefs.detect && !prefs.paused}
  if(!local && (!prefs.detect||prefs.paused)) return {}
  const row=rows.find(r=>r.id===m.id)
  if(m.type==='add'){
    if(row || !/^(?:s\d{1,25}|u[0-9a-f-]{36})$/.test(m.id)) return {}
    const data={}
    for(const k of ['title','number','language','difficulty','memory','runtime','memoryPct','runtimePct','slug']){
      const v=m.data[k]
      if(typeof v==='string' && v.trim()) data[k]=v.trim().slice(0,140)
    }
    if(!local && data.slug!==slug) return {}
    if(local&&!data.title)return {error:'Enter a problem title.'}
    if(data.difficulty&&!['Easy','Medium','Hard'].includes(data.difficulty))delete data.difficulty
    for(const k of ['runtimePct','memoryPct'])if(data[k]&&(!/^\d+(?:\.\d+)?$/.test(data[k])||Number(data[k])>100))delete data[k]
    if(data.slug&&!/^[a-z0-9-]+$/.test(data.slug))delete data.slug
    rows.unshift({...data,id:m.id,at:Date.now(),source:local?'manual':'observed',state:'PREVIEW_READY'})
    if(local&&['text','image'].includes(m.sample)){
      Object.assign(rows[0],{source:'sample',textOnly:m.sample==='text',tags:'',state:'DRAFT',
        caption:m.sample==='text'?'Testing text publishing from LinkeCode. This is a development test post.':'Testing an image attachment from LinkeCode. This card is a sample.'})
    }
    if(rows.length>500) await db.remove('post_'+rows.pop().id)
    await db.set({rows})
    return {ok:true,notify:prefs.notify!==false}
  }
  if(!row || (!local && (row.slug!==slug || row.source!=='observed'))) return {}
  if(m.type==='open'){await openEditor(row.id);return {ok:true}}
  if(local && (m.revision??0)!==(row.revision??0))return {error:'This result changed in another tab. Copy your edits before reloading.'}
  if(!local && row.state!=='PREVIEW_READY')return {}
  row.revision=(row.revision??0)+1
  if(m.type==='skip') row.state='SKIPPED'
  else if(local && m.type==='save'){
    if(typeof m.caption!=='string'||!m.caption.trim()||m.caption.length>3000)return {error:'Use 1 to 3,000 characters.'}
    Object.assign(row,{caption:m.caption,state:'DRAFT',tone:m.tone,tags:m.tags?.slice(0,300),textOnly:!!m.textOnly})
  }
  else if(local && m.type==='delete'){await db.remove('post_'+row.id);rows=rows.filter(r=>r!==row)}
  else return {}
  await db.set({rows})
  return {ok:true,revision:row.revision}
}
