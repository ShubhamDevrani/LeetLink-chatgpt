// Parse only deliberately pasted fields. Never retain the original clipboard text.
export function parseResult(raw){
  const text=raw.slice(0,6000).replaceAll('\r','').trim()
  if(/^(Wrong Answer|Time Limit Exceeded|Runtime Error|Memory Limit Exceeded|Compile Error|Output Limit Exceeded)\b/im.test(text))throw Error('This looks like an unsuccessful submission. Paste an accepted result.')
  const data={}
  const title=text.match(/^#?(\d{1,10})[.\-: ]+[ \t]*([^\n]{1,120})$/m)
  if(title){data.number=title[1];data.title=title[2].trim()}
  const difficulty=text.match(/^(Easy|Medium|Hard)$/im)?.[1]
  if(difficulty)data.difficulty=difficulty[0].toUpperCase()+difficulty.slice(1).toLowerCase()
  const lang=text.match(/^(?:Language\s*:?\s*)?(C\+\+|C#|C|Python(?: ?[23])?|JavaScript|TypeScript|Java|Ruby|Swift|Rust|Go|Kotlin|Scala|PHP|Dart|Elixir|Erlang|Racket|MySQL|Pandas)$/im)
  if(lang)data.language=lang[1]
  for(const [name,unit] of [['runtime','ms'],['memory','MB']]){
    const match=text.match(new RegExp('^'+name+'\\s*:?\\s*(\\d{1,6}(?:\\.\\d+)?)\\s*'+unit+'\\b(?:\\s*Beats\\s*(\\d+(?:\\.\\d+)?)\\s*%)?','im'))
    if(!match)continue
    data[name]=match[1]
    if(match[2] && Number(match[2])<=100)data[name+'Pct']=match[2]
  }
  if(!Object.keys(data).length)throw Error('No matching fields found. Enter the result below.')
  return data
}
