(()=>{
  const send=m=>chrome.runtime.sendMessage(m)
  const slug=()=>location.pathname.split('/')[2]
  const sid=()=>location.pathname.match(/\/submissions\/(\d+)/)?.[1]
  const visible=n=>n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && n.getClientRects().length
  const text=n=>n?.innerText?.trim()||''
  const select=q=>[...document.querySelectorAll(q)].filter(visible)
  function metadata(){
    const title=select('h1,h2,a[href^="/problems/'+CSS.escape(slug())+'/"],[data-cy="question-title"]').map(text).map(t=>t.match(/^(\d+)\.\s+([^\n]{1,140})$/)).find(Boolean)
    const difficulty=select('[class*="difficulty" i],[class*="text-difficulty"],[data-difficulty]').map(text).find(t=>/^(Easy|Medium|Hard)$/.test(t))
    return {number:title?.[1],title:title?.[2],difficulty}
  }
  function verdicts(){
    return select('[data-e2e-locator="submission-result"],[data-cy="submission-result"],[role=status],h2,h3,span,div[class*="text-"]').filter(n=>n.childElementCount<3 && /^(Accepted|Wrong Answer|Runtime Error|Compile Error|Time Limit Exceeded|Memory Limit Exceeded|Output Limit Exceeded)$/.test(text(n)))
  }
  function read(n){
    let p=n
    for(let i=0;i<8 && p && p!==document.body;i++,p=p.parentElement){
      if(p.querySelector('textarea,.monaco-editor,pre,article')) break
      const t=text(p).replace(/\s+/g,' ')
      if(t.length>1300) break
      const id=p.dataset.submissionId||sid()
      if(!id && !/\d+\s*\/\s*\d+\s*testcases passed/i.test(t)) continue
      if(!/Runtime|Memory/i.test(t) && !p.matches('[data-submission-id],[data-cy="result-panel"]') && !/testcases passed/i.test(t)) continue
      const data={}
      for(const [k,re] of [['runtime',/Runtime\s*:?\s*(\d+(?:\.\d+)?\s*ms)\b([^]*?)(?=Memory|$)/i],['memory',/Memory\s*:?\s*(\d+(?:\.\d+)?\s*MB)\b([^]*?)(?=Runtime|$)/i]]){
        const match=t.match(re)
        if(!match) continue
        data[k]=match[1]
        const pct=match[2].match(/Beats\s*(\d+(?:\.\d+)?)\s*%/i)?.[1]
        if(pct && +pct<=100) data[k+'Pct']=pct
      }
      data.language=t.match(/Language\s*:?\s*([\w+#.-]+)/i)?.[1] || text(p.querySelector('[data-language]'))
      return {id,data}
    }
  }
  let attempt,timer,poll,delay
  const observer=new MutationObserver(()=>{clearTimeout(delay);delay=setTimeout(check,180)})
  function stop(){
    observer.disconnect();clearTimeout(timer);clearTimeout(delay);clearInterval(poll);attempt=null
  }
  function check(){
    const a=attempt
    if(!a || slug()!==a.slug) return stop()
    for(const n of verdicts()){
      if(a.old.has(n) && a.old.get(n)===text(n) && (!sid()||sid()===a.sid)) continue
      if(text(n)!=='Accepted') return stop()
      const result=read(n)
      if(!result || (result.id && a.ids.has(result.id))) continue
      const id=result.id?'s'+result.id:a.key
      const data={...a.meta,...result.data,slug:a.slug}
      stop()
      send({type:'add',id,data}).then(r=>{if(r.notify) toast(id,data.title)}).catch(()=>{})
      return
    }
  }
  function arm(){
    stop()
    const nodes=verdicts()
    attempt={slug:slug(),sid:sid(),meta:metadata(),key:'u'+crypto.randomUUID(),old:new Map(nodes.map(n=>[n,text(n)])),ids:new Set([sid(),...nodes.map(n=>read(n)?.id)].filter(Boolean))}
    observer.observe(document.body,{subtree:true,childList:true,characterData:true})
    poll=setInterval(check,1100);timer=setTimeout(stop,120000)
  }
  function toast(id,title){
    const host=document.createElement('aside')
    host.style.cssText='position:fixed;bottom:20px;right:20px;z-index:2147483647'
    const root=host.attachShadow({mode:'open'})
    root.innerHTML='<style>section{background:#102923;color:white;padding:20px;border-radius:18px;font:15px system-ui;max-width:290px;box-shadow:0 8px 30px #0003}button{cursor:pointer;border:0;border-radius:20px;padding:9px 14px;margin:15px 5px 0 0;background:#29463c;color:white}button:first-of-type{background:#aff981;color:#13291b}</style><section role="status"><strong>✓ Accepted</strong><div></div><button>Review post</button><button>Edit</button><button>Skip</button></section>'
    root.querySelector('div').textContent=title||'Your result is ready'
    root.querySelectorAll('button').forEach((b,i)=>b.onclick=e=>{if(!e.isTrusted)return;send({type:i===2?'skip':'open',id});host.remove()})
    document.body.append(host);setTimeout(()=>host.remove(),18000)
  }
  let enabled=false
  function refresh(){send({type:'enabled'}).then(r=>{enabled=r.on;if(!enabled)stop()}).catch(stop)}
  refresh()
  chrome.runtime.onMessage.addListener(m=>{if(m.type==='refresh') refresh()})
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button,[role="button"],[data-e2e-locator="console-submit-button"]')
    if(!enabled||!e.isTrusted||!b)return
    if(/^Submit$/i.test(text(b)||b.ariaLabel)||b.dataset.e2eLocator==='console-submit-button') arm()
    else if(/^Run$/i.test(text(b))) stop()
  },true)
  document.addEventListener('keydown',e=>{if(enabled&&e.isTrusted&&e.key==='Enter'&&(e.metaKey||e.ctrlKey))arm()},true)
  window.addEventListener('pagehide',stop)
})()
