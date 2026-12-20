// Only developer builds include a backend host permission.
const origin=chrome.runtime.getManifest().host_permissions?.[0]?.replace(/\/\*$/,'')
const store=chrome.storage.session
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
async function api(path,body={},session){
  const response=await fetch(origin+path,{method:'POST',redirect:'error',credentials:'omit',headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)})
  const data=await response.json()
  if(!response.ok)throw Object.assign(Error(data.error||'Request failed'),{retry:data.retry})
  return data
}
async function login(){
  const verifier=random()
  const challenge=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))),n=>n.toString(16).padStart(2,'0')).join('')
  const redirect=chrome.identity.getRedirectURL('finish')
  const result=new URL(await chrome.identity.launchWebAuthFlow({url:origin+'/start?challenge='+challenge,interactive:true}))
  if(result.origin+result.pathname!==redirect)throw Error('Unexpected sign-in redirect')
  const ticket=new URLSearchParams(result.hash.slice(1)).get('ticket')
  if(result.hash==='#wrong-account')throw Error('Wrong account. Sign in to the selected test profile first.')
  if(!ticket)throw Error('Authorization denied or expired. Try again.')
  return api('/exchange',{ticket,verifier})
}
export async function connectUI(box,item,say,prepare){
  box.replaceChildren()
  if(!origin){box.textContent='Manual sharing · Direct connection unavailable in this build.';return}
  const marker=document.createElement('p')
  box.append(marker)
  const {session}=await store.get('session')
  const action=(title,callback)=>{
    const b=document.createElement('button');b.textContent=title
    b.onclick=async()=>{b.disabled=true;try{await callback()}catch(e){say(e.message)}finally{b.disabled=false}}
    box.append(b)
  }
  let user
  marker.textContent='Checking connection…'
  try{if(session)user=await api('/me',{},session);marker.textContent=user?'Connected · '+user.name:'Disconnected'}
  catch(e){marker.textContent=e.message}
  if(!marker.isConnected)return
  if(user?.picture){
    const avatar=document.createElement('img')
    avatar.width=40;avatar.height=40;avatar.alt='';avatar.referrerPolicy='no-referrer'
    avatar.src=user.picture;marker.before(avatar)
  }
  action(user?'Switch account':session?'Reconnect':'Connect LinkedIn',async()=>{
    const next=await login()
    if(!confirm('Connect '+next.name+' to the LinkeCode test? This does not publish.')){await api('/disconnect',{},next.session);return}
    if(session)await api('/disconnect',{},session)
    await store.set({session:next.session})
    connectUI(box,item,say,prepare)
  })
  if(session)action('Disconnect',async()=>{
    await api('/disconnect',{},session);await store.remove('session');connectUI(box,item,say,prepare)
  })
  if(user&&!item){
    if(prepare&&user.canPost&&user.audience==='CONNECTIONS'){
      action('Preview text test',()=>prepare('text'))
      action('Preview image test',()=>prepare('image'))
    }
    marker.textContent+=user.canPost&&user.audience==='CONNECTIONS'?' · Ready for connections-only tests':' · Sign-in only'
    if(!user.canPost){
      const label=document.createElement('label')
      label.textContent='Test member ID · Copy only for your chosen LinkedIn account'
      const field=document.createElement('input')
      field.readOnly=true;field.value=user.member
      field.onclick=()=>field.select()
      label.append(field);box.append(label)
      action('Copy test member ID',async()=>{
        try{await navigator.clipboard.writeText(user.member);say('Copied your account identifier. This is not a sign-in token.')}
        catch{field.select();say('Press Ctrl+C to copy.')}
      })
    }
  }
  if(!item||!user||!marker.isConnected)return
  const key='post_'+item.id
  const valid=async()=>marker.isConnected&&item.valid()&&(await store.get('session')).session===session
  const mark=async value=>{
    if(!await valid())return
    await chrome.storage.local.set({[key]:value})
  }
  const previous=(await chrome.storage.local.get(key))[key]
  if(previous?.startsWith('Published ')){
    marker.textContent+=' · Already published from this result.'
    return
  }
  if(!user.canPost||user.audience!=='CONNECTIONS'){marker.textContent+=' · Publishing locked. Check Settings.';return}
  if(previous){
    if(previous!=='Pending '+user.member){
      marker.textContent+=' · Unresolved prior attempt. Check the original account before sharing.'
      return
    }
    action('Check publication status',async()=>{
      const status=await api('/status',{id:item.id},session)
      if(!await valid())return
      if(status.state==='PUBLISHED'){
        await mark('Published '+status.post+' '+status.created)
        marker.textContent='Published · '+status.post
      }else if(status.state==='ABSENT'){
        marker.textContent='No server receipt. Check LinkedIn. This result is locked to avoid duplicates.'
      }else marker.textContent=status.state==='UNKNOWN'?'Outcome unknown. Check LinkedIn. Do not repost.':'Still processing. Check again later.'
    })
    marker.textContent+=' · Confirm the previous outcome before sharing again.'
    return
  }
  if(!user.canImage)marker.textContent+=' · Direct posts support text only. For images use manual sharing.'
  marker.textContent+=' · Audience: first-degree connections'
  action('Post to LinkedIn',async()=>navigator.locks.request(key,async()=>{
    if(!await valid()||(await chrome.storage.local.get(key))[key])throw Error('Result or account changed. Reload the editor.')
    const text=item.caption()
    if(!text.trim()||text.length>3000)throw Error('Use 1 to 3,000 characters.')
    if(item.withImage()&&!user.canImage)throw Error('Select Text only or use manual sharing for this image.')
    if(!confirm('Send a REAL post to first-degree connections as '+user.name+(item.withImage()?' with this image?':' without an image?')+'\n\n'+text))return
    marker.textContent='Preparing post…'
    const blob=await item.blob()
    let image
    if(blob)image=await new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.onerror=()=>reject(Error('Cannot read this image. Try another.'))
      reader.readAsDataURL(blob)
    })
    if(!await valid()||item.caption()!==text||!!blob!==item.withImage())throw Error('Review the changed draft or account before posting.')
    await mark('Pending '+user.member)
    if(!await valid())return
    marker.textContent=image?'Uploading image and publishing…':'Publishing…'
    try{
      const result=await api('/publish',{id:item.id,sub:user.sub,name:user.name,audience:'CONNECTIONS',text,image,approved:true},session)
      await chrome.storage.local.set({[key]:'Published '+result.post+' '+(result.created||Date.now())}) // receipt after an approved request

      marker.textContent=(result.existing?'Already published · ':'Published · ')+result.post
      box.querySelector('button:last-child')?.remove()
    }catch(e){
      if(!await valid())return
      if(e.retry){
        await chrome.storage.local.remove(key)
        marker.textContent=e.message
      }else{
        say('Delivery unconfirmed. Check status before sharing.')
        await connectUI(box,item,say,prepare)
      }
    }
  }))
}
