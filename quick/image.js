import {heading,metric} from './engine.js'
export function render(canvas,r,p,photo,crop){
  const w=canvas.width=1200,h=canvas.height=p.square?1200:675
  const c=canvas.getContext('2d')
  c.fillStyle=p.lightCard?'#e8f5e9':'#0c2923';c.fillRect(0,0,w,h)
  if(photo){
    const scale=Math.max(w/photo.width,h/photo.height)*crop.zoom
    const dw=photo.width*scale,dh=photo.height*scale
    c.drawImage(photo,(w-dw)*crop.x,(h-dh)*crop.y,dw,dh)
    return
  }
  const ink=p.lightCard?'#10352a':'#f7fff8',green=p.lightCard?'#117348':'#b2fa85'
  function label(t,x,y,size,color=ink,weight=600){
    c.fillStyle=color;c.font=weight+' '+size+'px Arial, "DejaVu Sans", sans-serif';c.fillText(t,x,y,1060)
  }
  c.strokeStyle=p.lightCard?'#d3e8d6':'#193d33';c.lineWidth=2
  for(let radius=50;radius<600;radius+=24){
    c.beginPath();c.arc(1130,0,radius,0,Math.PI*2);c.stroke()
  }
  label(r.source==='sample'?'LINKECODE     /     PREVIEW':'LEETCODE     /     '+(r.number?'#'+r.number:'PRACTICE'),66,89,26)
  c.beginPath();c.strokeStyle=green;c.lineWidth=5
  c.moveTo(895,78);c.lineTo(905,88);c.lineTo(924,66);c.stroke()
  label(r.source==='sample'?'SAMPLE':'ACCEPTED',940,89,26,green)
  const y=h*.43
  const title=r.title||heading(r)
  const size=Math.min(82,Math.max(36,1800/title.length))
  c.font='700 '+size+'px Arial'
  const lines=['']
  for(const word of title.split(' ')){
    if(c.measureText(lines.at(-1)+' '+word).width>1040 && lines.at(-1) && lines.length<3)lines.push('')
    lines[lines.length-1]+=(lines.at(-1)?' ':'')+word
  }
  lines.forEach((line,i)=>label(line,66,y+(i-(lines.length-1)/2)*size*1.15,size,ink,700))
  label([!p.hideDifficulty&&r.difficulty,r.language].filter(Boolean).join('   /   '),68,y+Math.max(104,lines.length*size*.6+43),32,green)
  c.fillStyle=green;c.fillRect(68,h-181,1064,2)
  const keys=['runtime','memory'].filter(k=>!p.hideStats&&metric(r,k))
  if(!keys.length)label('LinkeCode',68,h-72,32)
  keys.forEach((k,i)=>{
    label(k.toUpperCase(),68+550*i,h-114,21,green)
    label(metric(r,k),68+550*i,h-53,35)
  })
}
export async function decode(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8000000)throw Error('Choose a PNG, JPEG or WebP under 8 MB.')
  const bitmap=await createImageBitmap(file)
  if(bitmap.width*bitmap.height>32000000){bitmap.close();throw Error('Choose an image under 32 megapixels.')}
  return bitmap
}
export function jpeg(canvas,quality){
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not prepare image. Try text only.')),'image/jpeg',quality))
}
