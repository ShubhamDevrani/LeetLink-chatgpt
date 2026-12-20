import {caption,tones,summary,award} from '../extension/engine.js'
import {decode,render} from '../extension/image.js'
import assert from 'node:assert/strict'
const r={title:'Two Sum',number:'1',runtime:'0 ms',runtimePct:'0',source:'observed',slug:'two-sum',at:Date.now()}
for(const tone in tones){
  const all=[0,1,2].map(i=>caption(r,tone,i,'DSA #DSA'))
  assert.equal(new Set(all).size,3)
  for(const s of all){assert.match(s,/Beats 0%/);assert(!s.includes('Memory'));assert.equal(s.split('#DSA').length,2)}
}
assert.equal(caption(r,'Minimal',1,'','{problem}'),'#1 · Two Sum')
const rows=Array.from({length:7},(_,i)=>({...r,at:new Date(2026,11,19-i,12).getTime()}))
assert.equal(summary(rows,rows[0].at).streak,7)
assert.match(award(rows,rows[0]),/^7 days/)
await assert.rejects(decode({type:'image/svg+xml'}))
let draw
const canvas={getContext:()=>({fillRect(){},drawImage(...args){draw=args}})}
render(canvas,r,{}, {width:1600,height:900},{zoom:2,x:.5,y:.5})
assert.deepEqual(draw.slice(1),[-600,-337.5,2400,1350])
console.log('Offline engine tests passed')
import {parseResult} from '../extension/import.js'
assert.deepEqual(parseResult('217. Contains Duplicate\nEasy\nC++\nRuntime\n0 ms\nBeats 91.4%\nMemory 10 MB\nBeats 0%'),{number:'217',title:'Contains Duplicate',language:'C++',difficulty:'Easy',runtime:'0',runtimePct:'91.4',memory:'10',memoryPct:'0'})
assert.throws(()=>parseResult('Wrong Answer\nRuntime 1 ms'))
assert.throws(()=>parseResult('unknown'))
assert.deepEqual(parseResult('Memory 1 MB Beats 110%'),{memory:'1'})
