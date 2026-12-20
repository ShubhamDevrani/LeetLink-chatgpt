export const tones={
  Professional:['Today’s LeetCode practice','Solved on LeetCode','A new accepted solution'],
  Casual:['One more down!','Today’s little win','Just solved this one'],
  Funny:['The judge and I agree for once.','Green looks good on this submission.','Plot twist: the computer said yes.'],
  'Humble Brag':['A small win I’m proud of','Happy to add this one to the list','Taking a moment to enjoy this solve'],
  Motivational:['Progress, one problem at a time.','Another step toward stronger problem-solving skills.','Small steps add up.'],
  Minimal:['Accepted ✓','Solved','LeetCode ✓']
}
export const heading=r=>[r.number&&'#'+r.number,r.title].filter(Boolean).join(' · ')||'LeetCode submission'
export function metric(r,k){
  return [r[k],r[k+'Pct']!=null && r[k+'Pct']!=='' && 'Beats '+r[k+'Pct']+'%'].filter(Boolean).join(' · ')
}
export function caption(r,tone,i,tags,template='',milestone=''){
  const options=tones[tone]||tones.Professional
  const opening=options[i%options.length]
  const problem=[heading(r),r.difficulty&&'('+r.difficulty+')'].filter(Boolean).join(' ')
  const stats=[r.language,...['runtime','memory'].map(k=>metric(r,k)&&k[0].toUpperCase()+k.slice(1)+' · '+metric(r,k))].filter(Boolean).join('\n')
  const hashtags=[...new Set(tags.split(/[\s,]+/).map(t=>t.replace(/[^\p{L}\p{N}_]/gu,'')).filter(Boolean))].map(t=>'#'+t).join(' ')
  const fields={opening,problem,stats,hashtags,milestone}
  return (template?template.replace(/\{(opening|problem|stats|hashtags|milestone)\}/g,(_,k)=>fields[k]):[milestone,opening,problem,stats,hashtags].filter(Boolean).join('\n\n')).trim()
}
function day(date){
  const d=new Date(date)
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000
}
export function summary(rows,now=Date.now()){
  const observed=rows.filter(r=>r.source==='observed')
  const days=new Set(observed.map(r=>day(r.at)))
  let cursor=day(now),streak=0
  if(!days.has(cursor)) cursor--
  while(days.has(cursor--)) streak++
  const unique=new Set(observed.map(r=>r.slug)).size
  return {observed,streak,unique}
}
export function award(rows,r){
  if(r.source!=='observed')return ''
  const before=rows.filter(x=>x.at<r.at)
  const {unique,streak}=summary([r,...before],r.at)
  const prev=summary(before,r.at)
  if(r.difficulty==='Hard'&&!prev.observed.some(x=>x.difficulty==='Hard'))return 'My first Hard solve tracked with LinkeCode!'
  if(unique>prev.unique && [1,10,50,100,250].includes(unique))return unique===1?'My first solve tracked with LinkeCode!':unique+' distinct problems solved since I started tracking here!'
  if(streak>prev.streak && [7,30].includes(streak))return streak+' days of solving in a row!'
  return ''
}
