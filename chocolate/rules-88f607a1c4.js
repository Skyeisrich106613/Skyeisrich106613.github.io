const N=10;
const COLORS=[0,1,2,3,4,5];
const SHAPES=[
  [[0,0]],[[0,0],[0,1]],[[0,0],[1,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0]],
  [[0,0],[0,1],[1,0]],[[0,0],[0,1],[1,1]],[[0,0],[1,0],[1,1]],[[0,1],[1,0],[1,1]],
  [[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[3,0]],[[0,0],[0,1],[1,0],[1,1]],
  [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]],[[0,0],[1,0],[2,0],[2,1]],[[0,1],[1,1],[2,0],[2,1]],
  [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],[[0,0],[0,1],[0,2],[1,1],[2,1]],[[0,1],[1,0],[1,1],[1,2],[2,1]],
  [[0,0],[0,1],[0,2],[1,0],[1,2],[2,0],[2,1],[2,2]]
];
const LEVELS=[
  {name:'初尝甜蜜', goal:120, moves:22, blocks:0},
  {name:'奶油组合', goal:260, moves:26, blocks:4},
  {name:'焦糖挑战', goal:430, moves:20, blocks:8, spare:[5,6]},
  {name:'莓果盛宴', goal:650, moves:19, blocks:12, spare:[3,4]},
  {name:'巧克力大师', goal:900, moves:18, blocks:16, spare:[2,2]}
];
LEVELS.push(...[{"name":"黄油码头","goal":970,"moves":27,"blocks":14,"waves":"RRF","seeds":[4,3,6,5],"places":[17,54,43]},{"name":"海盐饼干","goal":1010,"moves":24,"blocks":16,"waves":"IEW","seeds":[0,8,6,5],"places":[35,43,55]},{"name":"糖浆漩涡","goal":1100,"moves":29,"blocks":14,"waves":"LFR","seeds":[0,3,8,7],"places":[42,63,14]},{"name":"琥珀灯塔","goal":1170,"moves":33,"blocks":17,"waves":"RWPI","seeds":[7,5,6,1],"places":[63,26,55,41]},{"name":"焦糖风暴","goal":1240,"moves":30,"blocks":18,"waves":"IXE","seeds":[4,2,1,3],"places":[14,21,61]},{"name":"榛子小径","goal":1270,"moves":34,"blocks":16,"waves":"RTEV","seeds":[3,1,4],"places":[26,22,25,28]},{"name":"核桃树屋","goal":1300,"moves":33,"blocks":13,"waves":"XRTW","seeds":[8,9,3,1,10,11],"places":[54,42,52,33]},{"name":"杏仁秋千","goal":1330,"moves":34,"blocks":17,"waves":"VIPR","seeds":[2,3,0,8],"places":[36,23,25,16]},{"name":"松果迷阵","goal":1360,"moves":34,"blocks":18,"waves":"ILWH","seeds":[7,5,3,4],"places":[12,46,22,84]},{"name":"森林野宴","goal":1400,"moves":31,"blocks":16,"waves":"LIX","seeds":[3,9,1,8,7],"places":[43,31,14]},{"name":"草莓花田","goal":1550,"moves":38,"blocks":18,"waves":"ILFE","seeds":[1,7,5,3],"places":[66,64,62,21]},{"name":"蓝莓河畔","goal":1660,"moves":39,"blocks":19,"waves":"XLVI","seeds":[6,10,9,5,3,8,11],"places":[22,56,36,15]},{"name":"覆盆果园","goal":1740,"moves":47,"blocks":16,"waves":"TPILF","seeds":[7,5,1,4],"places":[12,53,23,25,52]},{"name":"樱桃瀑布","goal":1820,"moves":40,"blocks":18,"waves":"XLII","seeds":[11,9,5,10,3,0],"places":[11,24,32,22]},{"name":"莓果城堡","goal":1900,"moves":49,"blocks":21,"waves":"IEXTF","seeds":[7,1,3,0],"places":[13,24,21,26,32]},{"name":"薄荷冰湖","goal":1940,"moves":45,"blocks":19,"waves":"IWXRL","seeds":[2,8,4,5,3],"places":[14,52,36,64,51]},{"name":"柠檬雪松","goal":2010,"moves":50,"blocks":16,"waves":"LLXFE","seeds":[2,6,7,9,8],"places":[65,44,42,23,24]},{"name":"抹茶极光","goal":2070,"moves":47,"blocks":20,"waves":"RLLIV","seeds":[0,5,2,4],"places":[12,54,52,62,31]},{"name":"冰晶长廊","goal":2130,"moves":51,"blocks":15,"waves":"TIXLI","seeds":[8,6,4,1],"places":[55,21,35,43,64]},{"name":"初雪礼盒","goal":2180,"moves":46,"blocks":19,"waves":"XRIIL","seeds":[0,4,10,9,5,11,8],"places":[13,44,43,63,62]},{"name":"星屑喷泉","goal":2220,"moves":52,"blocks":18,"waves":"LIXIF","seeds":[0,7,5,6],"places":[51,56,54,41,63]},{"name":"银河拱桥","goal":2290,"moves":55,"blocks":19,"waves":"IVPIXR","seeds":[1,6,3,0,8],"places":[56,23,35,66,33,54]},{"name":"月光塔楼","goal":2350,"moves":53,"blocks":19,"waves":"IXLXI","seeds":[7,1,4,8,3],"places":[46,65,16,13,33]},{"name":"流星盛典","goal":2420,"moves":57,"blocks":16,"waves":"TIXLIW","seeds":[4,7,8,0,5],"places":[21,11,51,56,12,63]},{"name":"甜梦加冕","goal":2680,"moves":59,"blocks":16,"waves":"XLIRXI","seeds":[3,1,10,9,8,11,7],"places":[26,15,16,56,51,31]}])
const $=id=>document.getElementById(id);

// Tile values 1..6, 0 denotes an empty chocolate mould.
function tiles(shape, pos) {
  return SHAPES[shape].map(([y,x])=>pos+y*10+x)
}
function fits(grid,shape,pos) {
  return Number.isInteger(pos)&&pos>=0&&pos<100&&SHAPES[shape].every(([y,x])=>pos%10+x<10 && pos+y*10+x<100 && !grid[pos+y*10+x])
}
const lines=Array.from({length:20},(_,i)=>Array.from({length:10},(_,j)=>i<10?10*i+j:10*j+i-10))
const sample=n=>Math.floor(Math.random()*n)
const flavor=()=>1+sample(COLORS.length)
function shuffle(list) {
  for(let i=list.length-1;i>0;i--) {let j=sample(i+1);[list[i],list[j]]=[list[j],list[i]]}
  return list
}
function randomPiece() { return {s:sample(SHAPES.length),color:flavor()} }

// Each challenge has an achievable sequence, mixed within groups of three.
// A cross uses a horizontal strip and a vertical strip with a shared centre.
function plan(lv) {
  if(lv>5)return advancedDeal(lv)
  const cfg=LEVELS[lv-1]
  if(!cfg.spare)return makeDeal(lv)
  // Choose once at round start. Never adjust the move budget during play.
  // Count the planned pieces only, excluding filler from the final tray.
  let nearest, gap=Infinity
  for(let attempt=0;attempt<24;attempt++){
    const deal=makeDeal(lv)
    const left=cfg.moves-deal.bag.filter(p=>p.order!=null).length
    const diff=Math.max(cfg.spare[0]-left,left-cfg.spare[1],0)
    if(!diff)return deal
    if(left>=0&&diff<gap){nearest=deal;gap=diff}
  }
  // A bounded fallback also handles repeated random values in embedded browsers.
  return nearest
}
function makeDeal(lv) {
  let pre=[], list=[]
  const cover=(y,x,h,w,seedCount,first=false)=>{
    const batch=[]
    const part=(r,c,rows,cols)=>{
      if(!rows||!cols)return
      if(rows===3&&cols>=2 && (cols!==3||sample(2))) {
        batch.push([15,r*10+c]);part(r,c+2,rows,cols-2)
      } else if(cols===3&&rows>=2) {
        batch.push([12,r*10+c]);part(r+2,c,rows-2,cols)
      } else if (cols===2&&rows>=2) {
        batch.push([11,r*10+c]);part(r+2,c,rows-2,cols)
      } else if (rows===2&&cols>=2) {
        batch.push([11,r*10+c]);part(r,c+2,rows,cols-2)
      } else if(cols===1) {
        let n=Math.min(rows,4)
        batch.push([[0,0,2,4,10][n],r*10+c]);part(r+n,c,rows-n,1)
      } else {
        let n=Math.min(cols,4)
        batch.push([[0,0,1,3,9][n],r*10+c]);part(r,c+n,1,cols-n)
      }
    }
    part(y,0,h,x);part(y,x+w,h,10-x-w)
    part(0,x,y,w);part(y+h,x,10-y-h,w)
    shuffle(batch)
    let center=h===2?11:w===3?18:w===2?15:4
    if(center===18)batch.push([0,(y+1)*10+x+1])
    while(seedCount>0) {
      const j=batch.findIndex(([s])=>SHAPES[s].length<=seedCount)
      if(j<0){
        const [s,a]=batch.pop()
        batch.push(...tiles(s,a).map(t=>[0,t]))
        continue
      }
      const [s,a]=batch.splice(j,1)[0]
      pre.push(...tiles(s,a));seedCount-=SHAPES[s].length
    }
    if(!first)shuffle(batch)
    list.push(...batch,[center,10*y+x])
  }
  if(lv===1) {
    list.push([9,90],[3,94],[3,97])
    // Complete a wide band in a single placement.
    list.push([15,60],[12,62],[4,65],[3,82],[15,66],[15,68])
  } else if(lv===2) {
    for(const [i,y] of [7,1].entries()){
      let seq=[[15,10*y],[15,10*y+2],[15,10*y+4],[15,10*y+6],[4,10*y+8],[4,10*y+9]]
      if(!i) {seq.shift();pre.push(70,71,80,81);seq.push([1,90])}
      list.push(...(i?shuffle(seq):[[1,90],...shuffle(seq.slice(0,-1))]))
    }
  } else {
    const h=lv===3?2:3
    const width=lv===5?3:2
    for(let i=0;i<2;i++)cover(2+sample(4),2+sample(4),h,width,i?0:LEVELS[lv-1].blocks)
  }
  // Keep the deal random without changing which three shapes are offered.
  let bag=[]
  for(let j=0;j<list.length;j+=3) {
    let batch=list.slice(j,j+3).map(([s,a],k)=>({s,a,order:k+j,color:flavor()}))
    while(batch.length<3) batch.push(randomPiece())
    bag.push(...shuffle(batch))
  }
  return {pre,bag}
}
function deal(st){
  st.slots=Array.from({length:3},()=>st.bag.shift()||randomPiece())
}
function game(lv=0) {
  let {pre,bag}=lv?plan(lv):{pre:[],bag:[]}
  const grid=Array(100).fill(0)
  for(let i of pre) grid[i]=flavor()
  let st={lv,grid,bag,score:0,moves:0,combo:0,slots:[],guide:!!lv}
  deal(st)
  return st
}
function potential(grid,p,a){
  const fresh=tiles(p.s,a)
  const full=lines.filter(line=>line.every(k=>grid[k]||fresh.includes(k)))
  return {fresh,full}
}
function status(st) {
  const cfg=LEVELS[st.lv-1]
  if(cfg&&st.score>=cfg.goal) return 'won'
  if(cfg&&st.moves>=cfg.moves) return 'limit'
  if(st.slots.some(p=>p&&st.grid.some((_,i)=>fits(st.grid,p.s,i)))) return 'playing'
  return 'stuck'
}
function hintMove(st,selected=-1){
  let best=-Infinity, result=null
  st.slots.forEach((p,i)=>{
    if(!p||selected>=0&&i!==selected) return
    st.grid.forEach((_,a)=>{
      if(!fits(st.grid,p.s,a)) return
      const {fresh,full}=potential(st.grid,p,a)
      let cost=full.length*1000+fresh.length*2
      for(const k of fresh) {
        cost+= (k%10===0||st.grid[k-1]?1:0)+(k%10===9||st.grid[k+1]?1:0)
        cost+= (k<10||st.grid[k-10]?1:0)+(k>=90||st.grid[k+10]?1:0)
      }
      if(st.guide&&p.order===st.moves&&p.a===a) cost+=50000
      if(cost>best){best=cost;result=[i,a]}
    })
  })
  return result
}
function play(st,i,a) {
  const p=st.slots[i]
  if(!p||!fits(st.grid,p.s,a)) return null
  const {fresh,full}=potential(st.grid,p,a)
  st.guide=st.guide&&p.order===st.moves&&p.a===a
  for(const k of fresh)st.grid[k]=p.color
  const cells=[...new Set(full.flat())].map(k=>[k,st.grid[k]])
  for(const [k] of cells)st.grid[k]=0
  st.slots[i]=null
  st.moves++
  st.combo=full.length?st.combo+1:0
  const bonus=full.length**2*12+Math.max(0,st.combo-1)*18
  st.score+=bonus+fresh.length
  if(!st.slots.some(Boolean))deal(st)
  return {fresh,full,cells,bonus}
}

const chapters=['可可工坊','焦糖港湾','果仁森林','莓果山谷','薄荷雪原','星光糖城']
const shapesByWave={
  // last piece, then the pieces that fill any holes inside its bounds
  I:[18,[[0,1,1]]],X:[17,[[0,0,0],[0,0,2],[0,2,0],[0,2,2]]],
  L:[16,[[2,1,0],[2,1,2]]], R:[15,[]], E:[12,[]], T:[13,[[2,0,1]]],
  F:[9,[]], V:[10,[]], W:[11,[]], P:[5,[[0,1,1]]], D:[4,[]], H:[3,[]]
}
function weave(sequence,seedCount,code){
  const pre=[], moves=[]
  const take=(s,r,c)=>[s,10*r+c]
  for(let k=0;k<sequence.length;k++){
    const [last,fill]=shapesByWave[sequence[k]],shape=SHAPES[last]
    const h=Math.max(...shape.map(a=>a[0]))+1,w=Math.max(...shape.map(a=>a[1]))+1
    const [y,x]=[Math.floor(code[k]/10),code[k]%10]
    const arms=[]
    // Split each arm into whole bars and rectangles. Every row and column
    // in the target set still has a hole until the keystone lands.
    function region(r,c,m,n){
      if(!m||!n)return
      let s
      if(m>=3&&n>=2&&(m===3||n===2&&m!==4))s=15
      else if(m>=2&&n>=3&&(n===3||m===2&&n!==4))s=12
      else if(m>=2&&n>=2)s=11
      else if(m===1)s=[0,0,1,3,9][Math.min(4,n)]
      else s=[0,0,2,4,10][Math.min(4,m)]
      const a=Math.max(...SHAPES[s].map(v=>v[0]))+1,b=Math.max(...SHAPES[s].map(v=>v[1]))+1
      arms.push(take(s,r,c))
      region(r,c+b,a,n-b);region(r+a,c,m-a,n)
    }
    region(y,0,h,x);region(y,x+w,h,10-x-w)
    region(0,x,y,w);region(y+h,x,10-y-h,w)
    arms.push(...fill.map(([s,r,c])=>take(s,y+r,x+c)))
    if(!k){
       for(const idx of seedCount){
         const [s,a]=arms[idx]
         pre.push(...tiles(s,a))
       }
    }
    const active=k?arms:arms.filter((p,i)=>!seedCount.includes(i))
    moves.push(...shuffle(active),take(last,y,x))
  }
  return {pre,moves}
}
function advancedDeal(lv){
 const cfg=LEVELS[lv-1],{pre,moves}=weave(cfg.waves,cfg.seeds,cfg.places)
 const bag=[]
 for(let j=0;j<moves.length;j+=3){
    const batch=moves.slice(j,j+3).map(([s,a],i)=>({s,a,order:j+i,color:flavor()}))
    while(batch.length<3)batch.push(randomPiece())
    bag.push(...shuffle(batch))
 }
 return {pre,bag}
}
