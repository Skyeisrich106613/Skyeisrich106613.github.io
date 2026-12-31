const count=LEVELS.length
function maxDone(p){let i=0;while(i<count&&p['l'+(i+1)]!=null)i++;return i}
function totalPoints(p){let n=0;for(let i=1;i<=count;i++)n+=p['l'+i]||0;return n}
function dataError(){throw Object.assign(new Error('invalid save'),{type:'bad_data'})}
function integer(x,min,max){return Number.isSafeInteger(x)&&x>=min&&x<=max}
function packRound(state,time){
 if(!state)return {t:time}
 const piece=p=>p?(((p.s*6+p.color-1)*101+(p.a??-1)+1)*100+(p.order??-1)+1).toString(36).padStart(5,'0'):'-----'
 return {t:time,l:state.lv,g:state.grid.join(''),s:state.score,n:state.moves,c:state.combo,h:state.guide?1:0,
   q:[...state.slots,...state.bag].map(piece).join('')}
}
function unpackRound(r,mode){
 if(!r||!integer(r.t,1,9000000000000))dataError()
 if(r.l==null){if(Object.keys(r).length!==1)dataError();return null}
 if(!integer(r.l,0,count)||!!r.l!==(mode==='stage')||typeof r.g!=='string'||!/^[0-6]{100}$/.test(r.g)||
   !integer(r.n,0,r.l?LEVELS[r.l-1].moves-1:10000000)||!integer(r.c,0,r.n)||!integer(r.s,0,16777215)||
   !integer(r.h,0,1)||typeof r.q!=='string'||r.q.length%15||r.q.length<15||r.q.length>375||(!r.l&&r.q.length!==15))dataError()
 const pieces=[]
 for(let i=0;i<r.q.length;i+=5){
   const chunk=r.q.slice(i,i+5)
   if(chunk==='-----'&&i<15){pieces.push(null);continue}
   if(!/^[0-9a-z]{5}$/.test(chunk))dataError()
   const key=parseInt(chunk,36),order=key%100-1,mid=Math.floor(key/100),a=mid%101-1,z=Math.floor(mid/101)
   const s=Math.floor(z/6),color=z%6+1
   if(s>=SHAPES.length||((order<0)!==(a<0))||order>=90||(a>=0&&!fits(Array(100).fill(0),s,a)))dataError()
   pieces.push(a<0?{s,color}:{s,color,order,a})
 }
 const state={lv:r.l,grid:r.g.split('').map(Number),score:r.s,moves:r.n,combo:r.c,guide:!!r.h,slots:pieces.slice(0,3),bag:pieces.slice(3)}
 if(lines.some(line=>line.every(k=>state.grid[k]))||status(state)!=='playing')dataError()
 return state
}
const fields=['peak','end','stage','free',...LEVELS.map((_,i)=>'l'+(i+1))]
function parseSave(raw){
 const out={}
 for(const k of fields){
   if(!Object.hasOwnProperty.call(raw,k))continue
   const value=raw[k]
   if(k==='stage'||k==='free')unpackRound(value,k)
   else if(!integer(value,0,k[0]==='l'?100000:16777215))dataError()
   out[k]=value
 }
 return out
}

function browserSave(){
 const key='chocoMelt.web.v2'
 let progress={},saved=true
 try{progress=parseSave(JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
 // Import valid completion flags and personal best from the original five-stage site.
 const old=byKey('Completed'),oldNext=Math.min(5,byKey('Unlocked',1))
 for(let i=1;i<=5;i++)if((old&(1<<(i-1)))||oldNext>i)progress['l'+i]??=0
 progress.peak=Math.max(progress.peak||0, Math.min(16777215, byKey('Best')))
 function flush(){
   try{localStorage.setItem(key,JSON.stringify(progress));saved=true}catch{saved=false}
 }
 function record(state,end=false){
   const k=state.lv?'stage':'free'
   progress[k]=packRound(end?null:state,Date.now())
   progress.peak=Math.max(progress.peak||0,state.score)
   if(!state.lv)progress.end=Math.max(progress.end||0,state.score)
   if(end&&state.lv&&status(state)==='won')progress['l'+state.lv]=Math.max(progress['l'+state.lv]||0,state.score)
   flush()
   if(end)updateTitle()
 }
 function restore(k){
   const slot=progress[k]
   if(!slot?.l&&slot?.l!==0)return null
   if(slot.l>Math.min(count,maxDone(progress)+1))return null
   return unpackRound(slot,k)
 }

 flush()
 return {record,restore,flush,get data(){return progress},get saved(){return saved}}
}

;
// Each four-second section contains a three-second fracture/sweep and a
// one-second independent score chime. Schedule both on the Web Audio clock.
const chocolateSound=(()=>{
 const url='./fx/cascade-66ac0bc31f.mp3'
 let data=null,loading=null,voice=null,queued=null
 const bytes=fetch(url).then(res=>res.ok?res.arrayBuffer():null).catch(()=>null)
 function stop(){
   queued=null
   if(!voice)return
   const {sources,volume}=voice
   voice=null
   const now=volume.context.currentTime
   volume.gain.cancelScheduledValues(now)
   volume.gain.setTargetAtTime(0,now,.006)
   for(const src of sources)try{src.stop(now+.026)}catch{}
 }
 function prepare(ctx){
   if(loading)return
   loading=bytes.then(buf=>buf&&new Promise(resolve=>ctx.decodeAudioData(buf.slice(0),resolve,()=>resolve(null))))
   .then(buffer=>{
     if(!buffer||buffer.duration<27.95)throw Error('short audio')
     data=buffer
     if(queued&&soundOn)play(queued.plan,queued.stamp)
   }).catch(()=>{
     if(ctx===audioCtx)console.warn('巧克力音效载入未完成')
     else {loading=null;if(typeof audioCtx!=='undefined'&&audioCtx)prepare(audioCtx)}
   })
 }
 function play(plan,stamp){
   stop()
   if(!soundOn)return
   if(!data){queued={plan,stamp};return}
   const age=Math.max(0,(performance.now()-stamp)/1000)
   if(age>plan.total/1000)return
   const ctx=audioCtx,volume=ctx.createGain()
   volume.gain.value=.89
   volume.connect(ctx.destination)
   const sources=new Set(),base=ctx.currentTime+.003
   voice={sources,volume}
   function schedule(offset,delay,duration){
     const skip=Math.max(0,age-delay)
     if(skip>=duration)return
     const src=ctx.createBufferSource()
     src.buffer=data
     src.connect(volume);sources.add(src)
     src.onended=()=>{
       src.disconnect()
       sources.delete(src)
       if(!sources.size){
         volume.disconnect()
         if(voice?.sources===sources)voice=null
       }
     }
     src.start(base+Math.max(0,delay-age),offset+skip,duration-skip)
   }
   const offset=(plan.n-1)*4
   schedule(offset,0,Math.min(plan.total/1000,2.993))
   schedule(offset+3,plan.rewardAt/1000,.993)
 }
 try{
   const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext
   if(Offline)prepare(new Offline(1,1,32000))
 }catch{}
 return {prepare,play,stop}
})()
function audio(type='place',plan=null,stamp=null){
  if(!soundOn||document.hidden){chocolateSound.stop();return}
  try{
    audioCtx = audioCtx || new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended'||audioCtx.state==='interrupted') audioCtx.resume().catch(()=>{});
    chocolateSound.prepare(audioCtx)
    if(type==='clear'){
      chocolateSound.play(plan,stamp)
      return
    }
    const now=audioCtx.currentTime;
    const soundMap={
      click:[660], place:[330,415], bad:[180,130], win:[523,659,784,1047], undo:[392,330], hint:[740,880]
    };
    (soundMap[type]||soundMap.place).forEach((freq, i)=>{
      const osc=audioCtx.createOscillator();
      const gain=audioCtx.createGain();
      osc.type = type==='win' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now+i*0.05);
      gain.gain.setValueAtTime(0.0001, now+i*0.05);
      gain.gain.exponentialRampToValueAtTime(0.08, now+i*0.05+0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now+i*0.05+0.16);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(now+i*0.05); osc.stop(now+i*0.05+0.18);
    });
  }catch(e){}
}

;
'use strict'
const board=$('board'),tray=$('tray'),pop=$('pop'),fx=$('fx')
let st=null,selected=-1,undoList=[],drag=null,held=null,audioCtx=null,toastID,previewID,resultID,modalCancel=null,guidePending=null
const byKey=(name,alt=0)=>{try{return Math.max(0,parseInt(localStorage.getItem('choco'+name),10)||alt)}catch{return alt}}
function persist(name,v){try{localStorage.setItem('choco'+name,v)}catch{}}
let best=0,unlocked=1,soundOn=!byKey('Mute')
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
let motionPref=byKey('FractureMotion')
function shortThrow(){return motionPref===1||(!motionPref&&reduced.matches)}
function icon(id){return '<svg aria-hidden="true"><use href="#'+id+'"/></svg>'}
function notify(t){
  clearTimeout(toastID)
  $('toast').textContent=t
  $('toast').classList.add('visible')
  toastID=setTimeout(()=>$('toast').classList.remove('visible'),1400)
}
function showAudio() {
  $('soundBtn').innerHTML=icon(soundOn?'speaker':'silent')
  $('soundBtn').setAttribute('aria-label',soundOn?'关闭音效':'开启音效')
}
function piece(p){
  let w=Math.max(...SHAPES[p.s].map(z=>z[1]))+1,h=Math.max(...SHAPES[p.s].map(z=>z[0]))+1
  return '<div class="piece '+(h===4?'tall':'')+'" style="--w:'+w+';--r:'+h+'">'+SHAPES[p.s].map(([r,c])=>'<i class="tile c'+p.color+'" style="grid-area:'+(r+1)+'/'+(c+1)+'"></i>').join('')+'</div>'
}
function chocolate(c,d=0){return '<i class="tile c'+c+'" style="--delay:'+d+'ms"></i>'}
const squares=Array.from({length:100},(_,i)=>{
  let a=document.createElement('div')
  a.className='square';a.dataset.cell=i;board.appendChild(a)
  return a
})
function paintGrid(grid,home=false){
  squares.forEach((cell,i)=>{
    if(cell.dataset.color!==String(grid[i])||home){
      cell.innerHTML=grid[i]?chocolate(grid[i],home?10*(i%10)+Math.floor(i/10)*32:0):''
      cell.dataset.color=grid[i]
    }
    cell.className='square'
  })
}
function openHome(){
  cancelDrag();clearPreview();cleanEffects();closePop()
  st=null;selected=-1;undoList=[]
  document.body.className='welcome'
  updateTitle()
  // The display grid is decorative. It is never used to calculate game scores.
  const display=['0000000000','0011001100','0111111110','1222222221','2222222222','0333333330','0066666600','0004444000','0000440000','0000000000']
  paintGrid(display.join('').split('').map(Number),true)
  board.setAttribute('aria-hidden','true')
}
function newRound(lv) {
  cancelDrag();clearPreview();cleanEffects();closePop()
  selected=-1;undoList=[];st=game(lv)
  document.body.className=lv?'level':'classic'
  board.removeAttribute('aria-hidden')
  draw()
}
function draw(){
  paintGrid(st.grid)
  $('score').textContent=st.score
  $('undoBtn').disabled=undoList.length===0
  if(st.lv){
    const cfg=LEVELS[st.lv-1]
    $('modeName').textContent='第 '+st.lv+' 关 · '+cfg.name
    $('subLabel').textContent='目标分数';$('lastLabel').textContent='剩余步数'
    $('goal').textContent=cfg.goal;$('moves').textContent=cfg.moves-st.moves
    $('progress').firstElementChild.style.width=Math.min(100,st.score/cfg.goal*100)+'%'
  }else{
    $('modeName').textContent='无尽挑战'
    $('subLabel').textContent='最高分';$('lastLabel').textContent='连击'
    $('goal').textContent=Math.max(storage.data.end||0,st.score);$('moves').textContent='×'+st.combo
  }
  tray.innerHTML=st.slots.map((p,i)=>'<button data-slot="'+i+'" aria-label="'+(p?'选择第'+(i+1)+'块巧克力，共'+SHAPES[p.s].length+'格':'已放置')+'" '+(!p?'disabled':'')+'>'+(p?piece(p):icon('star'))+'</button>').join('')
  mark()
}
function mark(){
  Array.from(tray.children).forEach((b,i)=>{
    b.classList.toggle('on',i===selected)
    b.setAttribute('aria-pressed',String(i===selected))
  })
  board.style.cursor=selected<0?'':'pointer'
}
function clearPreview(){
  clearTimeout(previewID)
  guidePending=null
  board.querySelectorAll('.aim,.clash,.line').forEach(q=>{
    if(q.dataset.color==='0')q.replaceChildren()
    q.classList.remove('aim','clash','line')
  })
}
function preview(i,a){
  clearPreview()
  const p=st?.slots[i]
  if(!p||a<0||a>=100) return
  if(!fits(st.grid,p.s,a)){
    if(drag){
      for(const k of tiles(p.s,a)){
        const cell=squares[k]
        cell.classList.add('clash')
        if(!st.grid[k])cell.innerHTML=chocolate(p.color)
      }
    }else squares[a].classList.add('clash')
    return
  }
  let {fresh,full}=potential(st.grid,p,a)
  fresh.forEach(k=>{squares[k].innerHTML=chocolate(p.color);squares[k].classList.add('aim')})
  full.flat().forEach(k=>squares[k].classList.add('line'))
}
// Original chocolate effects. Geometry uses a 44-unit square pitch in board space.
const tileShatter=(()=>{
const W=512,H=630, step=44,mid=348,ox=W/2-4.5*step,oy=mid-4.5*step
const X=k=>ox+(k%10)*step,Y=k=>oy+Math.floor(k/10)*step
const sat=t=>Math.max(0,Math.min(t,1)), smooth=t=>sat(t)**2*(3-2*sat(t)),ease=t=>1-(1-sat(t))**3
const wave=t=>Math.sin(sat(t)*Math.PI)
const fade=(t,start,stop)=>1-smooth((t-start)/(stop-start))
const tau=2*Math.PI
const tint=['#ff285d','#ff9b00','#00e499','#b75dff','#d07b51','#28bbff']
const sugar=['#ffc6d0','#fff29a','#c0ffdf','#ffd8ff','#ffdbb6','#b5ffff']
const cuts=[[[574,849,82,82,-41,-41],[660,849,82,82,-41,-41],[746,849,82,82,-41,-41],[832,849,82,82,-41,-41],[486,849,84,83,-42,-41],[395,849,87,86,-44,-42],[211,849,88,87,-44,-43],[303,849,88,87,-44,-43],[114,849,93,97,-44,-51],[2,849,108,111,-53,-61],[818,674,123,123,-61,-70],[678,674,136,135,-69,-78],[525,674,149,145,-76,-85],[360,674,161,155,-83,-92],[185,674,171,164,-89,-98],[2,674,179,171,-93,-103],[786,472,186,178,-97,-107],[592,472,190,183,-99,-110],[396,472,192,188,-100,-113],[199,472,193,193,-101,-115],[2,472,193,198,-101,-117],[748,252,192,201,-101,-118],[555,252,189,205,-99,-119],[366,252,185,209,-97,-120],[182,252,180,213,-95,-120],[2,252,176,216,-93,-120],[815,2,171,220,-90,-120],[645,2,166,225,-88,-120],[480,2,161,229,-85,-120],[318,2,158,235,-83,-120],[159,2,155,240,-82,-120],[2,2,153,246,-80,-119],[2,964,152,32,-80,-117],[158,964,10,15,-79,-100]],[[365,829,82,82,-41,-41],[451,829,82,82,-41,-41],[537,829,82,82,-41,-41],[623,829,82,82,-41,-41],[277,829,84,84,-42,-42],[186,829,87,87,-43,-43],[2,829,88,88,-44,-43],[94,829,88,88,-44,-43],[845,656,96,96,-47,-50],[731,656,110,111,-52,-60],[604,656,123,125,-57,-69],[467,656,133,137,-60,-77],[320,656,143,148,-63,-84],[164,656,152,159,-66,-91],[2,656,158,169,-67,-97],[698,451,164,177,-69,-102],[526,451,168,184,-70,-106],[352,451,170,191,-70,-110],[177,451,171,196,-71,-112],[2,451,171,201,-71,-114],[686,233,170,204,-71,-115],[513,233,169,208,-71,-116],[341,233,168,210,-71,-116],[170,233,167,212,-72,-115],[2,233,164,214,-72,-115],[807,2,163,215,-73,-113],[643,2,160,217,-73,-111],[480,2,159,219,-74,-109],[319,2,157,222,-74,-107],[160,2,155,224,-74,-104],[2,2,154,227,-74,-102],[709,829,153,36,-75,-99],[866,829,153,34,-75,-96],[2,921,153,33,-76,-93],[159,921,7,13,-76,-89]],[[799,691,82,82,-41,-41],[885,691,82,82,-41,-41],[2,838,82,82,-41,-41],[88,838,82,82,-41,-41],[711,691,84,84,-42,-42],[621,691,86,86,-43,-43],[439,691,87,88,-43,-44],[530,691,87,88,-43,-44],[343,691,92,100,-47,-54],[237,691,102,116,-51,-66],[123,691,110,130,-54,-77],[2,691,117,143,-57,-87],[831,486,124,155,-60,-96],[699,486,128,164,-61,-103],[563,486,132,174,-62,-110],[424,486,135,182,-63,-116],[284,486,136,189,-63,-121],[143,486,137,196,-63,-125],[2,486,137,201,-63,-128],[843,257,138,205,-63,-130],[702,257,137,210,-62,-132],[561,257,137,213,-62,-132],[421,257,136,217,-61,-133],[281,257,136,219,-61,-132],[142,257,135,222,-60,-132],[2,257,136,225,-60,-131],[769,2,136,229,-60,-130],[629,2,136,231,-60,-128],[488,2,137,235,-60,-127],[347,2,137,238,-60,-125],[205,2,138,242,-60,-123],[61,2,140,246,-61,-121],[2,2,55,251,-61,-119]],[[2,783,82,82,-41,-41],[88,783,82,82,-41,-41],[174,783,82,82,-41,-41],[260,783,82,82,-41,-41],[861,629,84,84,-42,-42],[771,629,86,87,-43,-43],[589,629,87,88,-44,-43],[680,629,87,88,-44,-43],[491,629,94,100,-47,-52],[383,629,104,114,-53,-62],[265,629,114,127,-60,-71],[138,629,123,139,-66,-79],[2,629,132,150,-72,-87],[821,432,141,160,-77,-93],[668,432,149,169,-82,-99],[508,432,156,176,-86,-104],[343,432,161,183,-89,-108],[174,432,165,187,-91,-110],[2,432,168,193,-92,-113],[682,223,169,196,-93,-114],[509,223,169,199,-93,-115],[337,223,168,201,-92,-115],[168,223,165,204,-90,-116],[2,223,162,205,-88,-115],[852,2,159,207,-86,-115],[693,2,155,208,-84,-114],[538,2,151,210,-81,-113],[386,2,148,212,-79,-112],[237,2,145,215,-77,-111],[2,2,143,217,-76,-109],[149,2,84,217,-75,-104],[346,783,10,16,-2,102]],[[2,820,82,82,-41,-41],[88,820,82,82,-41,-41],[174,820,82,82,-41,-41],[260,820,82,82,-41,-41],[866,661,84,84,-42,-42],[776,661,86,86,-43,-43],[594,661,87,88,-43,-44],[685,661,87,88,-43,-44],[494,661,96,104,-48,-57],[384,661,106,117,-52,-68],[265,661,115,131,-55,-79],[137,661,124,144,-58,-89],[2,661,131,155,-61,-98],[755,459,137,165,-63,-106],[609,459,142,174,-64,-113],[460,459,145,182,-65,-119],[309,459,147,188,-65,-124],[156,459,149,194,-65,-128],[2,459,150,198,-65,-131],[766,239,150,202,-65,-133],[612,239,150,206,-64,-135],[459,239,149,209,-63,-136],[306,239,149,211,-63,-136],[154,239,148,213,-62,-136],[2,239,148,216,-62,-135],[762,2,148,218,-62,-134],[611,2,147,221,-62,-133],[459,2,148,224,-63,-132],[307,2,148,226,-63,-130],[155,2,148,230,-63,-129],[2,2,149,233,-63,-127],[346,820,11,13,74,-50]],[[814,665,82,82,-41,-41],[900,665,82,82,-41,-41],[2,810,82,82,-41,-41],[88,810,82,82,-41,-41],[726,665,84,84,-42,-42],[545,665,86,87,-43,-43],[635,665,87,87,-43,-43],[454,665,87,88,-43,-44],[354,665,96,99,-48,-54],[245,665,105,115,-52,-65],[127,665,114,128,-56,-74],[2,665,121,141,-59,-83],[846,462,127,153,-61,-91],[711,462,131,163,-63,-98],[573,462,134,172,-64,-104],[432,462,137,180,-65,-108],[289,462,139,187,-66,-112],[145,462,140,193,-66,-115],[2,462,139,199,-65,-118],[853,240,140,203,-65,-119],[615,240,140,207,-65,-120],[287,240,139,211,-64,-120],[144,240,139,214,-64,-120],[2,240,138,218,-63,-120],[845,2,137,220,-63,-119],[705,2,136,222,-62,-118],[565,2,136,223,-62,-116],[425,2,136,226,-62,-115],[284,2,137,228,-63,-113],[143,2,137,231,-63,-112],[2,2,137,234,-63,-110],[759,240,90,206,-16,-76],[522,240,89,208,-15,-72],[430,240,88,211,-14,-68]],[[271,457,82,82,-41,-41],[357,457,82,82,-41,-41],[443,457,82,82,-41,-41],[529,457,82,82,-41,-41],[183,457,84,83,-42,-41],[93,457,86,86,-43,-43],[917,315,87,87,-44,-43],[2,457,87,87,-44,-43],[822,315,91,94,-46,-48],[720,315,98,102,-50,-53],[612,315,104,110,-54,-59],[499,315,109,116,-57,-63],[381,315,114,123,-61,-68],[258,315,119,129,-64,-72],[131,315,123,134,-67,-75],[2,315,125,138,-69,-78],[800,161,127,142,-71,-80],[667,161,129,145,-73,-82],[533,161,130,147,-74,-83],[262,161,131,149,-75,-84],[397,161,132,149,-76,-84],[612,2,131,150,-75,-84],[747,2,131,150,-75,-83],[882,2,129,150,-74,-82],[2,161,127,150,-73,-81],[133,161,125,150,-72,-80],[485,2,123,151,-70,-79],[239,2,120,152,-68,-78],[363,2,118,152,-67,-76],[120,2,115,153,-65,-75],[2,2,114,155,-64,-74],[615,457,22,16,-62,-69],[641,457,19,13,-61,-67],[664,457,16,11,-60,-65]],[[272,468,82,82,-41,-41],[358,468,82,82,-41,-41],[444,468,82,82,-41,-41],[530,468,82,82,-41,-41],[184,468,84,83,-42,-41],[924,324,86,87,-43,-43],[2,468,87,87,-43,-43],[93,468,87,87,-43,-43],[828,324,92,92,-46,-48],[725,324,99,100,-50,-53],[617,324,104,108,-53,-58],[503,324,110,115,-56,-63],[384,324,115,123,-59,-68],[261,324,119,128,-62,-71],[133,324,124,134,-65,-75],[2,324,127,140,-67,-78],[663,166,128,144,-68,-80],[529,166,130,147,-69,-81],[395,166,130,149,-69,-82],[263,166,128,152,-68,-83],[132,166,127,153,-67,-83],[2,166,126,154,-66,-83],[820,2,123,155,-64,-83],[696,2,120,156,-62,-83],[455,2,118,157,-60,-83],[577,2,115,157,-58,-82],[112,2,113,158,-56,-82],[229,2,110,158,-54,-81],[343,2,108,158,-52,-80],[2,2,106,160,-51,-80],[795,166,76,141,-21,-60],[875,166,75,141,-20,-58],[616,468,19,20,-19,65],[639,468,15,18,-17,70],[658,468,13,15,-16,76]],[[456,446,82,82,-41,-41],[542,446,82,82,-41,-41],[628,446,82,82,-41,-41],[714,446,82,82,-41,-41],[368,446,84,83,-42,-41],[278,446,86,85,-43,-42],[95,446,87,87,-44,-43],[186,446,88,87,-44,-43],[2,446,89,92,-44,-46],[847,308,96,99,-47,-51],[741,308,102,106,-50,-56],[629,308,108,111,-53,-60],[511,308,114,117,-55,-64],[390,308,117,123,-56,-68],[264,308,122,127,-58,-71],[134,308,126,131,-59,-74],[2,308,128,134,-60,-76],[797,159,130,137,-60,-78],[662,159,131,139,-60,-79],[527,159,131,141,-60,-80],[393,159,130,143,-59,-81],[260,159,129,144,-59,-81],[842,2,128,145,-59,-81],[2,159,126,145,-58,-80],[132,159,124,145,-58,-79],[715,2,123,146,-58,-79],[591,2,120,147,-57,-78],[350,2,118,148,-57,-77],[472,2,115,148,-56,-75],[233,2,113,150,-56,-74],[117,2,112,152,-56,-73],[2,2,111,153,-56,-71],[800,446,16,10,38,-70]],[[781,486,82,82,-41,-41],[867,486,82,82,-41,-41],[2,607,82,82,-41,-41],[88,607,82,82,-41,-41],[693,486,84,84,-42,-42],[603,486,86,86,-43,-43],[421,486,87,87,-44,-43],[512,486,87,87,-44,-43],[327,486,90,92,-45,-47],[225,486,98,101,-50,-53],[117,486,104,109,-54,-59],[2,486,111,117,-59,-64],[815,331,117,123,-63,-68],[689,331,122,129,-67,-72],[558,331,127,135,-71,-76],[423,331,131,140,-74,-79],[285,331,134,145,-77,-82],[144,331,137,149,-79,-84],[2,331,138,151,-81,-85],[802,169,139,154,-82,-86],[660,169,138,155,-82,-86],[518,169,138,156,-82,-86],[484,2,136,158,-81,-86],[624,2,134,158,-80,-85],[762,2,131,158,-78,-84],[2,169,129,158,-76,-82],[135,169,126,158,-74,-81],[265,169,124,158,-72,-79],[393,169,121,158,-70,-77],[239,2,119,159,-68,-75],[362,2,118,159,-67,-73],[120,2,115,161,-65,-71],[2,2,114,163,-64,-70]],[[565,469,82,82,-41,-41],[651,469,82,82,-41,-41],[737,469,82,82,-41,-41],[823,469,82,82,-41,-41],[477,469,84,83,-42,-41],[387,469,86,86,-43,-43],[203,469,88,87,-44,-43],[295,469,88,87,-44,-43],[107,469,92,90,-45,-46],[2,469,101,99,-49,-52],[818,321,109,107,-53,-57],[697,321,117,115,-57,-63],[569,321,124,122,-60,-67],[435,321,130,129,-63,-72],[295,321,136,134,-66,-75],[150,321,141,140,-68,-79],[2,321,144,144,-69,-81],[871,164,146,147,-70,-83],[720,164,147,149,-70,-84],[568,164,148,151,-70,-85],[133,164,147,152,-69,-85],[284,164,144,152,-67,-85],[497,2,141,153,-65,-85],[642,2,138,153,-63,-85],[784,2,135,153,-61,-84],[432,164,132,152,-59,-83],[2,164,127,153,-56,-83],[369,2,124,154,-54,-82],[244,2,121,155,-52,-81],[122,2,118,157,-51,-81],[2,2,116,158,-50,-80],[909,469,13,11,52,-37]],[[932,464,82,82,-41,-41],[2,589,82,82,-41,-41],[88,589,82,82,-41,-41],[174,589,82,82,-41,-41],[844,464,84,83,-42,-41],[754,464,86,86,-43,-43],[570,464,88,87,-44,-43],[662,464,88,87,-44,-43],[472,464,94,92,-46,-47],[366,464,102,99,-50,-52],[252,464,110,107,-53,-57],[130,464,118,114,-57,-62],[2,464,124,121,-60,-66],[743,314,131,127,-63,-70],[603,314,136,132,-65,-73],[457,314,142,137,-68,-76],[308,314,145,141,-69,-78],[156,314,148,143,-70,-79],[2,314,150,146,-71,-80],[837,159,151,148,-71,-81],[683,159,150,150,-70,-82],[375,2,150,151,-70,-82],[529,2,148,151,-68,-82],[681,2,146,151,-67,-81],[831,2,143,151,-65,-80],[2,159,139,151,-63,-80],[145,159,136,151,-61,-79],[285,159,132,151,-59,-78],[421,159,129,151,-57,-77],[554,159,125,151,-55,-76],[124,2,123,152,-54,-75],[251,2,120,152,-53,-73],[2,2,118,153,-52,-72],[878,314,94,123,-29,-39],[260,589,13,14,-28,73]]]
const preload=src=>{const im=new Image();im.src='./'+src;return im}
const tiles=Array.from({length:6},(_,i)=>preload('tile'+i+'.webp'))
const atlas=["fx/cacao-0-6de1d541a2.webp","fx/cacao-1-b5c34e7aa9.webp","fx/cacao-2-e3f7434b30.webp","fx/cacao-3-6ff501a050.webp","fx/cacao-4-a71c5b7d9d.webp","fx/cacao-5-d891e1bb56.webp","fx/cacao-6-9f678324e8.webp","fx/cacao-7-3cb146d6fc.webp","fx/cacao-8-3f03bb5c46.webp","fx/cacao-9-928b028449.webp","fx/cacao-10-45d9e52da5.webp","fx/cacao-11-4a0cceefc5.webp"].map(preload)
function grad(ctx,x,y,X,Y,stops){
 const g=ctx.createLinearGradient(x,y,X,Y)
 stops.forEach((c,i)=>typeof c==='string'?g.addColorStop(i/(stops.length-1),c):g.addColorStop(c[0],c[1]))
 return g
}
function halo(ctx,x,y,s,c,a){
 if(a<=.003||s<=.05)return
 ctx.save();ctx.globalAlpha*=sat(a)
 const gr=ctx.createRadialGradient(x,y,0,x,y,s)
 gr.addColorStop(0,c);gr.addColorStop(.3,c+'97');gr.addColorStop(.67,c+'27');gr.addColorStop(1,c+'00')
 ctx.fillStyle=gr;ctx.fillRect(x-s,y-s,s*2,s*2);ctx.restore()
}
function block(ctx,x,y,w,h,r,c,edge=null,wide=1){
 ctx.beginPath();ctx.roundRect(x,y,w,h,r)
 if(c){ctx.fillStyle=c;ctx.fill()}
 if(edge){ctx.lineWidth=wide;ctx.strokeStyle=edge;ctx.stroke()}
}
// A curved 5 lobed toffee star, with an inset bevel.
function medal(p,x,y,r,angle=0,opacity=1,pink=false){
 if(r<.2||opacity<=.003)return
 p.save();p.globalAlpha*=sat(opacity)
 p.translate(x,y);p.rotate(angle);p.scale(r/40,r/40)
 const shape=new Path2D('M-6 -35 Q0 -46 6 -35 L15 -19 L33 -16 Q46 -14 36 -4 L24 9 L26 28 Q28 41 16 35 L0 27 L-16 35 Q-28 41 -26 28 L-24 9 L-36 -4 Q-46 -14 -33 -16 L-15 -19 Z')
 p.fillStyle='#9d3242';p.translate(0,3.5);p.fill(shape);p.translate(0,-3.5)
 p.fillStyle=grad(p,0,-39,0,36,pink?['#fffcea','#ffbeec','#ff6a9b','#d2186e']:['#fffcdd','#fff18b','#ffd031','#fa770e'])
 p.lineJoin='round';p.lineWidth=3;p.strokeStyle='#fff5be';p.stroke(shape);p.fill(shape)
 p.scale(.79,.79);p.fillStyle=grad(p,0,-39,0,33,pink?['#fff9f6','#ff81bd','#fa2f82','#ffa0db']:['#fffde9','#fff368','#ffb600','#fff880'])
 p.fill(shape)
 p.beginPath();p.ellipse(-9,-17,4.5,10,.66,0,tau);p.fillStyle='#fffff6';p.fill()
 p.restore()
}
function spark(p,x,y,r,turn,op,c='#ffffe7',ratio=1.1){
 if(op<.01||r<.12)return
 p.save();p.translate(x,y);p.rotate(turn);p.scale(r,r*ratio);p.globalAlpha*=sat(op)
 p.beginPath();p.moveTo(-1,0);p.bezierCurveTo(-.2,-.1,-.12,-.16,0,-1);p.bezierCurveTo(.12,-.16,.2,-.1,1,0)
 p.bezierCurveTo(.2,.1,.12,.16,0,1);p.bezierCurveTo(-.12,.16,-.2,.1,-1,0);p.closePath();p.fillStyle=c;p.fill();p.restore()
}
function candyText(p,s,x,y,size,pal,rotation=0,alpha=1,squish=1){
 if(size<1||alpha<.01)return
 p.save();p.globalAlpha*=sat(alpha);p.translate(x,y);p.rotate(rotation);p.scale(size/50,size/50*squish)
 p.font='1000 50px "Arial Black","PingFang SC","Microsoft YaHei",system-ui,sans-serif'
 p.lineJoin='round';p.lineCap='round';p.textAlign='center';p.textBaseline='middle'
 let box=p.measureText(s),dy=(box.actualBoundingBoxAscent-box.actualBoundingBoxDescent)/2
 const stroke=(w,c,v)=>{p.lineWidth=w;p.strokeStyle=c;p.strokeText(s,0,dy+v)}
 stroke(16,'#fff6da',2);stroke(13.6,'#6e2540',2.3);stroke(12,'#7d2943',3.6);stroke(11,'#832237',0);stroke(6,pal[0],0);stroke(2.2,pal[1],0)
 p.fillStyle=grad(p,0,-21,0,20,['#ffffff',[.4,pal[1]],[.51,pal[2]],[.97,pal[3]]])
 p.fillText(s,0,dy);p.restore()
}
const gold=['#cf5017','#ffffbd','#ffe228','#ffac0b']
const pink=['#cc2369','#fffcfe','#ffb9eb','#ff65a6']
const white=['#c13b4d','#fffef8','#ffe8ce','#ffd97d']
function heading(p,n,time,hit,total){
 const t=time-hit
 const swing=wave((t+20)/440)
 p.save();p.translate(W/2,56);p.rotate(-.039)
 const pulse=1+.1*swing
 p.scale(pulse,pulse)
 for(let i of [-1,1]){
   medal(p,i*110,1+i*7,13.4+swing*4,i*(.28+.34*swing),1,n===6)
   spark(p,i*132,-10+i*7,8.4+swing*3,.2*i,1)
 }
 if(n===0){candyText(p,'双排',-44,0,40,gold);candyText(p,'破碎',44,0,40,white);p.restore();return}
 candyText(p,String(n),n>=10?-62:-51,0,n>=10?52:69,gold,-.085)
 candyText(p,'连消',n>=10?35:27,0,44,n===6?pink:white,0)
 p.restore()
}
const combos={1:[500,2360],2:[540,2440],3:[570,2520],4:[620,2680],5:[700,2840],6:[755,3240],7:[845,3600]}
function drawTile(p,k,col,sx,sy,yoff=0,angle=0){
 p.save();p.translate(X(k),Y(k)+yoff);p.rotate(angle);p.scale(sx,sy)
 const u=step*.988
 p.drawImage(tiles[col-1],-u*.5,-u*.5,u,u);p.restore()
}
function plan(res,combo=1){
 const n=Math.min(7,Math.max(1,combo))
 const [hit,total]=combos[n]
 const period=[0,87,92,98,105,116,123,136][n]
 const both=res.full.some(line=>line[1]-line[0]===1)&&res.full.some(line=>line[1]-line[0]===10)
 let rows=0,cols=0
 const beams=res.full.map(coords=>{
   const hor=coords[1]-coords[0]===1
   const contacts=coords.filter(k=>res.fresh.includes(k))
   const home=contacts[Math.floor((contacts.length-1)/2)]??coords[4]
   const pivot=coords.indexOf(home)
   // Keep the last cell in sync with the sound, even for a move at the edge.
   const per=period*5/Math.max(pivot,9-pivot)
   const order=hor?rows++:cols++
   const wait=(!hor&&both&&n>=6?(n===6?305:290):0)+
      (order>0&&(!both||hor)?Math.min(order,2)*112:0)
   return {home,hor,wait,coords,pivot,per}
 })
 const active=new Set(res.cells.map(([k])=>k))
 const contacts=res.fresh.filter(k=>active.has(k))
 const avg=map=>contacts.reduce((sum,k)=>sum+map(k),0)/Math.max(1,contacts.length)
 const x=avg(X),y=avg(Y)
 let accents=0
 const blocks=res.cells.map(([k,col])=>{
  const first=beams.filter(l=>l.coords.includes(k)).map(l=>{
    const i=l.coords.indexOf(k)-l.pivot
    return {start:l.wait+Math.abs(i)*l.per,i,hor:l.hor,home:l.home}
  }).sort((a,b)=>a.start-b.start)[0]
  const {start,i,hor,home}=first
  const anchor=contacts.includes(k)
  const wants=(n===5&&Math.abs(i)===3)||(n===4&&i===3)||(n===3&&i===-3)||
   (n===6&&i===-3)||(n===7&&(hor?(home===beams[0].home?i===-2:i===3):i===-2))
  return {k,col,i,hor,start,anchor,accent:anchor||(wants&&accents++<3)}
 })
 const end=Math.max(...blocks.map(b=>b.start))
 return {n,hit,total,res,combo,clear:{beams,blocks,x,y,period,end},rewardAt:hit+end+155}
}
// Every cleared square opens along three shared, jagged fracture edges.
// Full and short-throw sequences share one contact and reward clock.
function splitFallback(p,b,time,scale,compact){
 const travel=compact?.42:1
 const f=ease(time/470),g=smooth(time/712),twist=(b.k%2?1:-1)
 const polygons=[
  [[-22,-22],[3,-22],[0,-13],[4,-7],[1,0],[-8,-2],[-14,4],[-22,2]],
  [[3,-22],[22,-22],[22,11],[15,9],[9,3],[1,0],[4,-7],[0,-13]],
  [[-22,2],[-14,4],[-8,-2],[1,0],[9,3],[15,9],[22,11],[22,22],[-22,22]]
 ]
 p.save()
 p.scale(scale,scale)
 for(let j=0;j<3;j++){
   const tx=[-1,1,-.15][j]*travel*(f*13+2*smooth((time+145)/145))
   const ty=([-16,-13,10][j]*f+9*g-6*wave(time/660))*travel
   const z=1-.69*smooth((time-225)/465)
   p.save();p.translate(tx,ty);p.rotate(twist*(j-1)*f*.59*travel);p.scale(z,z)
   p.beginPath();polygons[j].forEach(([x,y],q)=>q?p.lineTo(x,y):p.moveTo(x,y));p.closePath()
   p.save();p.translate(0,4);p.fillStyle='#63251b';p.fill();p.restore()
   p.lineJoin='round';p.lineWidth=2.2;p.strokeStyle='#ffd493';p.stroke();p.clip()
   if(tiles[b.col-1]?.naturalWidth)p.drawImage(tiles[b.col-1],-22,-22,44,44)
   else {p.fillStyle=grad(p,0,-22,0,22,[sugar[b.col-1],tint[b.col-1],'#813414']);p.fill()}
   p.restore()
 }
 p.restore()
}
function breakup(p,b,t,n,compact){
 const {k,col,i,hor,anchor}=b
 const tm=t-b.start,idx=col-1,x=X(k),y=Y(k)
 
 const key=idx+(compact?6:0),sheet=atlas[key],frames=cuts[key]
 const more=b.accent||anchor
 const span=(more?804:567)+(k*17%64)
 if(tm>span)return
 const wind=smooth((tm+275)/195),open=smooth((tm+146)/140)
 const descend=anchor&&!compact?smooth((tm+600)/242):1
 const press=anchor&&!compact?wave((tm+385)/171):0
 const grow=compact?.04:(anchor?.195:.089)
 const swell=1+grow*wind*(1-.73*smooth((tm+16)/342))
 const sx=swell+.17*press+.21*(1-descend),sy=swell-.18*press+.21*(1-descend)
 const dy=-step*(n<6?.47:.10)*(1-descend)+press*2.8-(compact?0:anchor?3:1.2)*wind*fade(tm,0,180)
 if(tm<0){
   halo(p,x,y,step*(anchor?1.15:.83),sugar[idx],(anchor?.47:.31)*wind)
 }
 if(tm< -158){
   if(tiles[idx]?.naturalWidth)drawTile(p,k,col,sx,sy,dy,-.08*(1-descend))
   else block(p,x-20,y-20,40,40,8,tint[idx])
   return
 }
 const ft=sat(tm/span),lift=1-fade(ft,0,.5)
 const light=wave((tm+124)/(compact?382:435))
 p.save()
 p.translate(x,y+dy)
 if(light>0){
   halo(p,0,0,step*(anchor?1.05:.82),tint[idx],light*.53)
   halo(p,0,0,step*.50,'#ffac3c',light*.65)
   spark(p,0,0,step*.33*light,.12,light*.78,'#fff4c6',1.22)
 }
 p.globalAlpha=fade(ft,.41,.86)
 const modeShift=(k+Math.floor(k/10)*3)%2===0?1:-1
 const lean=(k*71%23-11)/75
 p.translate((hor?Math.sign(i)*ft:modeShift*lift)*(compact?2:7),0)
 p.rotate(lean*open+(compact?.045:.12)*modeShift*lift)
 if(sheet?.naturalWidth){
   // Hold the parted faces in view before the edge-on turn.
   const frame=tm<0?Math.round(7*sat((tm+158)/158)):Math.min(frames.length-1,7+Math.floor(ft*(frames.length-7)))
   const [sx,sy,w,h,dx,dy]=frames[frame]
   const r=step*swell*(1-(anchor?.12:.25)*smooth(ft/.49))/80
   p.drawImage(sheet,sx,sy,w,h,r*dx,r*dy,r*w,r*h)
 }else splitFallback(p,b,tm,swell,compact)
 p.restore()
 if(tm<0||tm>650)return
 if(more){
   const f=sat(tm/650),z=wave(f),side=modeShift
   const gx=x+side*step*(.28+.45*ease(f)),gy=y-step*(.21+.71*ease(f))
   halo(p,gx,gy,step*.36,'#ffd27a',z*.57)
   spark(p,gx,gy,z*(anchor?8.2:5),.11+f*.38,z,'#fff7ce')
 }
}
function ribbon(p,l,dt,n,period){
 period=l.per;const t=dt-l.wait
 if(t<0||t>period*9.6+702)return
 const max=(5.55*period),prog=t/period
 const hue=n===7?(l.hor?'#fe529a':'#6beaff'):n===6?(l.hor?'#ff56b2':'#3eddff'):n===4?'#3feaa9':n===3?'#ff6699':'#ff9b14'
 p.save();p.translate(X(l.home),Y(l.home));if(!l.hor)p.rotate(Math.PI/2)
 const w=step
 for(let dir of [-1,1]){
  p.save();p.scale(dir,1)
  const end=(dir<0?l.pivot+.47:9.47-l.pivot),out=end*period
  const head=Math.min(end,prog),fadeOut=fade(t,out+120,out+548)
  const tail=Math.max(0,(prog-3.85)*.78)
  if(head<.03||tail>=head||fadeOut<.005){p.restore();continue}
  const u=head*w
  const thick=smooth(t/128)*fadeOut*(n<5?.32+n*.115:.76)
  p.globalAlpha=thick
  p.globalCompositeOperation='lighter'
  const rr=w*(.57+n*.033)
  p.fillStyle=grad(p,0,-rr,0,rr,[hue+'00',hue+'3b',[.45,hue+'cc'],[.50,'#fffecd'],[.55,hue+'bf'],hue+'36',hue+'00'])
  const len=u-tail*w
  const taper=Math.min(len*.67,w*1.26)
  // Soft trail end
  for(let q=0;q<17;q++){
    const start=tail*w+taper*q/17
    p.globalAlpha=thick*smooth((q+.5)/17)
    p.fillRect(start,-rr,taper/17+.06,rr*2)
  }
  p.globalAlpha=thick
  p.fillRect(tail*w+taper,-rr,len-taper,rr*2)
  p.globalCompositeOperation='source-over'
  const lanes=n===7?['#ff477a','#ff9f1c','#fff591','#4ffac9','#30dbff','#d899ff']:n===6?[hue,'#fffce0',l.hor?'#ffbd70':'#62fff0']:n===4?['#2fcdbe','#c0ffdd','#fffce5']:n===3?['#ff75bc','#fff3d1','#ff7098']:n===2?['#fff9ba']:['#ffa51f','#ffffcf','#ff7098']
  const amp=n===7?.225:n===6?.15:.135
  const trail=25
  for(let a=0;a<lanes.length;a++){
   const pos=(a-(lanes.length-1)/2)/lanes.length
   p.fillStyle=lanes[a];p.beginPath()
   for(let lr of [0,1]){
    for(let z=0;z<=trail;z++){
      const f=lr?1-z/trail:z/trail
      const xx=(head-tail)*f
      let shape=Math.sin(Math.PI*f)**.7
      const wiggle=(Math.sin(xx*2.13-t*.0071+dir*.3)*.83+.5*Math.sin(xx*3.14+t*.002))*shape
      const spread=(n===7?.48:n>=5?.31:.22)*(.13+shape)*smooth(f/.24)
      const yy=amp*wiggle+spread*(pos+(lr?.56:-.56)/lanes.length)*(n===7?1:.5+Math.cos(t*.009-xx*1.35))
      const x=w*(tail+xx),y=w*yy
      if(z===0&&lr===0)p.moveTo(x,y);else p.lineTo(x,y)
    }
   }
   p.fillStyle=grad(p,tail*w,0,Math.max(.2,u),0,[lanes[a]+'00',[.34,lanes[a]],lanes[a]])
   p.closePath();p.fill()
  }
  p.globalAlpha=fade(t,out,out+310)*smooth(t/138)*(n<5?.26+n*.13:.86)
  p.globalCompositeOperation='lighter'
  halo(p,u,0,w*1.29,hue,.66)
  halo(p,u,0,w*.71,'#fff4aa',.67)
  spark(p,u,0,w*(n>=5?.91:.61),.05,.93,'#fffde6',.55)
  spark(p,u,0,w*.52,.72,.87,'#fffdf2')
  p.restore()
 }
 p.restore()
}
function windup(p,x,y,t,n){
  if(t<-420||t>373)return
  const a=wave((t+410)/565),turn=sat((t+410)/565)
  p.save();p.translate(x,y);p.globalCompositeOperation='lighter'
  const r=(1-ease(turn))*(n>=5?70:40)+32
  p.rotate(1.62*turn)
  if(t<133&&n>=3){
   for(let i=0;i<4;i++){
     p.rotate(Math.PI/2)
     p.lineWidth=1.5;p.globalAlpha=a
     p.strokeStyle=n===6?'#ffd1e2':'#fff091'
     p.beginPath();p.arc(0,0,r,-.64,.06);p.stroke()
     spark(p,r,0,7+4*a,-turn,.9)
   }
  }
  p.restore()
  const boom=wave((t+18)/336)
  if(boom<=0)return
  p.save();p.globalCompositeOperation='lighter'
  halo(p,x,y,step*(n>5?1.77:1.36),'#ff961a',.6*boom)
  spark(p,x,y,step*1.38*boom,.18,.49*boom,'#ffffd9',1.04)
  p.restore()
}
// Four bands of flowing glaze, with a toffee star at each crest.
function cornerRun(p,x,y,t,n,view){
  if(n!==7||t<335||t>2080)return
  const z=sat((t-335)/1520),go=1-(1-z)**1.45
  const bright=smooth(z/.2)*fade(z,.62,1)
  const corner=smooth((t-540)/627)*fade(t,1320,2080)
  if(!bright&&!corner)return
  p.save()
  p.globalCompositeOperation='lighter'
  let haloGrad=p.createRadialGradient(x,y,0,x,y,Math.hypot(Math.max(x-view.left,view.right-x),Math.max(y-view.top,view.bottom-y)))
  haloGrad.addColorStop(0,'#ff9a3300');haloGrad.addColorStop(.41,'#ffc76000')
  haloGrad.addColorStop(.82,'#fe8f764e');haloGrad.addColorStop(1,'#ffab34d3')
  p.globalAlpha=corner;p.fillStyle=haloGrad;p.fillRect(view.left,view.top,view.right-view.left,view.bottom-view.top)
  p.restore()
  for(let Xsign of [-1,1])for(let Ysign of [-1,1]){
   p.save();p.translate(x,y)
   const w=Xsign<0?x-view.left:view.right-x,h=Ysign<0?y-view.top:view.bottom-y
   p.scale(Xsign,Ysign)
   const getPos=a=>{
     const s=sat(a)
     const v=Ysign>0?s:1-s
     const q=Math.sin(Math.PI*s)
     return [(w-24)*(s+.19*q*Math.cos(s*4.4)),(h-25)*(s-.14*q*Math.cos(s*4.4))]
   }
   const [u,v]=getPos(go)
   const alpha=smooth((t-340)/139)*fade(z,.7,1)
   const cols=['#ff5d94','#ffc527','#ffffda','#46ead3','#5dceff']
   let ang=0
   if(alpha>.002){
    const delta=Math.min(.39,go),amt=25
    for(let c=0;c<cols.length;c++){
      p.beginPath()
      for(let side=0;side<2;side++){
        for(let i=0;i<=amt;i++){
          const j=side?1-i/amt:i/amt
          const t=go-delta*(1-j),a=getPos(t),b=getPos(t+.00125)
          ang=Math.atan2(b[1]-a[1],b[0]-a[0])
          const d=(c-2+(side?.54:-.54))*(.12+Math.sin(j*3.04)**.8)*4.5
          const px=a[0]+Math.sin(ang)*d,py=a[1]-Math.cos(ang)*d
          if(i===0&&side===0)p.moveTo(px,py);else p.lineTo(px,py)
        }
      }
      p.closePath()
      const [u0,v0]=getPos(go-delta)
      const g=grad(p,u0,v0,u,v,[cols[c]+'00',cols[c]+'bc',cols[c]])
      p.globalAlpha=.9*alpha;p.fillStyle=g;p.fill()
    }
    p.globalCompositeOperation='lighter'
    halo(p,u,v,67,'#ff9232',.91)
    p.globalCompositeOperation='source-over';p.globalAlpha=1
    medal(p,u,v,24*alpha,.4+go*1.6,1,Ysign>0)
    spark(p,u+11,v+9,9*alpha,-.1,.95)
   }
   p.restore()
  }
}

function flyingBonbons(p,b,t,n){
 if(![3,4,5,6].includes(n))return
 let k=n===3?2:n===4?3:n===5?4:4
 const isVert=n===6
 for(let j=0;j<k;j++){
   const side=j%2?-1:1,upper=j>=2?1:-1
   const dx=side*(n===3?1.8:n===4?2.0:2.5),delay=(n===6?308:183)+((j>=2)?219:0)
   const time=sat((t-delay)/(n>=5?982:851))
   if(time===0||time>=1)continue
   const a=smooth(time/.23)*fade(time,.57,1)
   const cx=b.x+(n===6?.28:1.05)*side*step
   const cy=b.y+(n===6?upper*step:0)
   const curve=z=>[cx+(k===3&&j===2?0:dx*step)*(.88*ease(z)+.3*z),cy+upper*step*((n===6?2.16:1.69)*ease(z)-1.16*z*z)+z*z*21]
   const [x,y]=curve(time)
   const pink=n===3||(isVert&&upper<0)
   p.save();p.globalAlpha=a
   p.globalCompositeOperation='lighter'
   const [x0,y0]=curve(Math.max(0,time-.22))
   p.fillStyle=grad(p,x0,y0,x,y,[pink?'#ff739d00':'#ff740000',pink?'#ffd7da':'#fff68d'])
   p.beginPath()
   for(let d of [-1,1])for(let i=0;i<=14;i++){
     let q=d<0?i/14:1-i/14,z=Math.max(0,time-.22+.22*q)
     const ac=curve(z),bc=curve(z+.001)
     const th=Math.atan2(bc[1]-ac[1],bc[0]-ac[0])
     const xx=ac[0]+d*Math.sin(th)*q*3.3,yy=ac[1]-d*Math.cos(th)*q*3.3
     if(d<0&&i===0)p.moveTo(xx,yy);else p.lineTo(xx,yy)
   }
   p.closePath();p.fill()
   halo(p,x,y,31,pink?'#ff6191':'#ff9906',.66)
   p.globalCompositeOperation='source-over'
   medal(p,x,y,(n===3?10:n===4?12:14)*a,-.2+side*(time*2.3),1,pink)
   p.restore()
 }
}
// A compact caramel face, a lip of cream, and a thin cocoa extrusion.
function scoreType(p,text,size,bright){
 p.save()
 p.transform(1,0,-.09,1,0,0)
 p.scale(size/50,size/50);size=50
 p.font='bold 50px "Arial Black","DejaVu Sans","PingFang SC","Microsoft YaHei",system-ui,sans-serif'
 p.lineJoin='round';p.lineCap='round';p.textAlign='center';p.textBaseline='middle'
 const metric=p.measureText(text)
 const dy=((metric.actualBoundingBoxAscent||0)-(metric.actualBoundingBoxDescent||0))*.5
 const r=size*.39
 const stroke=(w,c,h)=>{p.lineWidth=size*w;p.strokeStyle=c;p.strokeText(text,0,dy+h*size)}
 stroke(.145,'#5f1e16',.071)
 stroke(.11,'#ac4315',.045)
 stroke(.073,'#f3a32c',.018)
 stroke(.026,'#fff3b0',-.006)
 const face=grad(p,0,-r,0,r,['#fffef8',[.43,'#fff6ca'],[.56,'#ffdf78'],[.97,'#ffab37']])
 p.fillStyle=face;p.fillText(text,0,dy)
 if(bright>0&&bright<1){
   const u=(bright-.5)*metric.width*1.45
   p.fillStyle=grad(p,u-size*.39,-r,u+size*.34,r,['#ffffff00','#fffff8e8','#ffffff00'])
   p.fillText(text,0,dy)
 }
 p.restore()
}
function finale(p,n,t,clear,total,bonus,compact){
 const local=t-clear.end-97,age=total-clear.end-185
 if(local<0||local>=age)return
 const a=smooth(local/139)*fade(local,age-345,age)
 const z=compact?1:.86+.14*ease(local/210)+.11*wave(local/293)
 const body=clear.blocks
 const base=body.reduce((sum,b)=>sum+Y(b.k),0)/body.length
 const lift=compact?4:13*ease(local/272)+20*smooth(local/age)
 const y=Math.max(mid-151,Math.min(mid+183,base-6))-lift
 const x=Math.max(ox+62,Math.min(ox+9*step-62,clear.x))
 p.save();p.globalAlpha=a
 const size=(n<4?38:n<6?42:48)*z
 halo(p,x,y,step*1.90,'#5f1e18',.56)
 p.translate(x,y)
 scoreType(p,'+'+bonus,size,sat((local-146)/461))
 p.restore()
}
function paint(p,s,ms){
 const {n,clear,hit,total,res,compact}=s
 const t=ms-hit
 p.save()
 if(!s.demo&&s.combo>1){
   const cy=clear.y>mid-30?mid-144:mid+147
   const alpha=smooth(ms/136)*fade(t,clear.end+50,clear.end+345)
   if(alpha>.01){
    p.save();p.globalAlpha=alpha;p.translate(W/2,cy)
    const f=s.combo>=10?.72:.86
    p.scale(f,f);p.translate(-W/2,-56);heading(p,s.combo,compact?0:ms,hit);p.restore()
   }
 }
 const dim=smooth((t+365)/365)*fade(t,clear.end+115,clear.end+650)*(.07+n*.016)
 block(p,35,mid-221,442,442,12,'rgba(42,6,41,'+dim+')')
 // The light passes *under* the shards. The coating and the filling must
 // remain visible during every frame of the split, including a double row.
 if(!compact)windup(p,clear.x,clear.y,t,n)
 if(n>=2)for(const l of clear.beams)ribbon(p,l,t,n,clear.period)
 for(const b of clear.blocks)if(!b.anchor)breakup(p,b,t,n,compact)
 for(const b of clear.blocks)if(b.anchor)breakup(p,b,t,n,compact)
 if(!compact){
   flyingBonbons(p,clear,t,n)
   cornerRun(p,clear.x,clear.y,t,n,s.view)
 }else if(n===7){
   for(const a of [-1,1])for(const b of [-1,1]){
     const u=wave((t-420)/1400),x=W/2+185*a,y=mid+187*b
     halo(p,x,y,46,'#ffc670',u*.71)
     spark(p,x,y,16,.07,u,'#fff8df')
   }
 }
 finale(p,n,t,clear,total-hit,res.bonus,compact)
 p.restore()
}
function demoLabel(combo,ms=0,hit=0){
 const cv=document.getElementById('comboTitle')
 const ctx=cv?.getContext('2d')
 if(!ctx)return
 ctx.setTransform(2,0,0,2,-176,0)
 ctx.clearRect(88,0,336,116)
 heading(ctx,combo,ms,hit)
}
let pending=0,timer=0,canvas=null
function stop(){
 cancelAnimationFrame(pending)
 clearTimeout(timer)
 canvas?.remove()
 canvas=null
}
function draw(s,container,squares,compact,start){
 stop()
 const demo=document.body.classList.contains('demoMode')
 s.demo=demo
 s.compact=compact
 const own=document.createElement('canvas')
 const ctx=own.getContext('2d')
 if(!ctx)return
 own.setAttribute('aria-hidden','true')
 own.dataset.tier=s.n
 own.dataset.lines=s.res.full.length
 own.dataset.cells=s.res.cells.length
 own.dataset.bonus=s.res.bonus
 const a=squares[0].getBoundingClientRect(),b=squares[99].getBoundingClientRect()
 if(!a.width||!b.width)return
 const scaleX=(b.left-a.left)/(step*9), scaleY=(b.top-a.top)/(step*9)
 const x0=a.left+a.width/2-ox*scaleX,y0=a.top+a.height/2-oy*scaleY
 const area=hostBounds()
 const view={left:(area.left-x0)/scaleX,top:(area.top-y0)/scaleY,right:(area.right-x0)/scaleX,bottom:(area.bottom-y0)/scaleY}
 s.view=view
 // Only seven needs the entire viewport. Lighter tiers keep the canvas close to the tray.
 const wide=s.n===7
 const left=wide?area.left:Math.max(area.left,a.left-a.width*3),top=wide?area.top:Math.max(area.top,a.top-a.height*3)
 const right=wide?area.right:Math.min(area.right,b.right+b.width*3)
 const bottom=wide?area.bottom:Math.min(area.bottom,b.bottom+b.height*3)
 const w=right-left,h=bottom-top; if(w<=0||h<=0)return
 const ratio=Math.min(window.devicePixelRatio||1,1.85,Math.sqrt(1750000/(w*h)))
 own.width=Math.ceil(w*ratio);own.height=Math.ceil(h*ratio)
 Object.assign(own.style,{position:'fixed',left:left+'px',top:top+'px',width:w+'px',height:h+'px',maskImage:'none',pointerEvents:'none',zIndex:'0'})
 canvas=own
 let last=-100
 function frame(){
   if(canvas!==own)return
   const ms=performance.now()-start
   if(ms>=s.total){stop();return}
   if(ms-last>12){
     ctx.setTransform(1,0,0,1,0,0)
     ctx.clearRect(0,0,own.width,own.height)
     ctx.setTransform(scaleX*ratio,0,0,scaleY*ratio,(x0-left)*ratio,(y0-top)*ratio)
     paint(ctx,s,ms)
     if(demo&&!compact&&ms>=s.hit-40&&last<s.hit+465)demoLabel(s.combo===1&&s.res.full.length===2?0:s.combo,ms,s.hit)
     last=ms
   }
   pending=requestAnimationFrame(()=>{clearTimeout(timer);frame()})
   timer=setTimeout(()=>{cancelAnimationFrame(pending);if(document.hidden)stop();else frame()},64)
 }
 frame()
 container.appendChild(own)
}
return {draw,plan,stop,demoLabel}
})()
let rewardTimer=0, lastClear=null
let playingScene=null
const replayButton=document.createElement('button')
replayButton.id='replayFx'
replayButton.textContent='回放'
replayButton.title='回放上次消除'
replayButton.setAttribute('aria-label','回放上次消除')
replayButton.hidden=true
$('score').previousElementSibling.appendChild(replayButton)
replayButton.addEventListener('click',()=>{
  if(!lastClear||!ready()||drag||held)return
  celebrate(lastClear.res,lastClear.combo,true)
})
function stopBurst(){
  playingScene=null
  tileShatter.stop()
  clearTimeout(rewardTimer)
  fx.replaceChildren()
  $('score').classList.remove('score-hit')
  $('reward').hidden=true
}
function cleanEffects(){
  chocolateSound.stop()
  stopBurst()
  lastClear=null;replayButton.hidden=true
  $('toast').classList.remove('visible')
  clearTimeout(resultID)
}
function fractureWithoutCanvas(scene,compact){
 // The same three fracture planes, as a last resort for an unavailable canvas.
 for(const b of scene.clear.blocks){
   const sq=squares[b.k],frame=document.createElement('div')
   frame.className='split-tile c'+b.col
   frame.style.cssText='left:'+sq.offsetLeft+'px;top:'+sq.offsetTop+'px;width:'+sq.offsetWidth+'px;height:'+sq.offsetHeight+'px'
   fx.appendChild(frame)
   const clips=['0 0,57% 0,46% 22%,56% 36%,48% 49%,30% 44%,14% 55%,0 51%',
     '57% 0,100% 0,100% 68%,74% 57%,63% 62%,48% 49%,56% 36%,46% 22%',
     '0 51%,14% 55%,30% 44%,48% 49%,63% 62%,74% 57%,100% 68%,100% 100%,0 100%']
   for(let i=0;i<3;i++){
     const part=document.createElement('i')
     part.className='tile'
     part.style.clipPath='polygon('+clips[i]+')'
     frame.appendChild(part)
     const r=compact?.42:1
     const transform='translate('+([-33,37,2][i]*r)+'%,'+([-35,-32,31][i]*r)+'%) rotate('+((i-1)*24*r)+'deg)'
     const opts={duration:810,delay:scene.hit+b.start-146,fill:'both'}
     if(typeof part.animate==='function')part.animate([
       {transform:'scale(1)',opacity:1},{transform:'scale(1.07)',offset:.15},
       {transform:transform,opacity:1,offset:.49},{transform:transform+' scale(.22)',opacity:0}
     ],opts)
     else part.style.transform=transform
   }
 }
}
function celebrate(res,combo=st.combo,replay=false){
  stopBurst()
  if(!replay){
    lastClear={res,combo}
    replayButton.hidden=false
  }
  const scene=tileShatter.plan(res,combo)
  playingScene=scene
  const count=res.full.length,multi=count>1,chain=combo>1
  const group=multi?count+'线齐消':'甜蜜消除'
  const gain='+'+res.bonus
  const badge=$('reward')
  if(replay||(multi&&chain)){
    badge.textContent=replay?'消除回放 · '+(chain?combo+'连击':group):group
    badge.hidden=false
  }
  // Never drop the gain label, even if the device cannot render a canvas.
  const callout=document.createElement('div')
  callout.className='celebration'+(chain?' combo':'')+(count>=4||combo>=3?' grand':'')
  callout.setAttribute('role','status')
  callout.dataset.tier=Math.min(combo,7)
  callout.style.animationDuration=(scene.total-40)+'ms'
  callout.setAttribute('aria-label',(chain?combo+'连击':group)+' 加 '+res.bonus+' 分')
  const word=chain?combo+'连击！':group+'！'
  callout.innerHTML=icon('star')+'<b data-word="'+word+'">'+word+'</b><strong data-word="'+gain+'">'+gain+'</strong>'+icon('star')
  fx.appendChild(callout)
  if(!replay)$('score').classList.add('score-hit')
  const clock=performance.now()
  audio('clear',scene,clock)
  try{
    tileShatter.draw(scene,fx,squares,shortThrow(),clock)
    if(fx.querySelector('canvas'))callout.classList.add('sr')
  }catch(err){
    // Keep scoring and level completion independent of the graphics backend.
    console.warn('消除动画已切换为简化显示',err)
  }
  if(!fx.querySelector('canvas')){
    callout.classList.add('sr')
    fractureWithoutCanvas(scene,shortThrow())
    const label=document.createElement('b')
    label.className='backupScore'
    label.style.top=(100*Math.min(.84,Math.max(.18,(scene.clear.y-151)/440)))+'%'
    label.textContent=gain
    fx.appendChild(label)
    label.animate?.([{opacity:0},{opacity:1,offset:.14},{opacity:1,offset:.67},{opacity:0}],{delay:scene.rewardAt-60,duration:960,fill:'both'})
  }
  rewardTimer=setTimeout(stopBurst,scene.total)
  return scene.total
}
let locked=false
function ready(){return st&&!locked&&!pop.open}
function placeAt(i,a){
  if(!ready())return
  clearPreview()
  let before=JSON.stringify(st)
  const result=play(st,i,a)
  if(!result){notify('这里放不下，换个空位试试');audio('bad');return}
  undoList.push(before)
  if(undoList.length>20)undoList.shift()
  if(st.score>best)best=st.score
  selected=-1;draw()
  result.fresh.forEach(k=>{if(st.grid[k])squares[k].classList.add('fresh')})
  let finishDelay=240
  if(result.full.length)finishDelay=celebrate(result)+20
  else {
    if(playingScene&&playingScene.res.cells.some(([k])=>result.fresh.includes(k))){
      stopBurst();chocolateSound.stop()
    }
    audio('place')
  }
  const state=status(st)
  storage.record(st,state!=='playing')
  if(state==='playing')return
  locked=true
  resultID=setTimeout(()=>{locked=false;finish(state)},finishDelay)
}
function undo(){
  if(!undoList.length)return
  cancelDrag();clearPreview();cleanEffects()
  st=JSON.parse(undoList.pop());storage.record(st);selected=-1;draw();audio('undo')
}
function hint(){
  if(!ready()||drag)return
  let move=hintMove(st)
  if(!move)return
  let [i,a]=move
  selected=i;mark();preview(i,a)
  guidePending={i,a};audio('hint')
  previewID=setTimeout(clearPreview,5500)
}
function cancelDrag(){
  if(drag||held)clearPreview()
  if(drag){
    tray.children[drag.i]?.classList.remove('dragging')
    selected=drag.prev
    mark()
  }
  drag=null;held=null
  $('ghost').hidden=true
}
function pointerCell(x,y){
  let box=board.getBoundingClientRect()
  if(x<box.left||x>=box.right||y<box.top||y>=box.bottom)return -1
  return 10*Math.floor(10*(y-box.top)/box.height)+Math.floor(10*(x-box.left)/box.width)
}
function dragPoint(ev){
  const d=drag, {geom:g}=d
  const x=ev.clientX, y=ev.clientY-d.lift
  // Measure from the actual centre of the piece, including half-cell centres.
  const clamp=(v,max)=>Math.max(0,Math.min(max,v))
  const rx=(x-g.x)/g.dx-d.w/2, ry=(y-g.y)/g.dy-d.h/2
  const col=clamp(Math.round(rx),9-d.w),row=clamp(Math.round(ry),9-d.h)
  const over=x>=g.left&&x<g.right&&ev.clientY>=g.top&&y<g.bottom&&ev.clientY<g.stop
  return {x,y,a:over?row*10+col:-1}
}
function beginDrag(ev,i) {
  const b=board.getBoundingClientRect(),t=tray.getBoundingClientRect()
  const first=squares[0].getBoundingClientRect(),last=squares[99].getBoundingClientRect()
  const geom={x:first.left+first.width/2,y:first.top+first.height/2,
    dx:(last.left-first.left)/9,dy:(last.top-first.top)/9,
    left:b.left,right:b.right,top:b.top,bottom:b.bottom,stop:Math.max(b.bottom,t.top-1)}
  const shape=SHAPES[st.slots[i].s]
  const w=Math.max(...shape.map(k=>k[1])),h=Math.max(...shape.map(k=>k[0]))
  // Keep the bottom edge above the finger. Even the last row must be
  // reachable before the finger gets back into the tray.
  const clearance=Math.min(geom.stop-geom.y-9*geom.dy-4,Math.min(54,Math.max(34,geom.dy*1.4)))
  const lift=ev.pointerType==='touch'&&t.top>=b.bottom-1?clearance+h*geom.dy/2:0
  return {id:ev.pointerId,i,fromX:ev.clientX,fromY:ev.clientY,prev:selected,moving:false,geom,w,h,lift}
}
tray.addEventListener('pointerdown',ev=>{
  const target=ev.target.closest('button[data-slot]')
  if(!ready()||!target||target.disabled||ev.button!==0||drag||held||!ev.isPrimary)return
  ev.preventDefault();clearPreview()
  const i=+target.dataset.slot
  drag=beginDrag(ev,i)
  selected=i;mark();audio('click')
  tray.setPointerCapture(ev.pointerId)
})
tray.addEventListener('pointermove',ev=>{
  if(!drag||ev.pointerId!==drag.id||!ready())return
  if(!drag.moving&&Math.hypot(ev.clientX-drag.fromX,ev.clientY-drag.fromY)<6)return
  const ghost=$('ghost')
  if(!drag.moving){
    drag.moving=true
    ghost.innerHTML=piece(st.slots[drag.i])
    ghost.style.setProperty('--pitch',drag.geom.dx+'px')
    tray.children[drag.i].classList.add('dragging')
  }
  const {x,y,a}=dragPoint(ev)
  ghost.hidden=a!==-1
  if(a===-1)ghost.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'
  if(drag.a!==a){preview(drag.i,a);drag.a=a}
})
tray.addEventListener('pointerup',ev=>{
  if(!drag||drag.id!==ev.pointerId)return
  const {i,moving,prev}=drag,{a}=dragPoint(ev)
  cancelDrag()
  if(!moving)selected=prev===i?-1:i
  else if(a!==-1&&fits(st.grid,st.slots[i].s,a))placeAt(i,a)
  else {
    selected=prev
    if(a!==-1)audio('bad')
  }
  mark()
})
tray.addEventListener('click',ev=>{
  if(ev.detail!==0||!ready())return
  const b=ev.target.closest('button')
  if(b&&!b.disabled){clearPreview();selected=+b.dataset.slot;mark()}
})
tray.addEventListener('lostpointercapture',ev=>{if(drag?.id===ev.pointerId)cancelDrag()})
function tapAnchor(a){
  if(a===-1)return -1
  const p=st.slots[selected]
  if(guidePending&&guidePending.i===selected&&tiles(p.s,guidePending.a).includes(a))return guidePending.a
  if(fits(st.grid,p.s,a))return a
  // When tapping a corner, allow that square to be the far end of a piece.
  for(const [y,x] of SHAPES[p.s]){
    let pos=a-y*10-x
    if(a%10>=x&&fits(st.grid,p.s,pos))return pos
  }
  return a
}
board.addEventListener('pointerdown',ev=>{
  if(!ready()||drag||selected<0||ev.button!==0||!ev.isPrimary)return
  ev.preventDefault();held={id:ev.pointerId};board.setPointerCapture(ev.pointerId)
})
board.addEventListener('pointermove',ev=>{
  if(!ready()||drag||selected<0||guidePending||(!held&&ev.pointerType!=='mouse'))return
  let a=tapAnchor(pointerCell(ev.clientX,ev.clientY))
  preview(selected,a)
})
board.addEventListener('pointerleave',()=>{if(!drag&&!guidePending&&!held)clearPreview()})
board.addEventListener('pointerup',ev=>{
  if(held?.id!==ev.pointerId||!ready())return
  let a=tapAnchor(pointerCell(ev.clientX,ev.clientY));held=null
  if(a>=0)placeAt(selected,a);else clearPreview()
})
window.addEventListener('pointercancel',ev=>{if(ev.pointerId===drag?.id||ev.pointerId===held?.id)cancelDrag()})
board.addEventListener('lostpointercapture',ev=>{if(ev.pointerId===held?.id)cancelDrag()})
window.addEventListener('blur',cancelDrag)
window.addEventListener('resize',cancelDrag)
function closePop(){
  if(pop.open)pop.close()
  modalCancel=null
}
function panel(title,description,items,cancel=()=>{}){
  cancelDrag();clearPreview()
  $('popTitle').textContent=title
  $('details').innerHTML=description
  $('choices').replaceChildren()
  modalCancel=cancel
  $('closeBtn').hidden=!cancel
  items.forEach(([label,run,theme='big pink',blocked=false])=>{
    let b=document.createElement('button')
    b.className=theme;b.innerHTML=label;b.disabled=blocked
    b.onclick=()=>{audio('click');closePop();run()}
    $('choices').appendChild(b)
  })
  if(!pop.open)pop.showModal()
  pop.scrollTop=0
  $('choices').querySelector('button:not(:disabled)')?.focus({preventScroll:true})
}
function dismiss(){
  if(!modalCancel)return
  const cb=modalCancel;closePop();cb()
}
pop.oncancel=ev=>{ev.preventDefault();dismiss()}
$('closeBtn').onclick=dismiss
function help(){
  panel('玩法说明','拖动底部的巧克力到空格，也可以先选方块再点棋盘。<br><br>不限颜色，填满整行或整列即可消除。三块用完后补充。一次消除多条线，或连续消除，都能获得额外分数。<br><br>闯关时，在步数用完前拿到目标分数。点「提示」查看落点。消除后可点得分旁的「回放」，不扣步数。',[['知道了',()=>{}]])
}
function pauseGame(){
  if(!ready())return
  if(!st.moves)storage.record(st)
  storage.flush()
  panel('游戏暂停','本局得分 '+st.score+'　·　最高分 '+best,[
    ['继续游戏',()=>{}],['选择关卡',()=>menu(),'big aqua'],['查看排行榜',()=>ranking(st.lv?1:2,pauseGame),'resultRank'],['保存并返回首页',saveAndHome,'minor']
  ])
}
function action(id,fn){
  $(id).onclick=()=>{if(!locked&&!drag&&!pop.open){audio('click');fn()}}
}
$('soundBtn').onclick=()=>{
  soundOn=!soundOn;persist('Mute',soundOn?0:1);showAudio();audio('click');notify(soundOn?'音效已开启':'音效已关闭')
}
action('helpBtn',help)
action('pauseBtn',pauseGame)
action('startBtn',()=>openRun(unlocked))
action('endlessBtn',()=>openRun(0))
action('undoBtn',undo)
action('levelMenuBtn',menu)
action('hintBtn',hint)
action('restartBtn',()=>panel('重新开始？','本局分数和棋盘会重置。',[['确认重来',()=>{newRound(st.lv);storage.record(st);storage.flush()}],['取消',()=>{},'minor']]))
document.addEventListener('keydown',ev=>{
  if(pop.open||!ready()||ev.repeat||drag)return
  if(ev.key==='Escape')pauseGame()
  if(/^[123]$/.test(ev.key)&&st.slots[ev.key-1]){selected=ev.key-1;clearPreview();mark()}
  if(ev.key.toLowerCase()==='h')hint()
  if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();undo()}
})
const storage=browserSave()
function updateTitle(){
 const data=storage.data,done=maxDone(data)
 unlocked=Math.min(count,done+1)
 best=Math.max(best&&st?best:0,data.peak||0)
 $('best').textContent=best
 const next=storage.restore('stage')
 $('beginText').textContent=next?'继续第 '+next.lv+' 关':done===count?'选择关卡':done?'第 '+unlocked+' 关':'开始闯关'
 $('freeLabel').textContent=storage.restore('free')?'继续无尽':'无尽挑战'
 $('mapText').textContent='选关 '+done+'/'+count

 $('syncText').textContent=storage.saved?'本机存档':'未保存'
 $('syncBtn').setAttribute('aria-label',storage.saved?'本机存档':'存储不可用')
}
function openRun(lv){
 const resume=storage.restore(lv?'stage':'free')
 if(resume){
    cancelDrag();clearPreview();cleanEffects();closePop()
    selected=-1;undoList=[];st=resume
    document.body.className=resume.lv?'level':'classic'
    board.removeAttribute('aria-hidden');draw();notify('已恢复上次棋局')
 }else if(lv&&maxDone(storage.data)===count)menu()
 else newRound(lv)
}

function bootToy(){
 action('mapBtn',()=>menu())
 action('rankingBtn',()=>ranking(1))
 action('syncBtn',showSync)
}
function saveAndHome(){storage.flush();openHome()}
function showSync(){
 const d=storage.data
 const item=(title,val)=>'<div>'+title+'<b>'+val+'</b></div>'
 panel('本机存档','<div id="syncHint">'+(storage.saved?'进度已保存在当前浏览器':'浏览器未允许保存，关闭后进度可能丢失')+'</div><div class="saveGrid">'+item('通关',maxDone(d)+' / 30')+item('无尽纪录',d.end||0)+item('闯关续玩',d.stage?.l?'第 '+d.stage.l+' 关':'暂无')+item('无尽续玩',d.free?.g?d.free.s+' 分':'暂无')+'</div><p class="helpNote">闯关和无尽各保存一局。回来时，用同一浏览器打开这个网址，就能继续玩。B 站云存档仅在 Toy 内可用。</p>',[['知道了',()=>{}]])
}
function makeButton(label,cls,fn){
 const b=document.createElement('button')
 b.type='button';b.className=cls;b.textContent=label
 b.onclick=()=>{audio('click');fn(b)}
 return b
}
function menu(page=Math.floor((unlocked-1)/5)){
 const cols=LEVELS.slice(page*5,page*5+5).map(({name,goal,moves},j)=>{
   const i=5*page+j,win=storage.data['l'+(i+1)]
   return ['<i>'+(i+1)+'</i><span>'+name+'<small>'+goal+' 分 · '+moves+' 步'+(win?' · 最佳 '+win:'')+'</small></span>'+(i>=unlocked?icon('lock'):win!=null?icon('star'):''),
       ()=>askStart(i+1),'choice'+(i+1===unlocked?' latest':''),i>=unlocked]
 })
 panel('选择关卡','<div class="chapter"><button id="backCh" aria-label="上一章">‹</button><div>'+chapters[page]+'<small>第 '+(page+1)+' 章 / 6</small></div><button id="forwardCh" aria-label="下一章">›</button></div>',cols)
 $('backCh').disabled=!page;$('forwardCh').disabled=page===5
 $('backCh').onclick=()=>menu(page-1);$('forwardCh').onclick=()=>menu(page+1)
 $('choices').append(makeButton('无尽挑战','minor',()=>{closePop();if(st?.lv===0)askStart(0);else openRun(0)}))
 pop.scrollTop=0
}
function askStart(lv){
 const previous=storage.restore(lv?'stage':'free')
 const title=lv?'第 '+lv+' 关':'无尽挑战'
 if(previous?.lv===lv){
   panel(title,'已有棋局 · '+previous.score+' 分',[
     ['继续游戏',()=>{if(!st||st.lv!==lv)openRun(lv)}],
     ['重新开始',()=>{newRound(lv);storage.record(st);storage.flush()},'big aqua']
   ])
 }else if(previous?.moves){
    panel('开始新的一局？','开始后将替换这个模式的未完成棋局。通关记录和最高分都会保留。',[
      ['开始'+title,()=>{newRound(lv);storage.record(st);storage.flush()}],['取消',()=>{},'minor']
    ])
 }else newRound(lv)
}
function finish(state){
 const {lv,score}=st
 const again=()=>newRound(lv)
 const rank=['查看成绩榜',()=>ranking(lv?1:2,()=>resultPanel()),'resultRank']
 const resultPanel=()=>{
   if(state==='won'){
     panel(lv===count?'30 关全部完成！':'第 '+lv+' 关通过！',LEVELS[lv-1].name+'<strong>'+score+' 分</strong>用了 '+st.moves+' 步 · 闯关总分 '+totalPoints(storage.data),[
      lv<count?['下一关',()=>newRound(lv+1)]:['无尽挑战',()=>openRun(0)],
      ['再玩一次',again,'big aqua'],rank,['返回首页',saveAndHome,'minor']
     ],null)
   }else{
     const items=[['再来一局',again]]
     if(undoList.length)items.push(['撤销上一步',undo,'big aqua'])
     items.push(rank,['返回首页',saveAndHome,'minor'])
     panel(state==='limit'?'步数用完啦':'没有空位啦','本局得分<strong>'+score+' 分</strong>'+(lv?'距离过关还差 '+(LEVELS[lv-1].goal-score)+' 分':'无尽纪录 '+(storage.data.end||0)),items,null)
   }
 }
 audio(state==='won'?'win':'bad')
 resultPanel()
}

function ranking(b=1,back=()=>{}){
 const d=storage.data
 const row=(rank,name,score)=>'<div><i>'+rank+'</i><span>'+name+'</span><b>'+score+'</b></div>'
 const wins=LEVELS.map((cfg,i)=>({label:'第 '+(i+1)+' 关 · '+cfg.name,score:d['l'+(i+1)]})).filter(p=>p.score).sort((a,b)=>b.score-a.score)
 const items=b===1?wins.map((p,i)=>row(i+1,p.label,p.score)).join(''):d.end?row(1,'无尽挑战',d.end):''
 const summary=b===1?'闯关总分 · '+totalPoints(d)+' 分':'无尽纪录 · '+(d.end||0)+' 分'
 const note=b===1?'每关只计最高通关分，旧版未记录的单关分数可重玩补记。':'记录你在无尽挑战中的单局最高分。'
 panel('本机成绩榜','<div class="boardSwitch"><button id="storyRanks">闯关榜</button><button id="freeRanks">无尽榜</button></div><div class="rankBar">'+summary+'</div><div id="topPlayers">'+(items||(b===1?'通关后可查看各关最高分':'在无尽挑战中放下第一块巧克力吧'))+'</div><p class="helpNote">'+note+'<br>公开排名请在 B 站 Toy 内查看。</p>',[],back)
 for(const [num,el] of [[1,$('storyRanks')],[2,$('freeRanks')]]){
   el.setAttribute('aria-pressed',String(num===b))
   el.onclick=()=>{if(num!==b)ranking(num,back)}
 }
}

showAudio();openHome();bootToy()

;
'use strict'
// The lab is only entered from the home screen. Run the real scoring and
// animation paths on an isolated, single-move board, never on a saved game.
;(()=>{
  const group=$('demoLevels'),auto=$('demoAuto'),note=$('demoNote')
  function example(n){
 const grid=Array(100).fill(0)
 if(n===0){
   grid[76]=grid[77]=5
   grid.splice(80,20,...[1,1,4,4,0,5,5,6,2,2,3,3,5,5,0,2,2,3,3,1])
   return {state:{grid,score:0,combo:0,moves:0,slots:[{s:2,color:2},{s:0,color:1},null],guide:false},at:84,shape:2}
 }
 const shape=n===7?2:0
 const at=44
 // Only complete groups identified by the real rules are eligible.
 const fresh=tiles(shape,at)
 const hline=[1,1,2,2,5,5,3,3,4,4],vline=[6,6,4,4,5,5,2,2,3,3]
 for(let i=0;i<10;i++){
  grid[40+i]=hline[i]
  if(n===6||n===7)grid[i*10+4]=vline[i]
  if(n===7)grid[50+i]=[6,6,4,4,5,5,1,1,2,2][i]
 }
 // Separate spectator groups should never disappear.
 for(const [start,group,col] of [[0,[0,1,10],2],[17,[0,1,2],1],[28,[0,1],1],[70,[0,1,10,11],3],[88,[0,10,11],6],[92,[0,1],4]]){
  for(const dk of group)grid[start+dk]=col
 }
 fresh.forEach(k=>grid[k]=0)
 const state={grid,score:0,combo:n-1,moves:0,slots:[{s:shape,color:5},{s:0,color:1},null],guide:false}
    return {state,at,shape}
  }
  const buttons=[]
  let active=false,sequence=false,current=1,next=0,restore=0

  $('demoHint').onclick=()=>manual(0)
  const motion=$('motionOptions')
  function soundHint(){
    $('demoHint').setAttribute('aria-pressed',String(current===0))
    note.classList.toggle('muted',!soundOn)
    for(const btn of motion.children)btn.setAttribute('aria-pressed',String((btn.value==='1')===shortThrow()))
  }
  for(const btn of motion.children)btn.onclick=()=>{
    motionPref=Number(btn.value)
    persist('FractureMotion',motionPref)
    soundHint()
    if(active)manual(current)
  }
  function setSequence(value){
    sequence=value
    auto.classList.toggle('pink',!value)
    auto.classList.toggle('violet',value)
    auto.innerHTML=icon(value?'demoStop':'demoPlay')+(value?'停止连播':'依次播放 1–7 连')
  }
  function showLine(){
    const {state,at,shape}=example(current)
    for(const k of tiles(shape,at))state.grid[k]=state.slots[0].color
    paintGrid(state.grid)
    tileShatter.demoLabel(current,0,1000)
    document.body.classList.remove('demoPlaying')
  }
  function select(n){
    current=n
    $('demoHint').setAttribute('aria-pressed',String(n===0))
    buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===n-1)))
    tileShatter.demoLabel(n,0,1000)
    $('demoReadout').textContent=n===0?'双排破碎':n+' 连消'
  }
  function cancel(){
    clearTimeout(next)
    clearTimeout(restore)
    cleanEffects()
  }
  function halt(){
    cancel()
    setSequence(false)
    showLine()
  }
  function burst(n){
    if(!active)return
    cancel()
    select(n)
    const {state:sandbox,at}=example(n)
    const result=play(sandbox,0,at)
    paintGrid(sandbox.grid)
    document.body.classList.add('demoPlaying')
    const life=celebrate(result,sandbox.combo)
    restore=setTimeout(()=>{
      if(!active)return
      if(sequence&&current<7){select(current+1)}
      else if(sequence)setSequence(false)
      showLine()
    },life+25)
    if(sequence&&n<7)next=setTimeout(()=>burst(n+1),life+390)
  }
  function manual(n){
    if(!active)return
    setSequence(false)
    burst(n)
  }
  function series(){
    cancel()
    setSequence(true)
    select(1)
    showLine()
    // Give the player a moment to see the intact bar before the first snap.
    next=setTimeout(()=>burst(1),340)
  }
  function enter(){
    if(active||st||pop.open)return
    active=true
    document.body.className='demoMode'
    $('modeName').textContent='特效体验'
    board.setAttribute('aria-hidden','true')
    soundHint()
    series()
    $('demoClose').focus({preventScroll:true})
  }
  function leave(){
    if(!active)return
    active=false
    cancel()
    openHome()
    $('demoBtn').focus({preventScroll:true})
  }
  for(let n=1;n<=7;n++){
    const button=document.createElement('button')
    button.type='button'
    button.className='bubble'
    button.textContent=n
    button.setAttribute('aria-label',n+' 连消')
    button.addEventListener('click',()=>manual(n))
    group.appendChild(button)
    buttons.push(button)
  }
  action('demoBtn',enter)
  $('demoClose').onclick=leave
  auto.onclick=()=>sequence?halt():series()
  $('soundBtn').addEventListener('click',()=>{
    if(!active)return
    soundHint()
    $('toast').classList.remove('visible')
    if(soundOn&&!sequence)manual(current)
  })
  document.addEventListener('keydown',ev=>{
    if(!active||ev.repeat||ev.ctrlKey||ev.altKey||ev.metaKey)return
    if(ev.key==='Escape')leave()
    else if(/^[1-7]$/.test(ev.key))manual(+ev.key)
    else return
    ev.preventDefault()
  })
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden)halt()})
  window.addEventListener('pagehide',()=>{if(active)halt()})
})()

;
const hostBounds=()=>({left:0,top:0,right:window.innerWidth,bottom:window.innerHeight})
function suspendGameAudio(){
 cancelDrag();chocolateSound.stop()
 if(audioCtx?.state==='running')audioCtx.suspend().catch(()=>{})
}
window.addEventListener('pagehide',suspendGameAudio)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendGameAudio()})
const resumeToyAudio=()=>{
  if(soundOn&&audioCtx&&audioCtx.state!=='running'&&audioCtx.state!=='closed')audioCtx.resume().catch(()=>{})
}
window.addEventListener('pointerdown',resumeToyAudio,{passive:true,capture:true})
window.addEventListener('keydown',resumeToyAudio,true)
