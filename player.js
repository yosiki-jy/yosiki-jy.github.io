/* The media element is the single clock, including audio, seeking and looping. */
const player = (() => {
  'use strict'
  const viewer = document.querySelector('.viewer')
  const find = selector => viewer.querySelector(selector)
  const video = find('video')
  const select = find('select')
  const play = find('.play')
  const picture = find('.picture-action')
  const seek = find('.ruler input')
  const track = find('.ruler')
  const volume = find('.volume')
  const mixer = find('.mixer')
  const speaker = find('.speaker')
  const mute = find('.mute')
  const level = find('#loudness')
  const full = find('.full')
  const loop = find('.loop')
  const empty = find('.empty-state')
  const clock = find('.clock')
  const frameRate = find('.fps')
  const clamp = (x,lo,hi) => Math.min(Math.max(x,lo),hi)
  const pad = n => String(n).padStart(2, '0')
  const stamp = s => pad(Math.floor(s/60))+':'+pad(Math.floor(s%60))
  const length = () => Number.isFinite(video.duration) && video.duration>0 ? video.duration : reels[current]?.duration || 1
  let current = null, animation = 0, savedVolume = .75, previous = '', pendingSeek = null
  let captured = false, focused = false

  // The six digits use the original seven-segment lettering (minutes, seconds, frames).
  const segments = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
  const strokes = ['M3 1H26L22 5H7Z','M27 2V24L25 26L23 24V6Z','M27 30V52L23 48V30L25 28Z','M3 53L7 49H22L26 53Z','M2 30L4 28L6 30V48L2 52Z','M2 2L6 6V24L4 26L2 24Z','M4 27L7 25H22L25 27L22 29H7Z']
  clock.querySelectorAll('defs,use').forEach(el=>el.remove())
  const digits = [3,36,81,114,159,192].map(x=>strokes.map(d=>{
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    path.setAttribute('d',d)
    path.setAttribute('transform','translate('+x+' 0)')
    clock.append(path)
    return path
  }))
  function tick(){
    const t = current == null ? 0 : clamp(pendingSeek ?? video.currentTime, 0, length())
    const fps = reels[current]?.fps || 24
    const frame = Math.min(Math.ceil(fps)-1, Math.floor((t%1)*fps+.00001))
    const tc = current == null ? '--:--:--' : stamp(t)+':'+pad(frame)
    track.style.setProperty('--progress',(t/length()*100)+'%')
    if(!captured)seek.value = t
    const str = tc.replaceAll(':','')
    if(str===previous)return
    find('.elapsed').textContent = tc.slice(0,5)
    clock.setAttribute('aria-label',tc)
    seek.setAttribute('aria-valuetext',tc.slice(0,5)+' / '+stamp(length()))
    digits.forEach((digit,k)=>{
      if(str[k]!==previous[k])digit.forEach((bar,j)=>{
        const on=(segments[str[k]]||'g').includes('abcdefg'[j])
        bar.setAttribute('opacity',on?'1':'.19')
      })
    })
    previous=str
  }
  function state(){
    const running=!video.paused && !video.ended && current!=null
    const label=running?'Pause':'Play'
    play.setAttribute('aria-label',label)
    picture.setAttribute('aria-label',label+' video')
    play.querySelector('path').setAttribute('d',running?'M5 4H10V20H5Z M14 4H19V20H14Z':'M5.5 3L21 12L5.5 21Z')
    find('.standby').textContent=current==null?'NO INPUT':viewer.hasAttribute('data-error')?'OFFLINE':running?'PLAY':video.ended?'END':video.currentTime>.001?'PAUSE':'STANDBY'
    cancelAnimationFrame(animation)
    tick()
    if(running)animation=requestAnimationFrame(function paint(){
      tick()
      if(!video.paused&&!video.ended)animation=requestAnimationFrame(paint)
    })
  }
  function measure(){
    if(current==null)return
    const duration=length()
    seek.max=duration
    find('.length').textContent=stamp(duration)
    const marks=find('.intervals').children
    track.toggleAttribute('data-wide-labels',duration>=60||duration<8)
    for(let n=0;n<marks.length;n++){
      const s=duration*n/(marks.length-1)
      marks[n].textContent=duration<8 ? s.toFixed(duration<.8 ? 2 : 1) :
        duration<60 ? pad(Math.floor(s)) : stamp(s)
    }
    if(pendingSeek!=null && video.readyState>0){
      video.currentTime=clamp(pendingSeek,0,duration)
      pendingSeek=null
    }
    tick()
  }
  function jump(seconds){
    if(current==null)return
    const target=clamp(seconds,0,length())
    if(!video.readyState)pendingSeek=target
    else video.currentTime=target
    tick()
  }
  function showError(){
    if(current==null||!video.error)return
    viewer.toggleAttribute('data-error',true)
    empty.hidden=false
    empty.querySelector('strong').textContent='MEDIA OFFLINE'
    state()
  }
  function start(){
    if(current==null)return
    if(video.ended||video.currentTime>=length())jump(0)
    const requested=current
    video.play().catch(error=>{
      if(requested!==current||error.name==='AbortError')return
      if(video.error)showError()
      else state()
    })
  }
  function toggle(){
    if(current==null)return
    if(video.paused||video.ended)start()
    else video.pause()
  }
  function load(next){
    if(current===next)return
    const keepPlaying=!video.paused
    video.pause()
    current=next
    pendingSeek=null
    captured=false
    const disconnected=next==null
    viewer.toggleAttribute('data-empty',disconnected)
    viewer.removeAttribute('data-error')
    video.hidden=disconnected
    empty.hidden=!disconnected
    empty.querySelector('strong').textContent='NO INPUT'
    for(const el of [play,seek,picture])el.disabled=disconnected
    if(disconnected){
      video.removeAttribute('src')
      video.removeAttribute('poster')
      video.load()
      find('.length').textContent='--:--'
    }else{
      video.setAttribute('aria-label',reels[next].name)
      video.poster=reels[next].poster
      video.src=reels[next].file
      video.load()
      measure()
      if(keepPlaying)start()
    }
    state()
  }
  function inputs(slots,active){
    const entries=Object.entries(slots)
    const fps=reels[slots[active]]?.fps
    frameRate.textContent=fps ? fps.toFixed(2)+' FPS' : ''
    select.replaceChildren()
    for(const [port,index] of entries){
      select.add(new Option(port+' / READ '+(index+1),port))
    }
    if(!entries.length)select.add(new Option('—',''))
    select.value=active??''
    select.disabled=active==null
    select.title=entries.map(([p,i])=>p+' / '+reels[i].name).join('\n')
    load(slots[active]??null)
  }
  for(const name of ['play','playing','pause','ended','seeked','emptied'])video.addEventListener(name,state)
  for(const name of ['loadedmetadata','durationchange'])video.addEventListener(name,measure)
  video.addEventListener('timeupdate',tick)
  video.addEventListener('error',showError)
  play.addEventListener('click',toggle)
  picture.addEventListener('click',toggle)
  picture.addEventListener('dblclick',()=>full.click())
  seek.addEventListener('pointerdown',()=>captured=true)
  seek.addEventListener('input',()=>jump(+seek.value))
  for(const name of ['pointerup','pointercancel','blur','change'])seek.addEventListener(name,()=>{captured=false;tick()})
  loop.addEventListener('click',()=>{
    video.loop=!video.loop
    loop.setAttribute('aria-pressed',String(video.loop))
  })

  function popup(visible){
    mixer.hidden=!visible
    speaker.setAttribute('aria-expanded',String(visible))
  }
  function syncVolume(){
    const off=video.muted||video.volume===0
    const percent=Math.round(video.volume*100)
    if(percent>0)savedVolume=video.volume
    level.value=percent
    volume.classList.toggle('muted',off)
    volume.style.setProperty('--vol',percent+'%')
    volume.querySelector('output').value=off?'OFF':percent+'%'
    mute.setAttribute('aria-pressed',String(off))
    mute.textContent=off?'UNMUTE':'MUTE'
    speaker.title=(off?'Muted':percent+'%')+' · M'
  }
  function changeMute(){
    if(video.muted||video.volume===0){
      if(video.volume===0)video.volume=savedVolume
      video.muted=false
    }else video.muted=true
    syncVolume()
  }
  video.volume=.75
  video.addEventListener('volumechange',syncVolume)
  speaker.addEventListener('click',()=>popup(mixer.hidden))
  mute.addEventListener('click',changeMute)
  level.addEventListener('input',()=>{
    video.volume=+level.value/100
    video.muted=video.volume===0
    syncVolume()
  })
  for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
    focused=viewer.contains(e.target)
    if(!volume.contains(e.target))popup(false)
  },true)
  function fullscreenLabel(){
    const solo=document.fullscreenElement||viewer.classList.contains('solo')
    full.setAttribute('aria-label',solo?'Exit fullscreen':'Fullscreen')
    full.querySelector('path').setAttribute('d',solo?'M9 3V9H3M15 3V9H21M3 15H9V21M21 15H15V21':'M3 9V4H9M15 4H21V9M21 15V20H15M9 20H3V15')
    popup(false)
  }
  full.addEventListener('click',async()=>{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(viewer.classList.contains('solo'))viewer.classList.remove('solo')
    else{
      try{await viewer.requestFullscreen()}
      catch{viewer.classList.add('solo')}
    }
    fullscreenLabel()
  })
  document.addEventListener('fullscreenchange',fullscreenLabel)
  // Pointer over the picture takes priority after a user clicks the transport.
  function inViewer(){
    return !!document.fullscreenElement||viewer.classList.contains('solo')||viewer.matches(':hover')||
      (focused&&!document.querySelector('.graph').matches(':hover'))
  }
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return
    if(e.key==='Escape'){
      if(!mixer.hidden){popup(false);speaker.focus({preventScroll:true});e.preventDefault()}
      else if(viewer.classList.contains('solo')){viewer.classList.remove('solo');fullscreenLabel();e.preventDefault()}
      return
    }
    if(!inViewer())return
    const hoverPicture=picture.matches(':hover')
    if(e.target===select&&!hoverPicture)return
    if(e.code==='KeyM'){
      e.preventDefault()
      if(!e.repeat)changeMute()
      return
    }
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      if(e.target===level&&!hoverPicture)return
      e.preventDefault()
      if(!e.repeat)jump((pendingSeek??video.currentTime)+(e.key==='ArrowRight'?1:-1))
    }
    if(e.code==='Space'||e.key===' '){
      if(!hoverPicture && e.target.matches('button:not(.play,.picture-action):focus-visible'))return
      e.preventDefault()
      if(!e.repeat)toggle()
    }
  })
  measure()
  syncVolume()
  state()
  if(video.error)showError()
  return {inputs,select,inViewer,start,toggle}
})()
