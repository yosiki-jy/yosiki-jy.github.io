/* Node selection is separate from the active Viewer input. */
(() => {
'use strict'
const q = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
const graph=q('.stage'), scene=q('.world'), dest=q('.destination'), svg=q('.wiring')
const nodes=all('.read'), items=[...nodes,dest], outlets=all('.outlet')
nodes.forEach((node,i)=>node.querySelector('.thumb').src=reels[i].poster)
const tip=q('.graph-content p')
const touch=matchMedia('(pointer:coarse)')
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const desktopTip=tip.cloneNode(true)
const touchTip=document.createElement('p')
const divider=document.createElement('i')
divider.textContent='/'
touchTip.append('Read 한 번 탭으로 연결 ',divider,' 두 번 탭으로 재생')
function resetHint(){hint()}
touch.addEventListener('change',resetHint)
resetHint()
const range=Array.from({length:10},(_,i)=>i+1)
const ports=()=>range.filter(p=>state.slots[p]!==undefined)
const free=()=>range.find(p=>state.slots[p]===undefined)
const zeroPositions=()=>items.map(()=>[0,0])
const state={sel:0,slots:{1:0},port:1}
let offsets=zeroPositions(),selected=[0],camera={x:0,y:0,z:1}
let drag=null,point=null,lastTap=null
const history=[],future=[]
function snapshot(){return {slots:{...state.slots},port:state.port,offsets:offsets.map(pos=>pos.slice())}}
function remember(prev){
  history.push(prev)
  if(history.length>60)history.shift()
  future.length=0
}
function undo(redo){
  const a=redo?future:history,b=redo?history:future
  if(!a.length)return
  b.push(snapshot())
  const prev=a.pop()
  const changed=state.port!==prev.port||state.slots[state.port]!==prev.slots[prev.port]
  state.slots=prev.slots
  state.port=prev.port
  offsets=prev.offsets
  draw()
  if(changed)pulse()
}
function edit(next,active){
  if(range.some(p=>state.slots[p]!==next[p]))remember(snapshot())
  const previousPort=state.port, previousSource=state.slots[previousPort]
  state.slots=next
  state.port=next[active]===undefined?(ports()[0]??null):active
  draw()
  if(previousPort!==state.port||previousSource!==state.slots[state.port])pulse()
}
function assign(p,i){
  if(!range.includes(p)||!nodes[i])return
  if(p===state.port&&state.slots[p]===i){pulse();return}
  edit({...state.slots,[p]:i},p)
}
function unplug(p){
  const next={...state.slots}
  delete next[p]
  edit(next,state.port)
}
function switchTo(p){
  if(state.slots[p]===undefined)return
  state.port=p
  draw()
  pulse()
}
function bounds(el){
  const r=el.getBoundingClientRect(),g=scene.getBoundingClientRect(),z=camera.z
  const x=(r.left-g.left)/z, y=(r.top-g.top)/z, w=r.width/z,h=r.height/z
  return {x,y,w,h,cx:x+w/2,cy:y+h/2}
}
function shape(tag,attrs,parent=svg){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
  parent.append(el)
  return el
}
// Use the exact wire route, including the bends on a two-row graph.
function pulse(){
  svg.querySelector('.signal-pulse')?.remove()
  const pipe=svg.querySelector('.pipe.current')
  if(!pipe||reduceMotion.matches||drag)return
  const spark=shape('g',{class:'signal-pulse','aria-hidden':'true'})
  for(let i=0;i<4;i++){
    shape('path',{class:'trail',d:'M'+(-3-i*12)+' 0h-12',opacity:[.88,.52,.24,.06][i]},spark)
  }
  shape('path',{class:'rays',d:'M-11 0H10M0 -8V8'},spark)
  shape('path',{class:'spark',d:'M0 -4.3L4.4 0L0 4.3L-4.4 0Z'},spark)
  const motion=shape('animateMotion',{
    path:pipe.getAttribute('d'),rotate:'auto',dur:'640ms',begin:'indefinite',fill:'freeze'
  },spark)
  motion.addEventListener('endEvent',()=>spark.remove(),{once:true})
  motion.beginElement()
}
function route(i,x,y,tx,ty,order){
  // On phones, route the first row through the gap between the two lower plates.
  const twoRows=getComputedStyle(nodes[0].parentElement).display==='contents'
  if(twoRows&&i<2&&offsets[i].every(v=>v===0)&&offsets[4].every(v=>v===0)){
    const second=bounds(nodes[2])
    const bend=(y+second.y)*.5
    const lane=scene.clientWidth/2+Math.max(-5,Math.min(5,order*3))
    const y2=second.y+second.h+(ty-second.y-second.h)/2
    return 'M'+x+' '+y+'V'+bend+'H'+lane+'V'+y2+'H'+tx+'V'+ty
  }
  const distance=ty-y
  if(Math.abs(x-tx)<1)return 'M'+x+' '+y+'L'+tx+' '+ty
  if(distance>0){
    const k=Math.min(12,distance*.23,bounds(nodes[i]).h*.135)
    return 'M'+x+' '+y+'V'+(y+k)+'L'+tx+' '+(ty-k)+'V'+ty
  }
  return 'M'+x+' '+y+'v10H'+(tx+(x>tx?1:-1)*bounds(dest).w*.65)+'V'+(ty-11)+'H'+tx+'V'+ty
}
function wire(){
  if(!graph.offsetWidth)return
  const keys=ports(), shown=keys.length?keys:[1], points={}
  const pitch=Math.min(25,Math.max(7,(dest.offsetWidth-18)/shown.length))
  const holder=q('.inlets')
  for(const el of Array.from(holder.children))if(!shown.includes(+el.dataset.port))el.remove()
  shown.forEach((p,j)=>{
    const el=holder.querySelector('[data-port="'+p+'"]')||document.createElement('i')
    el.className='inlet'+(state.port===p?' current':'')
    el.dataset.port=p
    el.style.left='calc(50% + '+((j-(shown.length-1)*.5)*pitch)+'px)'
    el.style.width=shown.length>1?pitch+'px':''
    el.setAttribute('aria-hidden','true')
    if(!el.parentNode)holder.append(el)
    points[p]=bounds(el)
  })
  svg.replaceChildren()
  const order=keys.filter(p=>p!==state.port)
  if(state.port!==null)order.push(state.port)
  for(const p of order){
    const i=state.slots[p], start=bounds(outlets[i]), target=points[p]
    const d=route(i,start.cx,start.cy,target.cx,target.cy,keys.indexOf(p)-(keys.length-1)*.5)
    shape('path',{class:'hit','data-port':p,d})
    shape('path',{class:'pipe'+(p===state.port?' current':''),'data-port':p,d})
  }
}
function position(){
  items.forEach((el,i)=>{el.style.translate=offsets[i][0]+'px '+offsets[i][1]+'px'})
  wire()
}
// A separator goes in the gap before a term, so a wrapped line starts cleanly.
function showCredits(work){
  const list=q('.credits')
  const rows=[['DISCIPLINE',work.discipline],['SOFTWARE',work.software],
    work.model?['AI MODELS',work.model]:['RENDERER',work.renderer]]
  if(work.etc)rows.push(['ETC',[work.etc]])
  list.classList.toggle('has-award',!!work.etc)
  list.replaceChildren(...rows.map(([label,values])=>{
    const row=document.createElement('div')
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    const terms=document.createElement('span')
    terms.className='terms'
    dt.textContent=label
    if(label==='ETC')row.className='award'
    values.forEach((value,n)=>{
      const term=document.createElement('span')
      if(n){
        const separator=document.createElement('span')
        separator.className='separator'
        separator.textContent=' · '
        term.append(separator)
      }
      term.append(value)
      terms.append(term)
    })
    dd.append(terms)
    row.append(dt,dd)
    return row
  }))
}
function renderSelection(){
  const i=state.sel, work=reels[i]
  items.forEach((el,n)=>{
    const on=selected.includes(n)
    el.setAttribute('aria-pressed',String(on))
    if(n<4)el.parentElement.toggleAttribute('data-selected',on)
  })
  q('.readout').style.visibility=work?'visible':'hidden'
  if(!work)return
  q('.readout header span').textContent='READ '+(i+1)
  const title=q('.title-plate svg')
  if(title.dataset.work===String(i))return
  title.dataset.work=i
  title.setAttribute('aria-label',work.name)
  title.querySelectorAll('text').forEach(el=>el.remove())
  for(const [copy,y,size,width] of work.title){
    const t=document.createElementNS('http://www.w3.org/2000/svg','text')
    for(const [key,value] of Object.entries({x:15.4,y,'font-size':size,textLength:width,lengthAdjust:'spacingAndGlyphs'}))t.setAttribute(key,value)
    t.textContent=copy
    title.append(t)
  }
  q('.readout').dataset.reel=String(i+1)
  showCredits(work)
}
function draw(){
  renderSelection()
  nodes.forEach((el,i)=>{
    const branch=el.parentElement
    branch.toggleAttribute('data-active',state.slots[state.port]===i)
    branch.toggleAttribute('data-connected',ports().some(p=>state.slots[p]===i))
  })
  player.inputs(state.slots,state.port)
  position()
}
function select(ids){
  selected=ids
  state.sel=selected.at(-1)??null
  renderSelection()
}
function pick(i,add){
  select(i===null?[]:!add?[i]:selected.includes(i)?selected.filter(v=>v!==i):[...selected,i])
}
function openReel(i,play){
  if(!nodes[i])return
  select([i])
  assign(1,i)
  if(play)player.start()
}
player.select.addEventListener('change',e=>switchTo(+e.target.value))
function hint(text){
  if(text)tip.textContent=text
  else tip.replaceChildren(...(touch.matches?touchTip:desktopTip).cloneNode(true).childNodes)
}
function hoverWire(port){
  for(const el of all('.pipe'))el.classList.toggle('pointed',+el.dataset.port===port)
  if(!port)hint()
  else if(state.slots[port]===undefined)hint('Read로 드래그해 연결')
  else hint('Read '+(state.slots[port]+1)+' → Viewer '+port+'　/　빈 곳으로 드래그해 연결 해제')
}
graph.onpointerover=e=>{
  if(drag)return
  const handle=e.target.closest('.hit,.inlet,.outlet')
  if(!handle)return
  const i=outlets.indexOf(handle)
  const p=+handle.dataset.port||(state.slots[state.port]===i?state.port:ports().find(k=>state.slots[k]===i))
  if(!p&&i!==-1)hint('Read '+(i+1)+'　/　Viewer 상단으로 드래그해 연결')
  else hoverWire(p)
}
graph.onpointerout=e=>{
  if(!drag&&e.target.closest('.hit,.inlet,.outlet'))hoverWire(null)
}
function transform(next){
  camera=next
  scene.style.transform='translate('+next.x+'px,'+next.y+'px) scale('+next.z+')'
  graph.parentElement.style.setProperty('--pan-x',next.x+'px')
  graph.parentElement.style.setProperty('--pan-y',next.y+'px')
  graph.parentElement.style.setProperty('--zoom',next.z)
}
function zoom(factor,at,from=camera){
  const z=Math.min(3.5,Math.max(.3,from.z*factor))
  transform({x:at.x-(at.x-from.x)*z/from.z,y:at.y-(at.y-from.y)*z/from.z,z})
}
function fit(){
  const w=graph.clientWidth,h=graph.clientHeight
  const boxes=(selected.length?selected.map(i=>items[i]):items).map(bounds)
  const x0=Math.min(...boxes.map(b=>b.x)),x1=Math.max(...boxes.map(b=>b.x+b.w))
  const y0=Math.min(...boxes.map(b=>b.y)),y1=Math.max(...boxes.map(b=>b.y+b.h))
  if(!selected.length&&x0>=0&&x1<=w&&y0>=0&&y1<=h){transform({x:0,y:0,z:1});return}
  const z=Math.min(2,(w-30)/(x1-x0+12),(h-24)/(y1-y0+18))
  transform({x:(w-z*(x0+x1))/2,y:(h-z*(y0+y1))/2,z})
}

function cursor(e){
 const r=graph.getBoundingClientRect()
 return {x:e.clientX-r.left,y:e.clientY-r.top}
}
function local(pt){return {x:(pt.x-camera.x)/camera.z,y:(pt.y-camera.y)/camera.z}}
function targetAt(e){
 const el=document.elementFromPoint(e.clientX,e.clientY)
 if(!el||!graph.contains(el))return {kind:'outside'}
 if(el.closest('.inlet'))return {kind:'pin',el:el.closest('.inlet'),p:+el.closest('.inlet').dataset.port}
 if(el.closest('.destination'))return {kind:'viewer',el:dest}
 const node=el.closest('.read')
 if(node)return {kind:'read',el:node,i:nodes.indexOf(node)}
 return {kind:'empty'}
}
function dropAction(g,to){
 const old=g.port,source=g.source,occupied=state.slots[old]!==undefined
 const p=g.copy?free():old
 if(to.kind==='outside')return null
 if(to.kind==='read'){
  if(g.fromRead&&!occupied)return null
  if(!p||(!g.copy&&occupied&&to.i===source))return null
  return {p,i:to.i}
 }
 if((to.kind==='viewer'||to.kind==='pin')&&source!==undefined){
  const slot=to.kind==='pin'?to.p:g.copy||!occupied?free():old
  if(!slot||slot===old&&occupied)return null
  if(g.copy&&state.slots[slot]!==undefined)return null
  return {p:slot,i:source,move:!!(occupied&&!g.copy)}
 }
 if(to.kind==='empty'&&occupied&&!g.copy)return {remove:true,p:old}
 return null
}
function previewLink(e,g){
 const pt=local(cursor(e)),to=targetAt(e),action=dropAction(g,to)
 const takeTail=to.kind==='viewer'||to.kind==='pin'||g.isPin&&!g.copy&&to.kind!=='read'||g.fromRead&&state.slots[g.port]===undefined
 const origin=takeTail&&outlets[g.source]?outlets[g.source]:q('.inlet[data-port="'+g.port+'"]')||dest
 const start=bounds(origin)
 g.ghost.setAttribute('d','M'+start.cx+' '+start.cy+' L'+pt.x+' '+pt.y)
 g.ghost.setAttribute('class','ghost'+(action?.remove?' cut':action?' accept':''))
 q('.receiving')?.classList.remove('receiving')
 if(action&&to.el)to.el.classList.add('receiving')
 hint(action?.remove?'입력 '+g.port+' 해제':action?'Read'+(action.i+1)+' → 입력 '+action.p:e.pointerType==='touch'?'연결할 노드로 드래그':'Esc  취소')
}
function clearDrag(){
 const g=drag;if(!g)return
 drag=null;g.ghost?.remove()
 graph.classList.remove('dragging')
 q('.receiving')?.classList.remove('receiving')
 for(const el of items)el.classList.remove('moving')
 all('.pipe,.hit').forEach(el=>el.style.opacity='')
 if(graph.hasPointerCapture(g.id))graph.releasePointerCapture(g.id)
 hoverWire(null)
}
function cancel(){
 const g=drag;if(!g)return
 clearDrag()
 if(g.mode==='node'&&g.moved){offsets=g.prev.offsets;position()}
 if(g.mode==='pan'||g.mode==='zoom')transform(g.camera)
}
graph.onpointerdown=e=>{
 if(drag||e.button>1||!e.isPrimary)return
 graph.focus({preventScroll:true})
 const el=e.target,handle=el.closest('.inlet,.outlet,.hit'),node=el.closest('.read,.destination')
 const g={id:e.pointerId,mode:'empty',start:cursor(e),moved:false,shift:e.shiftKey,camera}
 if(e.button===1||e.altKey)g.mode=e.altKey&&e.button===1?'zoom':'pan'
 else if(handle){
  g.mode='link';g.copy=e.shiftKey;g.fromRead=handle.matches('.outlet')
  if(g.fromRead){
   g.source=outlets.indexOf(handle)
   const matches=ports().filter(p=>state.slots[p]===g.source)
   g.port=matches.includes(state.port)?state.port:matches[0]??free()
  }else{
   g.port=+handle.dataset.port;g.source=state.slots[g.port]
  }
  g.isPin=handle.matches('.inlet')
 }else if(node){
  g.mode='node';g.index=items.indexOf(node);g.prev=snapshot()
 }
 if(g.mode!=='empty'){
  e.preventDefault()
  if(node)node.focus({preventScroll:true})
 }
 drag=g;graph.setPointerCapture(e.pointerId)
}
graph.onpointermove=e=>{
 point=cursor(e)
 const g=drag;if(!g||e.pointerId!==g.id)return
 const dx=point.x-g.start.x,dy=point.y-g.start.y
 if(!g.moved){
  if(Math.hypot(dx,dy)<4)return
  g.moved=true;lastTap=null;graph.classList.add('dragging')
  if(g.mode==='link'){
   g.ghost=shape('path',{class:'ghost'})
   if(!g.copy)for(const item of all('.pipe[data-port="'+g.port+'"]'))item.style.opacity=.16
  }
  if(g.mode==='node'){
   if(!selected.includes(g.index))pick(g.index,g.shift)
   for(const i of selected)items[i].classList.add('moving')
  }
 }
 if(g.mode==='link')previewLink(e,g)
 else if(g.mode==='node'){
  for(const i of selected)offsets[i]=[g.prev.offsets[i][0]+dx/camera.z,g.prev.offsets[i][1]+dy/camera.z]
  position()
 }else if(g.mode==='pan')transform({...camera,x:g.camera.x+dx,y:g.camera.y+dy})
 else if(g.mode==='zoom')zoom(Math.exp(dx*.009),g.start,g.camera)
}
graph.onpointerup=e=>{
 const g=drag;if(!g||e.pointerId!==g.id)return
 const to=targetAt(e)
 clearDrag()
 if(!g.moved){
  if(g.mode==='node'){
   const rapid=lastTap && lastTap.index===g.index && performance.now()-lastTap.time<370
   if(!g.shift&&g.index<4&&e.pointerType==='touch')openReel(g.index,!!rapid)
   else if(!g.shift&&rapid&&g.index<4)openReel(g.index,true)
   else pick(g.index,g.shift)
   lastTap=rapid?null:{index:g.index,time:performance.now()}
  }else lastTap=null
  if(g.mode==='empty')pick(null)
  if(g.mode==='pan'&&e.button===1)fit()
  if(g.mode==='link'&&!g.fromRead){
   if(g.source!==undefined)switchTo(g.port)
   else if(nodes[state.sel])assign(g.port,state.sel)
  }
  return
 }
 if(g.mode==='node')remember(g.prev)
 if(g.mode!=='link')return
 const action=dropAction(g,to)
 if(!action)return
 if(action.remove){unplug(action.p);return}
 const slots={...state.slots}
 if(action.move)delete slots[g.port]
 slots[action.p]=action.i
 select([action.i])
 edit(slots,action.p)
}
graph.onlostpointercapture=e=>{if(e.pointerId===drag?.id)cancel()}
graph.onpointercancel=cancel
window.addEventListener('blur',()=>{cancel();lastTap=null})
graph.addEventListener('click',e=>{
 if(e.detail!==0)return
 const node=e.target.closest('.read,.destination'),btn=e.target.closest('.inlet')
 if(node)pick(items.indexOf(node),e.shiftKey)
 if(btn){
  const p=+btn.dataset.port
  if(state.slots[p]===undefined)assign(p,state.sel)
  else switchTo(p)
 }
})
graph.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||drag||document.documentElement.scrollHeight>innerHeight+2&&!e.altKey)return
 e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*.14),cursor(e))
},{passive:false})


q('.graph-content header').addEventListener('click',()=>pick(null))
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing)return
  if(e.key==='Escape'&&drag){
    e.preventDefault()
    cancel()
    return
  }
  if(drag||e.repeat||e.altKey)return
  const dag=!player.inViewer()&&(graph.matches(':hover')||graph.contains(document.activeElement))
  const ctrl=e.ctrlKey||e.metaKey
  if(!dag&&!player.inViewer())return
  if(ctrl){
    if(!dag)return
    if(e.code==='KeyZ'||e.code==='KeyY'){e.preventDefault();undo(e.shiftKey||e.code==='KeyY')}
    if(e.code==='KeyA'){e.preventDefault();select([0,1,2,3,4])}
    if(e.code==='KeyD'||e.code==='KeyX'&&e.shiftKey){e.preventDefault();disconnectSelected()}
    return
  }
  if(dag){
    if(e.key==='Escape'){pick(null);return}
    if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();disconnectSelected();return}
    if(e.code==='KeyF'){e.preventDefault();fit();return}
    if(['+','=','-'].includes(e.key)){
      e.preventDefault()
      zoom(e.key==='-'?.8:1.25,point||{x:graph.clientWidth/2,y:graph.clientHeight/2})
      return
    }
    if(e.code==='KeyY'&&selected.length>=2){
      const order=e.shiftKey?[...selected].reverse():selected
      if(order[0]===4){
        e.preventDefault()
        const slots={...state.slots}
        order.slice(1).forEach((v,i)=>slots[i+1]=v)
        edit(slots,1)
      }
      return
    }
    if(e.key==='Enter'||e.code==='Space'){
      const i=items.indexOf(e.target)
      if(i===-1)return
      e.preventDefault()
      if(e.key==='Enter'&&i<4)openReel(i,true)
      else if(e.key==='Enter'&&i===4)player.toggle()
      else pick(i,e.shiftKey)
      return
    }
  }
  if(e.shiftKey)return
  if(/^[0-9]$/.test(e.key)){
    e.preventDefault()
    const p=+e.key||10
    if(dag&&nodes[state.sel])assign(p,state.sel)
    else switchTo(p)
  }
  if(!dag&&['ArrowUp','ArrowDown'].includes(e.key)&&!e.target.matches('input,select')){
    const a=ports()
    if(a.length){e.preventDefault();switchTo(a[(a.indexOf(state.port)+a.length+(e.key==='ArrowUp'?1:-1))%a.length])}
  }
})
function disconnectSelected(){
  const slots=selected.includes(4)?{}:{...state.slots}
  for(const p of ports())if(selected.includes(slots[p]))delete slots[p]
  edit(slots,state.port)
}
let width=graph.clientWidth,height=graph.clientHeight
new ResizeObserver(()=>{
  if(!graph.clientWidth)return
  if(width!==graph.clientWidth||height!==graph.clientHeight){
    cancel()
    width=graph.clientWidth
    height=graph.clientHeight
    transform({x:0,y:0,z:1})
    position()
    if(offsets.some(pos=>pos.some(Boolean))){
      const prev=selected
      selected=[]
      fit()
      selected=prev
    }
  }else if(!drag)wire()
}).observe(graph)
document.fonts.ready.then(()=>requestAnimationFrame(()=>{
  if(!drag){wire();pulse()}
}))
draw()
})()
