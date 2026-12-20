import {copyFileSync,mkdirSync,readFileSync,writeFileSync,readdirSync,rmSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const target='unpacked'
const manifest=JSON.parse(readFileSync('extension/manifest.json'))
const detector=process.argv.includes('--detector')
const connected=process.argv.includes('--connect')
for(const arg of process.argv.slice(2))if(!['--detector','--connect'].includes(arg))throw Error('Unknown build switch')
const files=['worker.js','engine.js','image.js','import.js','index.html','app.js','options.html','style.css',...Object.values(manifest.icons)]
if(detector)files.push('content/detect.js')
else delete manifest.content_scripts
let connect="'none'",images="'self'"
if(connected){
  const origin=process.env.ORIGIN
  if(!/^https:\/\/[a-z0-9.-]+$/.test(origin)||new URL(origin).origin!==origin)throw Error('Set ORIGIN to the canonical HTTPS service origin.')
  manifest.permissions.push('identity')
  manifest.host_permissions=[origin+'/*']
  connect=origin
  images+=' https://*.licdn.com'
}
manifest.content_security_policy={extension_pages:`default-src 'none'; script-src 'self'; style-src 'self'; img-src ${images}; connect-src ${connect}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'`}
// Refuse to package arbitrary leftover files or developer credentials.
const known=new Set([...files,'content/detect.js','client.js','manifest.json','assets','content'])
if(existsSync(target)){
  for(const path of readdirSync(target,{recursive:true}))if(!known.has(path.replaceAll('\\','/')))throw Error('Unexpected output file: '+path)
  rmSync(target,{recursive:true})
}
mkdirSync(target+'/assets',{recursive:true})
if(detector)mkdirSync(target+'/content')
for(const path of files)copyFileSync('extension/'+path,target+'/'+path)
if(connected)copyFileSync('extension/client.js',target+'/client.js')
else writeFileSync(target+'/client.js',"export function connectUI(box){box.textContent='Manual sharing · Your account is selected on LinkedIn.'}\n")
writeFileSync(target+'/manifest.json',JSON.stringify(manifest,null,2))
