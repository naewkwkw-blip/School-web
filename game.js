// เกม "เจอบั๊ก กดเลย!" เทียบกับต้นฉบับ แล้วแตะจุดที่คอมพิวเตอร์วาดผิด
// ผู้เล่นสแกน QR เข้า /game ด้วยมือถือตัวเอง ตั้งชื่อ เลือกสกิน แล้วเล่นคนเดียว 10 ด่าน คะแนนทุกคนไปรวมกันที่หลังบ้าน
const $=id=>document.getElementById(id);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

// ---------- ตั้งค่าเกม ----------
// เวลาต่อใบของแต่ละด่านอยู่ที่ time ใน LEVELS ถ้าเปลี่ยนจำนวนด่าน จำนวนใบ หรือแต้มสูงสุด ต้องแก้ GameCards กับ GameBest ใน Server.cs ด้วย
const CARDS=4;                                   // จำนวนการ์ดต่อด่าน
const READ=3;                                    // เวลาดูต้นฉบับใบแรกก่อนเริ่มด่าน (วินาที) ใบต่อไปขึ้นพร้อมกันทั้งสองใบ
const REVEAL=1500, REVEAL_SAME=1000;             // เวลาโชว์เฉลย และเวลาโชว์เมื่อไม่แตะใบหลอก (มิลลิวินาที)
const HIT=10, BONUS=5, SAME=5, MISS=5;          // แตะถูกจุด, โบนัสแตะเร็ว (ภายในครึ่งแรกของเวลา), ไม่แตะใบหลอก, แตะผิด

// ---------- ภาพต้นฉบับและบั๊ก ----------
// ภาพ = {cells:[สัตว์ 1, 4 หรือ 9 ตัว]} | {text:โค้ดหนึ่งบรรทัด, x:จุดเริ่มพิมพ์} | {spots:[ช่องที่มีผลไม้], fruit} | {arrows:[ทิศ], hue} | {pixels:[25 จุด], hue}
// บั๊ก = {pic:ภาพที่ผิด, ring:จุดที่ผิด [[x,y,rx,ry,จุดที่ให้แว่นขยายส่อง]] (มี hit ถ้าพื้นที่ที่แตะได้กว้างกว่าวง), fix:[โค้ดที่ผิด, โค้ดที่แก้แล้ว]}
const ANIMALS={cat:"แมว",dog:"หมา",rabbit:"กระต่าย",bear:"หมี",pig:"หมู",chick:"ลูกเจี๊ยบ"}, COLORS={red:"สีแดง",blue:"สีฟ้า",yellow:"สีเหลือง",green:"สีเขียว",purple:"สีม่วง"};
const KINDS=Object.keys(ANIMALS), HUES=Object.keys(COLORS), coin=()=>pick([0,1]), upTo=n=>[...Array(n).keys()];
// สีที่ใช้เป็นสีผิดได้ เว้นคู่ที่คนตาบอดสีแยกยาก
const NEAR={red:["green"],green:["red","yellow"],yellow:["green"],blue:["purple"],purple:["blue"]}, otherHues=hue=>HUES.filter(h=>h!==hue&&!NEAR[hue].includes(h));
const RING={color:[100,144,86,74],hat:[100,64,64,44],glasses:[100,134,70,32],bow:[100,203,48,24]};
// ช่องของสัตว์ตัวที่ i จาก n ตัว: มุมซ้ายบน กว้าง สูง
const cellBox=(i,n)=>n===4?[6+94*(i%2),9+106*(i>>1),94,107]:[4+64*(i%3),14+70*Math.floor(i/3),64,70];
const cellRing=(i,n)=>{const [x,y,w,h]=cellBox(i,n);return [x+w/2,y+h/2,w/2-1,h/2-1]};
const python=v=>v?"True":"False", names=cells=>`[${cells.map(c=>c.animal).join(", ")}]`;
const replace=(list,i,v)=>list.map((c,k)=>k===i?v:c);
// ชื่อในโค้ดเฉลย ถ้ามีสัตว์ชนิดเดียวกันหลายตัวให้บอกลำดับแทน
const who=(cells,i)=>cells.filter(c=>c.animal===cells[i].animal).length>1?`animals[${i}]`:cells[i].animal;

// บั๊กของสัตว์ตัวที่ i: สีผิด หรือหมวก/แว่นหายไปหรือเกินมา
function colorBug(cells,i,color){const c=cells[i];return {pic:{cells:replace(cells,i,{...c,color})},ring:[cells.length>1?cellRing(i,cells.length):RING.color],hit:cells.length>1?null:[[100,114,100,114]],fix:[`${who(cells,i)}.color = "${color}"`,`${who(cells,i)}.color = "${c.color}"`]}}
function wearBug(cells,i,what){const c=cells[i];return {pic:{cells:replace(cells,i,{...c,[what]:c[what]?0:1})},ring:[cells.length>1?cellRing(i,cells.length):RING[what]],fix:[`${who(cells,i)}.${what} = ${python(!c[what])}`,`${who(cells,i)}.${what} = ${python(c[what])}`]}}
// บั๊กสลับที่: ทุกคู่ที่เป็นสัตว์คนละชนิด
function swapBugs(cells){const out=[],n=cells.length;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(cells[i].animal!==cells[j].animal){const s=[...cells];[s[i],s[j]]=[s[j],s[i]];out.push({pic:{cells:s},ring:[cellRing(i,n),cellRing(j,n)],fix:n>4?[`animals[${i}] = ${s[i].animal}`,`animals[${i}] = ${cells[i].animal}`]:[names(s),names(cells)]})}
 return shuffle(out)}
// สัตว์ 4 ช่อง มีสามชนิดและซ้ำหนึ่งตัว ชนิดเดียวกันสีเดียวกันเสมอ
function crowd(){const hue=shuffle(HUES),three=shuffle(KINDS).slice(0,3);return shuffle([...three,pick(three)]).map(animal=>({animal,color:hue[three.indexOf(animal)],hat:0,glasses:0}))}
// สัตว์ 9 ตัว แต่งตัวไม่ซ้ำแบบ ส่วนใหญ่ผิดที่ของชิ้นเล็ก นาน ๆ ทีผิดที่สีหรือสลับตัวกัน
function zoo(){const cells=upTo(9).map(()=>({animal:pick(KINDS),color:pick(HUES),hat:coin(),glasses:coin(),bow:coin()})),i=pick(upTo(9));
 const big=coin()?[colorBug(cells,i,pick(otherHues(cells[i].color)))]:swapBugs(cells).slice(0,1);
 return {pic:{cells},bugs:shuffle([...["hat","glasses","bow"].map(w=>wearBug(cells,pick(upTo(9)),w)),...big])}}
// จุดเล็ก ๆ บนตัวสัตว์: when = สัตว์แบบไหนมีจุดนี้, at = ตำแหน่งในภาพสัตว์ (200 x 228), code = [ชื่อ, ค่าเมื่อผิดปกติ, ค่าปกติ]
// ค่าในสัตว์: 0 = ปกติ, 1 = ผิดปกติข้างซ้าย, 2 = ข้างขวา (จุดที่อยู่ตรงกลาง 1 กับ 2 วาดเหมือนกัน)
const TINY={wink:{when:()=>true,at:()=>[74,134],code:()=>["eye",'"closed"','"open"']},
 ear:{when:c=>c.animal==="rabbit"||c.animal==="bear"||c.animal==="cat"&&!c.hat,at:c=>({cat:[57,91],rabbit:[59,57],bear:[46,91]})[c.animal],code:()=>["ear",'"plain"','"light"']},
 bit:{when:()=>true,at:c=>({cat:[42,161],dog:[100,152],rabbit:[100,178],bear:[100,153],pig:[100,163],chick:[52,162]})[c.animal],code:c=>[{cat:"whiskers",dog:"nose",rabbit:"teeth",bear:"nose",pig:"nostrils",chick:"cheeks"}[c.animal],"False","True"]},
 band:{when:c=>c.hat,at:()=>[100,76],code:()=>["hat_band","False","True"]},
 knot:{when:c=>c.bow,at:()=>[100,203],code:()=>["bow_dot",'"white"','"navy"']}};
const LENS=36;                                   // รัศมีแว่นขยายตอนเฉลย จุดเล็กขนาดนี้ถ้าไม่ขยายจะดูไม่ออกว่าผิดอะไร
function tinyBug(cells,i){const c=cells[i],k=pick(Object.keys(TINY).filter(t=>TINY[t].when(c))),to=c[k]?0:pick([1,2]),[x,y]=TINY[k].at(c),[name,odd,normal]=TINY[k].code(c);
 const [left,top,w,h]=cellBox(i,cells.length),s=Math.min(w/200,h/228),code=v=>`${who(cells,i)}.${name} = ${v?odd:normal}`;
 const spot=[left+w/2+((c[k]||to)===2?100-x:x-100)*s,top+h/2+(y-114)*s],inside=(v,max)=>Math.max(LENS+3,Math.min(max-LENS-3,v));
 return {pic:{cells:replace(cells,i,{...c,[k]:to})},ring:[[inside(spot[0],200),inside(spot[1],228),LENS,LENS,spot]],hit:[cellRing(i,cells.length)],fix:[code(to),code(c[k])]}}
// ต้นฉบับมีจุดแปลก ๆ ปนอยู่แล้ว มองหาตัวที่แปลกจากใบเดียวไม่ได้ ต้องเทียบสองใบเท่านั้น
function tinyZoo(){const odd=()=>pick([0,0,0,1,2]),cells=upTo(9).map(()=>({animal:pick(KINDS),color:pick(HUES),hat:coin(),glasses:coin(),bow:coin(),wink:odd(),ear:odd(),bit:odd(),band:odd(),knot:odd()}));
 return {pic:{cells},bugs:shuffle(upTo(9)).slice(0,CARDS).map(i=>tinyBug(cells,i))}}

// บั๊กพิมพ์ผิด: สลับสองตัวติดกัน หรือตกไปหนึ่งตัว
const CHAR=15.6, textX=t=>100-t.length*CHAR/2;   // ความกว้างหนึ่งตัวอักษรของ IBM Plex Mono ขนาด 26
// เพิ่มบรรทัดใหม่ได้ ยาวไม่เกิน 11 ตัวอักษร ยิ่งเยอะยิ่งเล่นได้หลายรอบก่อนจะวนกลับมาเจอของเดิม
const LINES=['print("Hi")','print("OK")','print(name)','print(age)','print(x+1)','print(2*3)','input("?")','input("Go")','import math','import time','return x+y','return True',
 'range(1,9)','range(100)','range(5,50)','len("cat")','len(names)','max(3,7,5)','min(8,2,6)','sum(marks)','sorted(abc)','abs(-25)','round(3.14)','int("42")','str(2026)','x = int(y)','map(int, s)','list("abc")','dict(a=1)',
 'x = 10 + 5','score = 100','lives -= 1','level = 10','coins += 50','total += 1','speed = 20','timer = 60','hp = hp - 5','age = 15','age >= 18','cats = 9','price * 0.9','bug = None','color="red"','fruits[3]','"a" in word',
 'while True:','if x > 10:','if key==13:','else: pass','for i in x:','def run():','def jump():','sleep(0.5)','data.sort()','game.over()','robot.go()','turn(90)','draw(star)','play(song)','click(x, y)','fix(bug)'];
function typoBugs(t){const swaps=[],drops=[],x=textX(t),at=(i,n)=>[x+(i+n/2)*CHAR,115,n*CHAR/2+2.5,22];
 [...t].forEach((c,i)=>{const n=t[i+1];
  if(/[a-z0-9]/.test(c)&&n&&/[a-z0-9]/.test(n)&&c!==n)swaps.push({text:t.slice(0,i)+n+c+t.slice(i+2),ring:at(i,2)});
  if(c!==" "&&c!==n&&c!==t[i-1])drops.push({text:t.slice(0,i)+t.slice(i+1),ring:at(i,1)})});
 const a=shuffle(swaps),b=shuffle(drops);
 return [a[0],b[0],a[1]||b[2],b[1]].map(m=>({pic:{text:m.text,x},ring:[m.ring],fix:[m.text,t]}))}

// บั๊กนับผิด: ผลไม้หายไปหรือเกินมาหนึ่งลูก
const FRUITS={apple:"แอปเปิล",orange:"ส้ม",lemon:"เลมอน",plum:"ลูกพลัม",pear:"ลูกแพร์"};
const spotAt=i=>[44+56*(i%3),40+50*Math.floor(i/3)];
function countBug({spots,fruit},i){const list=spots.includes(i)?spots.filter(k=>k!==i):[...spots,i].sort((a,b)=>a-b);
 return {pic:{spots:list,fruit},ring:[[...spotAt(i),25,25]],fix:[`${fruit}s = ${list.length}`,`${fruit}s = ${spots.length}`]}}
// บั๊กหันผิดทาง: ลูกศรหนึ่งอันชี้ไปทางอื่น
const WAYS=["up","right","down","left"], WAY_NAMES=["ขึ้น","ขวา","ลง","ซ้าย"];
const arrowAt=(i,n)=>{const side=Math.sqrt(n),step=184/side;return [8+step*(i%side+.5),22+step*(Math.floor(i/side)+.5),step/2]};
// ลูกศรเยอะ ๆ จะกลับหัวกลับหางเท่านั้น เพราะเส้นยังอยู่แนวเดิม มองผ่าน ๆ แทบไม่เห็น
function wayBugs({arrows,hue}){return shuffle(upTo(arrows.length)).slice(0,4).map(i=>{const to=arrows.length>4?(arrows[i]+2)%4:pick(upTo(4).filter(w=>w!==arrows[i])),[x,y,r]=arrowAt(i,arrows.length);
 return {pic:{arrows:replace(arrows,i,to),hue},ring:[[x,y,r-2,r-2]],fix:[`move("${WAYS[to]}")`,`move("${WAYS[arrows[i]]}")`]}})}
// บั๊กจุดเพี้ยน: ภาพ 5 x 5 ซ้ายขวาเหมือนกัน มีหนึ่งจุดติดหรือดับผิด
const pixelAt=i=>[28+36*(i%5),42+36*Math.floor(i/5)];
function makePixels(){for(;;){const half=upTo(5).map(()=>[coin(),coin(),coin()]),p=half.flatMap(([a,b,c])=>[a,b,c,b,a]),on=p.filter(Boolean).length;if(on>=11&&on<=17)return p}}
function pixelBugs({pixels,hue}){return shuffle(upTo(25)).slice(0,4).map(i=>({pic:{pixels:replace(pixels,i,pixels[i]?0:1),hue},ring:[[...pixelAt(i),25,25]],
 fix:[`pixel[${Math.floor(i/5)}][${i%5}] = ${pixels[i]?0:1}`,`pixel[${Math.floor(i/5)}][${i%5}] = ${pixels[i]}`]}))}

const oneAnimal=()=>[{animal:pick(KINDS),color:pick(HUES),hat:coin(),glasses:coin(),bow:coin()}];
const waysLevel=n=>()=>{const pic={arrows:upTo(n).map(()=>pick([0,1,2,3])),hue:pick(HUES)};return {pic,bugs:wayBugs(pic)}};
// เรียงจากง่ายไปยาก: make สุ่มต้นฉบับหนึ่งใบพร้อมบั๊กที่ใช้ได้, reveal = โชว์เฉลยนานกว่าปกติ
const LEVELS=[
 {name:"บั๊กสีเพี้ยน",hint:"สีไม่ตรงต้นฉบับเมื่อไร แตะเลย",time:3500,make(){const cells=oneAnimal();return {pic:{cells},bugs:otherHues(cells[0].color).map(h=>colorBug(cells,0,h))}}},
 {name:"บั๊กของหาย ของเกิน",hint:"ดูหมวก แว่น และโบว์ให้ดี",time:3500,make(){const cells=oneAnimal();return {pic:{cells},bugs:["hat","glasses","bow"].map(w=>wearBug(cells,0,w))}}},
 {name:"บั๊กหันผิดทาง",hint:"มีลูกศรอันไหนชี้ผิดไหม",time:4000,make:waysLevel(4)},
 {name:"บั๊กสลับที่",hint:"มีตัวไหนอยู่ผิดช่องไหม",time:4000,make(){const cells=crowd();return {pic:{cells},bugs:swapBugs(cells).slice(0,4)}}},
 {name:"บั๊กนับผิด",hint:"ผลไม้หายไปหรือเกินมาหนึ่งลูก",time:4500,make(){const pic={spots:shuffle(upTo(12)).slice(0,pick([6,7,8])).sort((a,b)=>a-b),fruit:pick(Object.keys(FRUITS))};return {pic,bugs:upTo(12).map(i=>countBug(pic,i))}}},
 {name:"บั๊กจุดเพี้ยน",hint:"มีหนึ่งจุดติดหรือดับผิดไหม",time:4500,make(){const pic={pixels:makePixels(),hue:pick(HUES)};return {pic,bugs:pixelBugs(pic)}}},
 {name:"บั๊กพิมพ์ผิด",hint:"เทียบทีละตัวอักษร นี่คือโค้ด Python จริง",time:5000,make(){const t=pick(LINES);return {pic:{text:t,x:textX(t)},bugs:typoBugs(t)}}},
 {name:"บั๊กหลงทาง",hint:"ลูกศร 16 อัน มีอันไหนกลับหัวไหม",time:5000,make:waysLevel(16)},
 {name:"บั๊กรวมมิตร",hint:"สัตว์ 9 ตัว ดูให้ครบทุกตัว",time:5500,make:zoo},
 {name:"บั๊กจิ๋ว",hint:"จุดที่ผิดเล็กมาก ดูให้ดีทุกตัว",time:9000,reveal:2200,make:tinyZoo}];

// ทั้งเกมมีบั๊ก 32 ใบกับใบหลอก (เหมือนต้นฉบับ) 8 ใบเท่ากันทุกคน คะแนนเต็มจึงเท่ากัน แต่แต่ละด่านมีใบหลอก 0 ถึง 2 ใบ เดาจากจำนวนไม่ได้
const bugCounts=()=>shuffle([4,4,4,3,3,3,3,3,3,2]);
// ไม่ให้รูปซ้ำ: ในเกมเดียวกันห้ามหน้าตาคล้ายกัน (looks) และข้ามรอบห้ามเป็นรูปเดิม (seen จำไว้ในเครื่อง) ถ้ารูปหมดจริง ๆ จะหยิบรูปที่ไม่ได้เจอนานที่สุด
const looks=pic=>pic.text||(pic.fruit?`fruit ${pic.fruit}`:pic.arrows?`arrows ${pic.arrows.length} ${pic.hue}`:pic.pixels?`pixels ${pic.hue}`:pic.cells.length===1?`${pic.cells[0].animal} ${pic.cells[0].color}`:JSON.stringify(pic.cells));
const sign=pic=>{let h=5381;for(const c of JSON.stringify(pic))h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
const SEEN="bug-game-seen", KEEP=3000;
let seen=null;
function remember(){memory.set(SEEN,JSON.stringify([...seen.keys()].slice(-KEEP)))}
function recall(){let list=[];try{list=JSON.parse(memory.get(SEEN))||[]}catch{}seen=new Map(list.map((k,i)=>[k,i]))}
// base = ต้นฉบับของใบนั้น
function newCard(L,bug,used){let best=null;if(!seen)recall();
 for(let i=0;i<200&&(!best||best.last>=0);i++){const {pic,bugs}=L.make(),card=bug?{...pick(bugs),base:pic,bug:true}:{pic,base:pic,bug:false},both=[card.base,card.pic];
  const last=both.some(p=>used.has(looks(p)))?Infinity:Math.max(...both.map(p=>seen.get(sign(p))??-1));
  if(!best||last<best.last)best={card,both,last}}
 for(const p of best.both){used.add(looks(p));const k=sign(p);seen.delete(k);seen.set(k,Date.now())}
 return best.card}
const makeDeck=(L,n,used=new Set())=>shuffle(upTo(CARDS).map(i=>newCard(L,i<n,used)));
// นิ้วใหญ่กว่าจุด จึงแตะเฉียดได้อย่างน้อย 26 หน่วย (การ์ดกว้าง 200)
const onSpot=(card,{x,y})=>(card.hit||card.ring).some(([cx,cy,rx,ry])=>Math.abs(x-cx)<=Math.max(rx,26)&&Math.abs(y-cy)<=Math.max(ry,26));
// คิดแต้มของการ์ดหนึ่งใบ: tap = {x,y,at:เวลาที่แตะ (มิลลิวินาที)} หรือ null ถ้าไม่แตะ
function judge(card,tap,time){
 if(!tap)return card.bug?{right:0,add:0,face:"oops",note:"หมดเวลา"}:{right:1,add:SAME,face:"happy",note:`+${SAME} ดีมากที่ไม่แตะ`};
 if(!card.bug)return {right:0,add:-MISS,face:"oops",note:`−${MISS} โดนหลอก`};
 if(!onSpot(card,tap))return {right:0,add:-MISS,face:"oops",note:`−${MISS} ผิดจุด`};
 return tap.at<time/2?{right:1,add:HIT+BONUS,face:"party",note:`+${HIT+BONUS} เร็วมาก`}:{right:1,add:HIT,face:"happy",note:`+${HIT} ถูกจุด`}}

// ---------- ภาพ ----------
// สัตว์บนการ์ด วาดในกรอบ 200 x 228 สีขนมีสีเดียว ของตกแต่งใช้สีกรมท่ากับขาวเพื่อไม่ให้สับสนกับสีที่ถาม
const FUR={red:["#EE4438","#B32A20","#FFD3CE"],blue:["#3F9BFF","#1F66C2","#D6E9FF"],yellow:["#FFC61A","#CB9100","#FFF1C4"],green:["#45B865","#237A3D","#D5F5DC"],purple:["#9B6BE8","#6238AD","#E9DDFF"]};
const LEAF='<path d="M0 -9 Q0 -17 5 -20" fill="none" stroke="#7A4A21" stroke-width="3.5" stroke-linecap="round"/><path d="M3 -14 Q12 -23 17 -15 Q10 -9 3 -14Z" fill="#2F9E52"/>';
const FRUIT={apple:'<path d="M0 -10 Q-19 -18 -18 3 Q-15 20 0 16 Q15 20 18 3 Q19 -18 0 -10Z" fill="#EE4438"/>'+LEAF,
 orange:'<circle cy="2" r="17" fill="#FF8A1F"/><g fill="#D05F08"><circle cx="-7" cy="4" r="1.7"/><circle cx="5" cy="9" r="1.7"/><circle cx="3" cy="-3" r="1.7"/></g>'+LEAF,
 lemon:'<path d="M-21 2 Q-17 -1 -14 -6 Q0 -18 14 -6 Q17 -1 21 2 Q17 5 14 10 Q0 22 -14 10 Q-17 5 -21 2Z" fill="#FFD21F" stroke="#C99500" stroke-width="2.5" stroke-linejoin="round"/>',
 plum:'<ellipse cy="2" rx="16" ry="17" fill="#8E4FD0"/><path d="M0 -14 Q-8 2 0 18" fill="none" stroke="#5F2C9C" stroke-width="3"/>'+LEAF,
 pear:'<path d="M0 -14 Q9 -14 9 -5 Q9 0 14 5 Q20 18 0 19 Q-20 18 -14 5 Q-9 0 -9 -5 Q-9 -14 0 -14Z" fill="#8CC63A"/>'+LEAF};
// wink, ear, bit, band, knot คือจุดเล็ก ๆ ของด่านบั๊กจิ๋ว ด่านอื่นไม่ใส่มา จึงวาดแบบปกติ
function animal({animal:a,color,hat,glasses,bow,wink,ear,bit,band,knot}){
 const [c,d,l]=FUR[color],N="#121B3A",both=(s,t=s)=>s+`<g transform="matrix(-1 0 0 1 200 0)">${t}</g>`,sides=f=>both(f(1),f(2));
 const ears={cat:sides(k=>`<path d="M40 128 L38 66 Q39 54 50 60 L94 90Z" fill="${c}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>${ear===k?"":`<path d="M50 104 L49 78 L70 93Z" fill="${l}"/>`}`),
  dog:"",bear:sides(k=>`<circle cx="48" cy="92" r="21" fill="${c}" stroke="${d}" stroke-width="5"/>${ear===k?"":`<circle cx="46" cy="91" r="10" fill="${l}"/>`}`),
  pig:both(`<path d="M42 114 L32 72 Q62 68 84 92Z" fill="${d}" stroke="${d}" stroke-width="5" stroke-linejoin="round"/>`),
  chick:`<path d="M100 90 Q86 66 70 72 M100 90 Q100 60 92 50 M100 90 Q112 62 126 66" fill="none" stroke="${d}" stroke-width="9" stroke-linecap="round"/>`,rabbit:sides(k=>`<g transform="rotate(-13 62 60)"><ellipse cx="60" cy="54" rx="18" ry="47" fill="${c}" stroke="${d}" stroke-width="5"/>${ear===k?"":`<ellipse cx="60" cy="56" rx="8" ry="32" fill="${l}"/>`}</g>`)}[a];
 const face={
  cat:`<ellipse cx="100" cy="164" rx="27" ry="17" fill="${l}"/><path d="M92 153 H108 L100 162Z" fill="${N}" stroke="${N}" stroke-width="3" stroke-linejoin="round"/><path d="M86 168 Q93 176 100 167 Q107 176 114 168" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`+sides(k=>bit===k?"":`<g stroke="${N}" stroke-width="4" stroke-linecap="round"><path d="M60 158 L24 150"/><path d="M60 168 L26 172"/></g>`),
  bear:`<ellipse cx="100" cy="166" rx="31" ry="23" fill="${l}"/>${bit?"":`<path d="M85 150 Q100 142 115 150 Q112 163 100 164 Q88 163 85 150Z" fill="${N}"/>`}<path d="M100 162 V172 M87 174 Q93 181 100 172 Q107 181 113 174" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
  pig:`<ellipse cx="100" cy="163" rx="30" ry="20" fill="${l}" stroke="${d}" stroke-width="4"/>${bit?"":`<g fill="${N}"><ellipse cx="90" cy="163" rx="5" ry="8"/><ellipse cx="110" cy="163" rx="5" ry="8"/></g>`}<path d="M89 188 Q100 195 111 188" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
  chick:sides(k=>bit===k?"":`<ellipse cx="52" cy="162" rx="11" ry="8" fill="${l}"/>`)+`<path d="M78 157 Q100 141 122 157 Q100 184 78 157Z" fill="#FF9A1F" stroke="${N}" stroke-width="4" stroke-linejoin="round"/><path d="M80 158 Q100 165 120 158" fill="none" stroke="${N}" stroke-width="3.5"/>`,
  dog:both(`<path d="M58 92 Q24 80 17 124 Q12 172 36 174 Q54 170 53 128Z" fill="${d}"/>`)+`<ellipse cx="100" cy="165" rx="34" ry="24" fill="${l}"/>${bit?"":`<ellipse cx="100" cy="152" rx="14" ry="10" fill="${N}"/>`}<path d="M100 160 V170 M84 170 Q92 180 100 170 Q108 180 116 170" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
  rabbit:`<ellipse cx="89" cy="164" rx="15" ry="12" fill="${l}"/><ellipse cx="111" cy="164" rx="15" ry="12" fill="${l}"/>${bit?"":`<rect x="90" y="170" width="20" height="17" rx="4" fill="#fff" stroke="${N}" stroke-width="3"/><path d="M100 171 V186" stroke="${N}" stroke-width="3"/>`}<path d="M93 154 H107 L100 162Z" fill="${N}" stroke="${N}" stroke-width="3" stroke-linejoin="round"/>`}[a];
 return `<path d="M44 232 Q46 186 100 186 Q154 186 156 232Z" fill="${c}" stroke="${d}" stroke-width="5"/>${ears}<ellipse cx="100" cy="142" rx="65" ry="57" fill="${c}" stroke="${d}" stroke-width="5"/>${face}
 ${sides(k=>wink===k?`<path d="M63 138 Q74 127 85 138" fill="none" stroke="${N}" stroke-width="5" stroke-linecap="round"/>`:`<ellipse cx="74" cy="134" rx="8" ry="10" fill="${N}"/><circle cx="71" cy="130" r="3" fill="#fff"/>`)}
 ${glasses?`<g fill="#fff" fill-opacity=".45" stroke="${N}" stroke-width="7"><circle cx="73" cy="134" r="21"/><circle cx="127" cy="134" r="21"/><path d="M94 131 Q100 126 106 131 M52 130 L38 124 M148 130 L162 124" fill="none" stroke-linecap="round"/></g>`:""}
 ${bow?`<path d="M100 203 L62 184 Q54 203 62 222Z M100 203 L138 184 Q146 203 138 222Z" fill="${N}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="100" cy="203" r="10" fill="${knot?"#fff":N}" stroke="#fff" stroke-width="4"/>`:""}
 ${hat?`<g transform="rotate(-4 100 90)"><rect x="71" y="34" width="58" height="58" rx="8" fill="${N}"/>${band?"":`<rect x="71" y="70" width="58" height="12" fill="#fff"/>`}<rect x="54" y="82" width="92" height="13" rx="6.5" fill="${N}"/></g>`:""}`}
const safe=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const describe=pic=>pic.text||(pic.fruit?`${FRUITS[pic.fruit]} ${pic.spots.length} ลูก`:pic.arrows?`ลูกศร ${pic.arrows.map(w=>WAY_NAMES[w]).join(" ")}`:pic.pixels?`ภาพจุด ${pic.pixels.join("")}`
 :pic.cells.map(c=>ANIMALS[c.animal]+COLORS[c.color]+(c.hat?" ใส่หมวก":"")+(c.glasses?" ใส่แว่น":"")+(c.bow?" ผูกโบว์":"")).join(", "));
function drawPic(pic){
 if(pic.text)return `<rect x="6" y="64" width="188" height="100" rx="16" fill="#121B3A"/><text class="mono" x="${pic.x}" y="123">${safe(pic.text)}</text>`;
 if(pic.fruit)return pic.spots.map(i=>`<g transform="translate(${spotAt(i).join(" ")})">${FRUIT[pic.fruit]}</g>`).join("");
 if(pic.arrows)return pic.arrows.map((w,i)=>{const [x,y,r]=arrowAt(i,pic.arrows.length);return `<g transform="translate(${x} ${y}) rotate(${90*w}) scale(${r/46})"><path d="M0 34 V-24 M-22 -6 L0 -30 L22 -6" fill="none" stroke="${FUR[pic.hue][1]}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></g>`}).join("");
 if(pic.pixels)return pic.pixels.map((on,i)=>{const [x,y]=pixelAt(i);return `<rect x="${x-16.5}" y="${y-16.5}" width="33" height="33" rx="6" fill="${on?FUR[pic.hue][0]:"#E6EAF4"}"/>`}).join("");
 return pic.cells.length===1?animal(pic.cells[0]):pic.cells.map((c,i)=>{const [x,y,w,h]=cellBox(i,pic.cells.length);return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 200 228">${animal(c)}</svg>`}).join("")}
// โค้ดใช้กรอบเหลืองพอดีตัวอักษร วงใหญ่จะทับตัวข้าง ๆ จนอ่านไม่ออก
const drawBox=([x,y,rx,ry])=>`<rect x="${x-rx}" y="${y-ry}" width="${2*rx}" height="${2*ry}" rx="6" fill="none" stroke="#FFC61A" stroke-width="3.5"/>`;
const drawRing=([x,y,rx,ry])=>`<g fill="none"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" stroke="#fff" stroke-width="11"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" stroke="#121B3A" stroke-width="5"/></g>`;
// วงที่มีค่าที่ห้าเป็นแว่นขยาย ส่องจุดนั้นของภาพ
let lenses=0;
const drawLens=(pic,[cx,cy,r,,[x,y]])=>{const id=`lens${lenses++}`;return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><g clip-path="url(#${id})"><rect x="${cx-r}" y="${cy-r}" width="${2*r}" height="${2*r}" fill="#fff"/><g transform="translate(${cx} ${cy}) scale(2.8) translate(${-x} ${-y})">${drawPic(pic)}</g></g>`};
// mark = เครื่องหมายถูกหรือผิด แตะผิดวางตรงที่แตะ แตะถูกวางที่ขอบวง จะได้ไม่บังจุดที่ผิด
const drawMark=m=>m?`<g transform="translate(${m.x} ${m.y}) scale(${m.k||1})"><circle r="15" fill="${m.ok?"#0F7B4F":"#C52E24"}" stroke="#fff" stroke-width="4"/><path d="${m.ok?"M-7 0 L-2 6 L8 -6":"M-6 -6 L6 6 M6 -6 L-6 6"}" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g>`:"";
// กรอบของโค้ดแคบกว่าเครื่องหมาย จึงยกขึ้นเหนือตัวอักษร
const atEdge=(rings,{x,y})=>{const far=([cx,cy])=>Math.hypot(cx-x,cy-y),[cx,cy,rx,ry]=[...rings].sort((a,b)=>far(a)-far(b))[0];return {x:Math.min(185,cx+rx*.75),y:Math.max(15,cy-ry*(rx<20?1.3:.75)),k:rx<35?.7:1}};
const cardSVG=(pic,ring=[],mark=null)=>`<svg viewBox="0 0 200 228" role="img" aria-label="${safe(describe(pic))}">${drawPic(pic)}${ring.map(r=>pic.text?drawBox(r):(r[4]?drawLens(pic,r):"")+drawRing(r)).join("")}${drawMark(mark)}</svg>`;
const cardHTML=(inner,tag="",stamp="",cls="")=>`<div class="card ${cls}">${inner}${tag?`<span class="tag">${tag}</span>`:""}${stamp}</div>`;
const STAMP={true:'<span class="stamp yes">บั๊กอยู่ตรงนี้</span>',false:'<span class="stamp no">เหมือนกัน ไม่มีบั๊ก</span>'};

// ---------- หน้าปก ----------
// สองใบที่ต่างกันกับขบวนตัวละคร ให้เห็นทั้งวิธีเล่นและสกินตั้งแต่ยังไม่กดเข้า
const FINGER='<svg class="finger" viewBox="0 0 60 76"><path d="M22 6 a7 7 0 0 1 14 0 V32 L52 36 Q58 38 57 46 L53 68 Q52 74 46 74 H26 Q21 74 18 69 L5 48 Q2 42 7 39 Q12 37 16 42 L22 49Z" fill="#fff" stroke="#121B3A" stroke-width="4" stroke-linejoin="round"/></svg>';
const coverPic={cells:[{animal:"cat",color:"blue",hat:1,glasses:0,bow:1}]}, coverBug=wearBug(coverPic.cells,0,"hat");
$("coverCards").innerHTML=cardHTML(cardSVG(coverPic),"ต้นฉบับ")+cardHTML(cardSVG(coverBug.pic,coverBug.ring)+FINGER,"ใบที่ได้");
$("coverRow").innerHTML=[12,1,0,10,14].map((s,i)=>skinSVG(s,i===2?"party":"happy")).join("");

// ---------- เสียง (เสียงเฮชุดเดียวกับเกมแก้ว) ----------
let audio=null,noise=null,fx=null;
function withAudio(fn){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio=audio||new AC();audio.state==="running"?fn(audio):audio.resume().then(()=>fn(audio),()=>{})}
// ตั้งค่าตามเวลา: points = [[วินาทีนับจาก t, ค่า], ...]
function shape(param,t,points){points.forEach(([at,v],i)=>param[i?"linearRampToValueAtTime":"setValueAtTime"](v,t+at))}
function note(freq,at,length,level,type="triangle",to=freq){withAudio(ctx=>{const t=ctx.currentTime+at,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;
 osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(to,t+length);shape(gain.gain,t,[[0,0],[.008,level],[length*.4,level*.5],[length,0]]);
 osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+length+.02)})}
const playClick=()=>note(900,0,.09,.3,"sine",420);
const playTick=()=>note(660,0,.08,.16);
const playRight=()=>{note(784,0,.12,.2);note(1175,.09,.22,.2)};
const playWrong=()=>note(170,0,.3,.22,"sawtooth",110);
const playLevel=()=>[523,659,784].forEach((f,i)=>note(f,i*.09,.16,.18));
function makeFilter(ctx,type,freq,q){const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;return f}
function makeNoise(ctx,t,length){
 if(!noise){noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 const src=ctx.createBufferSource();src.buffer=noise;src.loop=true;src.start(t,Math.random()*.9);src.stop(t+length);return src}
function cheer(ctx,out,t){
 [{size:1.2,level:1.4,pitches:[390,440,495,560]},{size:1,level:1.55,pitches:[190,235,290,330]}].forEach(({size,level,pitches})=>{
  const mouth=ctx.createGain();
  [[330,640,6,1],[2350,2050,9,1.8],[3000,2800,10,.9]].forEach(([from,to,q,amount])=>{const f=makeFilter(ctx,"bandpass",from*size,q),g=ctx.createGain();
   shape(f.frequency,t,[[0,from*size],[.07,from*size],[.2,to*size]]);g.gain.value=amount*level;mouth.connect(f).connect(g).connect(out)});
  pitches.forEach(pitch=>{const at=t+Math.random()*.07,length=.85+Math.random()*.4,osc=ctx.createOscillator(),gain=ctx.createGain(),rough=ctx.createGain();
   osc.type="sawtooth";shape(osc.frequency,at,[[0,pitch*.8],[.2,pitch*1.2],[length*.6,pitch*1.15],[length,pitch*.75]]);
   rough.gain.value=900;makeNoise(ctx,at,length).connect(makeFilter(ctx,"lowpass",45,.7)).connect(rough).connect(osc.detune);
   shape(gain.gain,at,[[0,0],[.06,.22],[length*.6,.18],[length,0]]);osc.connect(gain).connect(mouth);osc.start(at);osc.stop(at+length)})});
 [[1000,.26],[2300,.14]].forEach(([freq,peak])=>{const gain=ctx.createGain();shape(gain.gain,t,[[0,0],[.18,peak],[.8,peak*.7],[1.9,0]]);
  makeNoise(ctx,t,1.9).connect(makeFilter(ctx,"bandpass",freq,1.2)).connect(gain).connect(out)});
 for(let i=0;i<26;i++){const at=t+.25+Math.random()*1.4,gain=ctx.createGain(),peak=(.25+Math.random()*.25)*(1-(at-t)/2.2);
  shape(gain.gain,at,[[0,0],[.002,peak],[.012,peak*.35],[.05,0]]);makeNoise(ctx,at,.06).connect(makeFilter(ctx,"bandpass",1000+Math.random()*1000,1.5)).connect(gain).connect(out)}}
function playCheer(){withAudio(ctx=>{fx=ctx.createGain();fx.connect(ctx.destination);cheer(ctx,fx,ctx.currentTime+.02)})}
function stopFx(){if(!fx)return;const old=fx;fx=null;old.gain.setTargetAtTime(0,audio.currentTime,.03);setTimeout(()=>old.disconnect(),250)}
document.addEventListener("click",e=>{if(e.target.closest(".btn"))playClick()});

const playTap=()=>note(587,0,.12,.32);

// ---------- จังหวะเวลา: เริ่มรอบใหม่เมื่อไร รอบเก่าหยุดทันที ----------
let run=0; const STOP=Symbol();
const wait=(t,ms)=>new Promise(r=>setTimeout(r,ms)).then(()=>{if(t!==run)throw STOP});
// สลับไปแอปอื่นหรือล็อกจอ เกมหยุดรอก่อนขึ้นใบถัดไป
const onScreen=()=>document.hidden?new Promise(r=>document.addEventListener("visibilitychange",r,{once:true})):null;
const begin=fn=>{const t=++run;fn(t).catch(e=>{if(e!==STOP)throw e})};
const stop=()=>{run++;open=null;stopFx();quitRoom()};

// ---------- ความจำในเครื่อง (บางเบราว์เซอร์ปิดไว้ เกมต้องเล่นได้อยู่ดี) ----------
const memory={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const newId=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");
let device=memory.get("bug-game-device");if(!/^[0-9a-f]{32}$/.test(device||""))memory.set("bug-game-device",device=newId());

// ---------- เพลงคลอเบา ๆ ----------
// เล่นจากโน้ตข้างล่าง ไม่มีไฟล์เสียง: 8 ห้อง ห้องละ 8 จังหวะ ตัวเลขคือโน้ต MIDI (60 = โดกลาง) 0 = เว้น อยากให้ดังหรือเบากว่านี้ปรับที่ LOUD
const LOUD=1, BEAT=.29;
const CHORDS=[[48,60,64,67],[45,60,64,69],[41,60,65,69],[43,59,62,67],[48,60,64,67],[40,59,64,67],[41,60,65,69],[43,59,62,65]];   // เบส แล้วตามด้วยคอร์ดสามเสียง
const TUNE=[[76,0,79,0,81,79,76,0],[72,0,76,0,79,76,72,0],[69,0,72,0,77,76,72,0],[74,0,71,0,74,76,79,0],[84,0,79,0,76,79,84,0],[83,0,79,0,76,0,79,0],[81,79,77,0,72,0,77,0],[79,0,77,74,71,0,74,0]];
let musicOn=memory.get("bug-game-music")!=="off", bus=null, musicTimer=0, musicAt=0, musicStep=0;
function tone(ctx,n,t,length,level,type){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.value=440*2**((n-69)/12);
 shape(gain.gain,t,[[0,0],[.025,level],[length*.5,level*.45],[length,0]]);osc.connect(gain).connect(bus);osc.start(t);osc.stop(t+length+.02)}
// วนสี่เที่ยวไม่เหมือนกัน เที่ยวที่สองไม่มีทำนอง เที่ยวที่สามทำนองต่ำลง ฟังนาน ๆ จะได้ไม่เบื่อ
function playStep(ctx,step,t){const bar=(step>>3)%8,beat=step%8,verse=(step>>6)%4,[root,...chord]=CHORDS[bar],n=TUNE[bar][beat];
 if(!beat)chord.forEach(c=>tone(ctx,c,t,8*BEAT,.02,"sine"));
 if(beat%4===0)tone(ctx,root,t,3*BEAT,.055,"triangle");
 if(beat%2)tone(ctx,chord[(step>>1)%3]+12,t,1.5*BEAT,.014,"triangle");
 if(n&&verse!==1)tone(ctx,verse===2?n-12:n,t,2*BEAT,.042,"triangle")}
function pumpMusic(){if(audio.state!=="running")return;const now=audio.currentTime;if(musicAt<now)musicAt=now+.1;for(;musicAt<now+1.3;musicAt+=BEAT)playStep(audio,musicStep++,musicAt)}
function startMusic(){if(!musicOn||musicTimer||document.hidden)return;
 withAudio(ctx=>{if(!musicOn||musicTimer||document.hidden)return;
  bus=ctx.createGain();shape(bus.gain,ctx.currentTime,[[0,0],[2,LOUD]]);bus.connect(makeFilter(ctx,"lowpass",2400,.5)).connect(ctx.destination);
  musicAt=0;musicStep-=musicStep%8;musicTimer=setInterval(pumpMusic,400);pumpMusic()})}
function stopMusic(){clearInterval(musicTimer);musicTimer=0;if(!bus)return;const old=bus,now=audio.currentTime;bus=null;old.gain.cancelScheduledValues(now);old.gain.setTargetAtTime(0,now,.06);setTimeout(()=>old.disconnect(),400)}
const musicButtons=document.querySelectorAll(".music");
function paintMusic(){for(const b of musicButtons){b.classList.toggle("off",!musicOn);b.title=musicOn?"ปิดเพลง":"เปิดเพลง";b.setAttribute("aria-label",b.title)}}
for(const b of musicButtons){b.innerHTML='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/><path class="slash" d="M3 3l18 18"/></svg>';
 b.onclick=()=>{musicOn=!musicOn;memory.set("bug-game-music",musicOn?"on":"off");paintMusic();musicOn?startMusic():stopMusic()}}
paintMusic();
// เบราว์เซอร์ให้มีเสียงได้หลังแตะหน้าจอครั้งแรก และสลับไปแอปอื่นเพลงต้องหยุด
document.addEventListener("click",startMusic);
document.addEventListener("visibilitychange",()=>document.hidden?stopMusic():audio&&startMusic());

// ---------- ส่งคะแนนเข้าหลังบ้าน ----------
const ONLINE=location.protocol.startsWith("http"), SAVED="bug-game-unsent";
let me={name:"",skin:0}, game=null, score=0, rights=0;
const unsent={get(){try{return JSON.parse(memory.get(SAVED))||[]}catch{return []}},set(a){memory.set(SAVED,JSON.stringify(a.slice(-20)))}};
const post=(path,body)=>fetch(path,{method:"POST",keepalive:true,headers:{"Content-Type":"application/json","X-Device":device},body:JSON.stringify(body)});
const send=body=>globalThis.scoreCloud?scoreCloud.report(body):post("/api/game",body);
function report(status){if(!game)return;
 const body={key:game.key,status,name:me.name,skin:me.skin,card:game.card,score,right:rights};
 if(status!=="playing")game=null;
 if(!ONLINE)return;
 // ผลที่จบแล้วเก็บไว้ในเครื่องก่อน ส่งไม่ถึงเมื่อไรจะลองใหม่เอง
 if(status==="done"){unsent.set([...unsent.get(),body]);flush(body.key)}
 else send(body).catch(()=>{})}
let flushing=false;
async function flush(key){if(flushing||!ONLINE)return;flushing=true;
 try{for(const body of unsent.get()){const res=await send(body);if(res.status===429||res.status>=500)break;
  unsent.set(unsent.get().filter(x=>x.key!==body.key))}}catch{}
 flushing=false;loadBoard()}
setInterval(()=>{if(unsent.get().length)flush()},4000);
addEventListener("pagehide",()=>{report("left");quitRoom()});
addEventListener("pageshow",e=>{if(e.persisted&&(screen==="play"||screen==="wait")){stop();show("cover")}});   // กดย้อนกลับมา เกมเดิมจบไปแล้ว
// ---------- ตารางอันดับในหน้าจบเกม ----------
// คนอื่นอาจยังเล่นอยู่ จึงถามใหม่ทุก 2 วินาทีเฉพาะตอนเปิดหน้านี้
let lastKey="", boardShown="", boardAll=false, boardNext=0;   // คนเยอะหรือเล่นจบกันหมดแล้ว ถามอันดับห่างขึ้น จะได้ไม่เปลืองเน็ตและโควตาฐานข้อมูล
async function loadBoard(){if(screen!=="end"||!ONLINE||document.hidden||Date.now()<boardNext)return;const key=lastKey;
 if(unsent.get().some(x=>x.key===key)){$("rank").textContent="ยังส่งคะแนนไม่ได้ เปิดหน้านี้ไว้สักครู่";return}
 try{const res=await(globalThis.scoreCloud?scoreCloud.board(key):fetch(`/api/game/board?key=${key}`,{headers:{"X-Device":device}}));if(!res.ok||key!==lastKey||screen!=="end")return;const b=await res.json();boardNext=Date.now()+(!b.players.some(p=>p.status==="playing")?15000:b.players.length>15?5000:0);drawBoard(b)}catch{}}
setInterval(loadBoard,2000);
function drawBoard({round,players}){const text=JSON.stringify([round,players]);if(text===boardShown)return;boardShown=text;
 // รายชื่อเรียงมาแล้ว อันดับไม่ซ้ำกันแม้คะแนนเท่ากัน
 const place=p=>1+players.indexOf(p),mine=players.find(p=>p.me),busy=players.filter(p=>p.status==="playing").length;
 $("rank").textContent=players.length>1?`อันดับ ${place(mine)} จาก ${players.length} คน`:"คุณเป็นคนแรกของกลุ่มนี้";
 $("boardTitle").textContent=`อันดับกลุ่มที่ ${round}`;
 $("boardNote").textContent=busy?`ยังเล่นอยู่ ${busy} คน อันดับอาจเปลี่ยน`:mine.score>score?"นับคะแนนครั้งที่ดีที่สุดของแต่ละคน":"";
 $("board").replaceChildren(...players.map(p=>{const li=document.createElement("li");li.className=(p.me?"mine ":"")+(place(p)===1&&p.score>0?"first":"");
  li.innerHTML=`<i></i>${skinSVG(p.skin,place(p)===1&&p.score>0?"party":"happy",true)}<span></span><b></b>`;
  li.querySelector("i").textContent=place(p);li.querySelector("b").textContent=p.score;const who=li.querySelector("span");who.textContent=p.name;   // ชื่อที่คนอื่นตั้งใส่เป็นข้อความเสมอ
  const tag=p.status==="playing"?`กำลังเล่นด่าน ${Math.min(LEVELS.length,Math.floor(p.card/CARDS)+1)}`:p.status==="left"?"เล่นไม่จบ":p.me?"คุณ":"";
  if(tag){const s=document.createElement("small");s.textContent=tag;who.append(s)}return li}));
 boardFold(players.length);$("boardBox").hidden=false}
// คนเยอะโชว์ 10 อันดับแรกกับตัวเองก่อน ปุ่มเล่นอีกรอบจะได้ไม่อยู่ไกล
function boardFold(n){$("board").className=n>12&&!boardAll?"short":"";$("boardMore").hidden=n<=12;$("boardMore").textContent=boardAll?"ย่ออันดับ":`ดูอันดับทั้งหมด ${n} คน`}

// ---------- เปลี่ยนหน้า ----------
let screen="cover", open=null;
function show(name){screen=name;$("cover").classList.toggle("away",name!=="cover");$("cover").inert=name!=="cover";$("game").inert=name==="cover";
 for(const id of ["setup","how","wait","play","end"])$(id).hidden=id!==name;
 $("game").dataset.screen=name;if(name!=="cover")scrollTo(0,0)}
function home(){stop();setScene(0);show("cover")}
function leave(){report("left");home()}

// ---------- ตั้งชื่อและเลือกสกิน ----------
$("skins").innerHTML=SKINS.map((s,i)=>`<label class="skin"><input type="radio" name="skin" value="${i}" aria-label="${s.name}">${skinSVG(i,"idle",true)}</label>`).join("");
function chooseSkin(i,face="happy"){me.skin=i;$("skins").querySelectorAll("input")[i].checked=true;$("preview").innerHTML=skinSVG(i,face);$("skinName").textContent=SKINS[i].name}
$("skins").addEventListener("change",e=>{playTap();chooseSkin(Number(e.target.value))});
function setup(){stop();setScene(0);show("setup");$("nameError").hidden=true;
 const saved=memory.get("bug-game-skin");chooseSkin(saved!==null&&SKINS[saved]?Number(saved):Math.floor(Math.random()*SKINS.length),"idle");$("nickname").value=memory.get("bug-game-name")||""}
$("setupForm").addEventListener("submit",e=>{e.preventDefault();const name=$("nickname").value.replace(/\s+/g," ").trim();
 $("nameError").hidden=!!name;if(!name){$("nickname").focus();return}
 me.name=name;memory.set("bug-game-name",name);memory.set("bug-game-skin",me.skin);$("nickname").blur();how()});

// ---------- วิธีเล่น ----------
function how(){stop();show("how");const cells=[{animal:"rabbit",color:"yellow",hat:0,glasses:1}],card=pic=>cardHTML(cardSVG(pic));
 const bug=wearBug(cells,0,"hat");$("howBug").innerHTML=card({cells})+cardHTML(cardSVG(bug.pic,bug.ring)+FINGER);$("howSame").innerHTML=card({cells})+card({cells});$("go").focus({preventScroll:true})}

// ---------- ห้องรอ: ทีมงานกดเริ่มจากหลังบ้าน เกมจึงเริ่มพร้อมกันทุกเครื่อง ปุ่มพร้อมบอกให้ทีมงานเห็นว่าใครพร้อมแล้ว ----------
// ใครปิดหน้าหรือล็อกจอไปเกิน 12 วินาทีจะหลุดจากห้องเอง
let seat=null, seated=[], seatsShown="", facesShown=[];
const roomSend=(what,body)=>globalThis.scoreCloud?scoreCloud[what](body):post("/api/game/"+what,body);
function quitRoom(){if(!seat)return;const {key}=seat;seat=null;roomSend("leave",{key}).catch(()=>{})}
function enterRoom(){if(!ONLINE)return startGame();
 stop();setScene(0);show("wait");seat={key:newId(),ready:false};$("count").hidden=true;seatsShown="";facesShown=[];
 drawRoom([{name:me.name,skin:me.skin,ready:false,me:true}]);begin(waiting)}
async function waiting(t){const mine=seat;let fails=0;
 for(;;){await onScreen();if(t!==run)throw STOP;
  let r=null;try{const res=await roomSend("room",{key:mine.key,name:me.name,skin:me.skin,ready:mine.ready});if(res.ok)r=await res.json()}catch{}
  if(t!==run){roomSend("leave",{key:mine.key}).catch(()=>{});throw STOP}   // กดออกระหว่างส่ง ต้องลบที่นั่งซ้ำอีกครั้ง
  if(r&&r.startIn!==null){drawRoom(r.players);await countdown(t,performance.now()+r.startIn);return startGame()}
  if(r){fails=0;drawRoom(r.players)}else if(++fails>1)drawRoom(null);
  await wait(t,seated.length>15?1500:1000)}}   // คนเยอะถามห่างขึ้น ยังทันนับถอยหลัง 5 วินาที
async function countdown(t,at){$("count").hidden=false;
 for(let left;(left=at-performance.now())>0;){$("countNumber").textContent=Math.ceil(left/1000);playTick();await wait(t,left%1000||1000)}}
function drawRoom(players){const lost=!players;if(players)seated=players;const n=seated.length,ok=seated.filter(p=>p.ready).length,ready=seat.ready;
 $("ready").setAttribute("aria-pressed",ready);$("ready").textContent=ready?"พร้อมแล้ว แตะเพื่อยกเลิก":"พร้อม!";$("solo").hidden=!lost;
 const note=lost?"เชื่อมต่อไม่ได้ กำลังลองใหม่":`ในห้อง ${n} คน พร้อมแล้ว ${ok} คน`;if($("waitNote").textContent!==note)$("waitNote").textContent=note;
 const text=JSON.stringify(seated);if(text===seatsShown)return;seatsShown=text;
 const face=p=>p.skin+p.name,before=facesShown;facesShown=seated.map(face);   // ขยับเฉพาะคนที่เพิ่งเข้ามา
 $("seats").className=n>12?"many crowd":n>4?"many":"";
 const row=n>12?[...seated].sort((a,b)=>b.me-a.me):seated;   // คนเยอะต้องเลื่อนดู เอาตัวเองขึ้นก่อน
 $("seats").replaceChildren(...row.map(p=>{const li=document.createElement("li");li.className=(p.ready?"ok ":"")+(p.me?"mine ":"")+(before.includes(face(p))?"":"new");
  li.innerHTML=`${skinSVG(p.skin,p.ready?"happy":"idle",true)}<b></b><small></small>`;
  li.querySelector("b").textContent=p.name;li.querySelector("small").textContent=p.me?(p.ready?"คุณพร้อมแล้ว":"คุณยังไม่กด"):p.ready?"พร้อมแล้ว":"ยังไม่กดพร้อม";return li}))}
function toggleReady(){if(!seat)return;seat.ready=!seat.ready;playTap();drawRoom(seated.map(p=>p.me?{...p,ready:seat.ready}:p))}

// ---------- เล่น ----------
let stages=[];
function mood(face,note="",cls=""){$("avatar").innerHTML=skinSVG(me.skin,face);$("me").className=cls;$("score").textContent=score;$("note").textContent=note}
const drawOriginal=(pic,ring,mark,cls)=>$("original").innerHTML=cardHTML(cardSVG(pic,ring,mark),"ต้นฉบับ","",cls);
const drawCard=(inner,stamp,cls)=>$("card").innerHTML=cardHTML(inner,"ใบที่ได้",stamp,cls);
const back=text=>`<b>${text}</b>`;
function timer(ms){const bar=$("time");bar.getAnimations().forEach(a=>a.cancel());if(ms)bar.animate([{transform:"scaleX(1)"},{transform:"scaleX(0)"}],{duration:ms,fill:"forwards"})}
function startGame(){stop();score=0;rights=0;const counts=bugCounts();
 const used=new Set();stages=LEVELS.map((L,i)=>makeDeck(L,counts[i],used));remember();
 show("play");$("myName").textContent=me.name;mood("idle");game={key:lastKey=newId(),card:0};$("rank").textContent="";report("playing");begin(play)}
// โชว์ต้นฉบับพร้อมนับถอยหลังบนใบที่ได้
async function memorise(t,pic){drawOriginal(pic);mood("idle","ดูต้นฉบับให้ดี");timer(0);
 for(let left=READ;left>0;left--){drawCard(back(left),"","back");if(left<READ)playTick();await wait(t,1000)}}
async function play(t){
 for(let n=0;n<LEVELS.length;n++){const L=LEVELS[n],deck=stages[n];
  setScene(Math.floor(n/2));$("level").textContent=`ด่าน ${n+1} จาก ${LEVELS.length}`;$("name").textContent=L.name;$("hint").textContent=L.hint;$("dots").innerHTML="<i></i>".repeat(CARDS);
  $("info").getAnimations().forEach(a=>a.cancel());if(!calm.matches)$("info").animate([{transform:"scale(.94)",opacity:.3},{transform:"none",opacity:1}],{duration:320,easing:"cubic-bezier(.3,1.5,.5,1)"});
  playLevel();$("live").textContent=`ด่าน ${n+1} ${L.name} ต้นฉบับคือ ${describe(deck[0].base)}`;
  await memorise(t,deck[0].base);
  for(let i=0;i<deck.length;i++){const {base}=deck[i];
   if(i){await onScreen();drawOriginal(base,[],null,"flip")}
   mood("idle");await onScreen();if(t!==run)throw STOP;await turn(t,deck[i],L.time,L.reveal);$("dots").children[i].className="done";
   drawOriginal(base);drawCard("","","back");await wait(t,220)}}
 finish()}
async function turn(t,card,time,reveal=REVEAL){
 drawCard(cardSVG(card.pic),"","flip");timer(time);
 const tap=await new Promise(done=>{const from=performance.now();open=spot=>done({...spot,at:performance.now()-from});setTimeout(()=>done(null),time)});
 if(t!==run)throw STOP;
 open=null;timer(0);
 const r=judge(card,tap,time),ring=card.bug?card.ring:[],mark=side=>tap&&tap.side===side?{...(r.right?atEdge(ring,tap):tap),ok:r.right}:null;score=Math.max(0,score+r.add);rights+=r.right;
 drawOriginal(card.base,ring,mark("original"));drawCard(cardSVG(card.pic,ring,mark("card")),STAMP[card.bug]);
 mood(r.face,r.note,r.right?"good":"wrong");
 game.card++;report("playing");
 if(r.right)playRight();else{playWrong();if(navigator.vibrate)navigator.vibrate(120)}
 $("live").textContent=`${describe(card.pic)} ${card.bug?"มีบั๊ก":"เหมือนต้นฉบับ"} ${r.note}`;
 await wait(t,tap||card.bug?reveal:REVEAL_SAME)}
// แตะได้ทั้งบนต้นฉบับและใบที่ได้ แปลงตำแหน่งนิ้วเป็นหน่วยของภาพ (200 x 228)
function tapAt(e){if(!open)return;const side=e.target.closest("#original,#card"),box=side&&side.querySelector(".card:not(.back)");if(!box)return;
 e.preventDefault();const b=box.getBoundingClientRect(),done=open;open=null;playTap();
 done({side:side.id,x:Math.max(0,Math.min(200,(e.clientX-b.left)/b.width*200)),y:Math.max(0,Math.min(228,(e.clientY-b.top)/b.height*228))})}

// กระดาษสีโปรยตอนจบเกม
function confetti(){if(calm.matches)return;const box=document.createElement("div");box.id="confetti";for(let i=0;i<44;i++){const p=document.createElement("i");p.style.left=100*Math.random()+"%";p.style.background=pick(["#FFC61A","#FF7A8A","#5CD0FF","#7DF0B8","#C48BF0","#fff"]);p.style.animationDelay=1.1*Math.random()+"s";p.style.animationDuration=2.2+1.8*Math.random()+"s";box.append(p)}document.body.append(box);setTimeout(()=>box.remove(),5400)}
function finish(){const total=LEVELS.length*CARDS;show("end");boardShown="";boardAll=false;boardNext=0;$("boardBox").hidden=true;report("done");playCheer();confetti();
 $("endRobot").innerHTML=skinSVG(me.skin,"party");$("endName").textContent=me.name;$("endScore").textContent=score;$("endRight").textContent=`ตอบถูก ${rights} จาก ${total} ใบ`;
 $("code").innerHTML=stages.map((deck,n)=>{const [bad,good]=deck.find(c=>c.bug).fix;return `<li><p>${LEVELS[n].name}</p><code lang="en"><del>${safe(bad)}</del><ins>${safe(good)}</ins></code></li>`}).join("");
 $("endScore").focus({preventScroll:true})}

const calm=matchMedia("(prefers-reduced-motion: reduce)");
$("enter").onclick=setup;$("go").onclick=enterRoom;$("again").onclick=enterRoom;$("change").onclick=setup;$("leave").onclick=leave;$("home").onclick=home;
$("boardMore").onclick=()=>{boardAll=!boardAll;boardFold($("board").children.length)};
$("ready").onclick=toggleReady;$("solo").onclick=startGame;$("quit").onclick=home;
$("duo").addEventListener("pointerdown",tapAt);$("duo").addEventListener("contextmenu",e=>e.preventDefault());
show("cover");flush();
