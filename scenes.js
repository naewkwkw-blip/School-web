// ฉากหลังของเกม 5 ฉาก ฉากละ 2 ด่าน สีฟ้าของแต่ละฉากอยู่ใน game.css (.scene)
// พื้นล่างวาดในกรอบ 1600 x 360 มือถือเห็นเฉพาะช่วงกลาง (x ราว 520 ถึง 1080) ของเด่นจึงอยู่ตรงนั้น
// สุ่มแบบได้ผลเดิมทุกครั้ง ดาวจะได้ไม่ย้ายที่ทุกครั้งที่เปิดหน้า
let seed = 7;
const rnd = (a, b) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const float = (cls, box, art) => `<svg class="${cls}" viewBox="${box}">${art}</svg>`;
const ground = art => `<svg class="ground" viewBox="0 0 1600 360" preserveAspectRatio="xMidYMax slice">${art}</svg>`;

const cloud = '<g fill="#fff"><circle cx="50" cy="52" r="28"/><circle cx="88" cy="38" r="36"/><circle cx="130" cy="50" r="30"/><rect x="24" y="48" width="134" height="32" rx="16"/></g>';
const tree = (x, y, k, c = '#1F7F45') => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-6" y="-30" width="12" height="34" rx="4" fill="#7A5230"/><circle cy="-62" r="36" fill="${c}"/><circle cx="-24" cy="-44" r="24" fill="${c}"/><circle cx="24" cy="-44" r="24" fill="${c}"/><circle cx="-10" cy="-72" r="12" fill="#fff" opacity=".14"/></g>`;
const flower = (x, y, c) => `<g transform="translate(${x} ${y})"><path d="M0 0 V16" stroke="#1B6B38" stroke-width="3"/><g fill="${c}"><circle cx="-5" r="5"/><circle cx="5" r="5"/><circle cy="-5" r="5"/><circle cy="5" r="5"/></g><circle r="3.5" fill="#FFE066"/></g>`;
const meadow = float('sun', '0 0 200 200', '<circle cx="100" cy="100" r="98" fill="#FFF3B0" opacity=".22"/><circle cx="100" cy="100" r="74" fill="#FFF3B0" opacity=".35"/><circle cx="100" cy="100" r="50" fill="#FFE066"/>')
  + float('cloud a', '0 0 180 90', cloud) + float('cloud b', '0 0 180 90', cloud) + float('cloud c', '0 0 180 90', cloud)
  + ground(`<path d="M0 150 Q200 40 420 130 T860 110 T1260 120 T1600 90 V360 H0Z" fill="#8ED99B"/><path d="M0 210 Q260 110 560 190 T1100 170 T1600 190 V360 H0Z" fill="#57BE74"/>
  ${tree(120, 190, .9)}${tree(330, 170, .8, '#2C9650')}${tree(585, 200, 1, '#2C9650')}${tree(660, 206, .7)}${tree(985, 188, 1.05)}${tree(1060, 192, .75, '#2C9650')}${tree(1330, 200, 1)}${tree(1480, 204, .8, '#2C9650')}
  <path d="M0 270 Q300 200 700 256 T1600 240 V360 H0Z" fill="#2F9E55"/><path d="M0 320 Q500 270 900 312 T1600 300 V360 H0Z" fill="#23834A"/>${times(26, i => flower(30 + i * 62 + rnd(-18, 18), 285 + rnd(0, 48), ['#FF8FB8', '#fff', '#FFC61A', '#C48BF0'][i % 4]))}`);

const fish = (c, d) => `<path d="M20 30 Q50 0 86 30 Q50 60 20 30Z" fill="${c}"/><path d="M26 30 L2 12 V48Z" fill="${d}"/><path d="M48 14 Q58 30 48 46" fill="none" stroke="#fff" stroke-width="5" opacity=".7"/><circle cx="70" cy="26" r="4.5" fill="#fff"/><circle cx="71" cy="26" r="2.5" fill="#121B3A"/>`;
const weed = (x, h, c) => `<path d="M${x} 330 Q${x - 26} ${330 - h * .3} ${x} ${330 - h * .55} T${x} ${330 - h}" fill="none" stroke="${c}" stroke-width="15" stroke-linecap="round"/>`;
const coral = (x, y, k, c) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round"><path d="M0 0 V-90 M0 -30 Q-36 -34 -36 -74 M0 -46 Q34 -50 34 -86 M-36 -56 Q-56 -60 -56 -82"/></g>`;
const sea = '<svg class="rays" viewBox="0 0 100 100" preserveAspectRatio="none"><g fill="#fff"><path d="M8 0 H20 L4 100 H-16Z" opacity=".07"/><path d="M34 0 H52 L46 100 H20Z" opacity=".09"/><path d="M66 0 H76 L88 100 H70Z" opacity=".07"/></g></svg>'
  + float('fish a', '0 0 90 60', fish('#FF9A2E', '#DB7412')) + float('fish b', '0 0 90 60', fish('#FFE066', '#E3B324')) + float('fish c', '0 0 90 60', fish('#FF8FB8', '#EC5F94'))
  + times(9, i => `<i class="bubble b${i}"></i>`)
  + ground(`<path d="M0 230 Q180 130 380 210 T800 190 T1250 200 T1600 160 V360 H0Z" fill="#0A5C94"/>${weed(90, 200, '#1C8F78')}${weed(140, 150, '#2FA486')}${weed(560, 190, '#1C8F78')}${weed(604, 140, '#2FA486')}${weed(1030, 210, '#1C8F78')}${weed(1076, 150, '#2FA486')}${weed(1500, 190, '#1C8F78')}
  <path d="M0 300 Q300 240 640 290 T1240 280 T1600 270 V360 H0Z" fill="#E9CC8F"/><path d="M0 335 Q420 300 860 332 T1600 320 V360 H0Z" fill="#D9B570"/>${coral(260, 306, 1, '#FF7A8A')}${coral(690, 304, 1.05, '#FF9A5C')}${coral(940, 300, .8, '#FF7A8A')}${coral(1330, 300, 1.1, '#C48BF0')}
  <g fill="#6D7FA8"><path d="M400 322 Q410 270 460 276 Q510 280 512 322Z"/><path d="M1130 322 Q1140 280 1176 284 Q1214 288 1216 322Z"/></g>${'<g transform="translate(800 326) rotate(-10) scale(.8)">' + '<polygon points="0,-26 7.6,-9.4 25.6,-7.6 12,4.4 16.2,22 0,12.6 -16.2,22 -12,4.4 -25.6,-7.6 -7.6,-9.4" fill="#FF7A52" stroke="#FF7A52" stroke-width="9" stroke-linejoin="round"/></g>'}`);

const pine = (x, y, k, c) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -120 L26 -76 H14 L36 -40 H20 L44 0 H-44 L-20 -40 H-36 L-14 -76 H-26Z" fill="${c}"/>`;
const sunset = float('dusk', '0 0 200 200', '<circle cx="100" cy="100" r="98" fill="#FFE9A8" opacity=".18"/><circle cx="100" cy="100" r="78" fill="#FFE9A8" opacity=".3"/><circle cx="100" cy="100" r="58" fill="#FFE9A8"/>')
  + float('cloud a warm', '0 0 180 90', cloud) + float('cloud c warm', '0 0 180 90', cloud) + float('birds', '0 0 120 60', '<path d="M4 30 q10 -12 18 0 q8 -12 18 0 M50 14 q8 -10 14 0 q6 -10 14 0 M76 42 q8 -10 14 0 q6 -10 14 0" fill="none" stroke="#3A1A52" stroke-width="4" stroke-linecap="round"/>')
  + ground(`<path d="M0 220 L160 80 L290 180 L450 40 L640 200 L800 90 L960 210 L1130 50 L1300 190 L1440 90 L1600 200 V360 H0Z" fill="#A2417F"/><path d="M450 40 L494 78 L470 84 L448 70 L424 86 L410 76Z M1130 50 L1172 90 L1146 92 L1128 78 L1106 92 L1092 82Z M800 90 L832 116 L812 120 L798 108 L782 118 L770 112Z" fill="#FFD9C2"/>
  <path d="M0 270 L200 170 L400 262 L600 160 L820 270 L1010 180 L1220 270 L1400 180 L1600 260 V360 H0Z" fill="#6E2C74"/><path d="M0 310 Q400 260 800 306 T1600 290 V360 H0Z" fill="#451D5C"/>${times(20, i => pine(20 + i * 84 + rnd(-16, 16), 326 + rnd(-6, 14), rnd(.55, .95), i % 2 ? '#351548' : '#2B103C'))}<path d="M0 336 H1600 V360 H0Z" fill="#2B103C"/>`);

const stars = n => `<svg class="stars" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice">${times(n, i => `<circle class="${i % 3 ? '' : 'tw'}" cx="${rnd(0, 200).toFixed(1)}" cy="${rnd(0, 170).toFixed(1)}" r="${rnd(.25, .8).toFixed(2)}" fill="#fff"/>`)}</svg>`;
function tower(x, w, h, c, lit) {
  const cols = Math.floor((w - 12) / 18), rows = Math.floor((h - 20) / 24);
  return `<rect x="${x}" y="${360 - h}" width="${w}" height="${h}" fill="${c}"/>` + times(cols * rows, i => rnd(0, 1) < lit ? `<rect x="${x + 10 + (i % cols) * 18}" y="${360 - h + 14 + Math.floor(i / cols) * 24}" width="9" height="13" rx="1.5" fill="${rnd(0, 1) < .75 ? '#FFD84D' : '#8FE3FF'}"/>` : '');
}
const city = stars(70) + float('moon', '0 0 200 200', '<circle cx="100" cy="100" r="98" fill="#FFF6D6" opacity=".12"/><circle cx="100" cy="100" r="66" fill="#FFF1CF"/><g fill="#E9D5A2"><circle cx="78" cy="84" r="13"/><circle cx="122" cy="112" r="17"/><circle cx="92" cy="130" r="8"/><circle cx="124" cy="72" r="7"/></g>')
  + ground(`${times(17, i => tower(i * 96 - 10, 84, rnd(170, 330), '#2E3B8C', .22))}${times(14, i => tower(i * 118 + 10, 92, rnd(110, 240), '#1A2362', .5))}
  <g stroke="#1A2362" stroke-width="6"><path d="M760 130 V60"/></g><circle cx="760" cy="58" r="7" fill="#FF5C5C"/><path d="M0 326 H1600 V360 H0Z" fill="#0B1036"/><path d="M0 344 H1600" stroke="#FFD84D" stroke-width="4" stroke-dasharray="40 34"/>`);

const rocket = '<path d="M60 6 Q92 40 86 104 H34 Q28 40 60 6Z" fill="#fff"/><path d="M60 6 Q76 24 82 46 H38 Q44 24 60 6Z" fill="#EE4438"/><circle cx="60" cy="68" r="13" fill="#5CD0FF" stroke="#8FA2CF" stroke-width="5"/><path d="M34 78 L12 116 L36 106Z M86 78 L108 116 L84 106Z" fill="#EE4438"/><path class="flame" d="M44 108 H76 L60 150Z" fill="#FFC61A"/>';
const space = stars(120) + float('planet', '0 0 260 200', '<ellipse cx="130" cy="100" rx="126" ry="30" transform="rotate(-18 130 100)" fill="none" stroke="#FFD27A" stroke-width="12" opacity=".9"/><circle cx="130" cy="100" r="66" fill="#FF8A5C"/><path d="M68 78 Q130 98 194 80 M66 112 Q130 134 192 114" stroke="#E4683C" stroke-width="12" fill="none"/><path d="M6 128 Q100 156 250 66" fill="none" stroke="#FFD27A" stroke-width="12"/>')
  + float('small', '0 0 100 100', '<circle cx="50" cy="50" r="46" fill="#4DD6C1"/><g fill="#2FA997"><circle cx="34" cy="36" r="10"/><circle cx="64" cy="60" r="14"/><circle cx="36" cy="70" r="6"/></g>') + float('rocket', '0 0 120 156', rocket)
  + ground(`<path d="M0 210 Q260 120 560 190 T1120 170 T1600 180 V360 H0Z" fill="#7C5CC0"/><path d="M0 270 Q380 200 800 262 T1600 250 V360 H0Z" fill="#5B3FA0"/><g fill="#4A3189"><ellipse cx="240" cy="300" rx="70" ry="17"/><ellipse cx="620" cy="292" rx="54" ry="13"/><ellipse cx="960" cy="318" rx="84" ry="19"/><ellipse cx="1330" cy="296" rx="62" ry="15"/></g>
  <g transform="translate(720 262)"><path d="M0 0 V-84" stroke="#D5DDEC" stroke-width="6"/><path d="M0 -84 H58 L46 -66 L58 -48 H0Z" fill="#FFC61A"/></g>`);

const sky = document.getElementById('sky');
sky.innerHTML = [['meadow', meadow], ['sea', sea], ['sunset', sunset], ['city', city], ['space', space]].map(([name, art]) => `<div class="scene ${name}">${art}</div>`).join('');
function setScene(n) { [...sky.children].forEach((el, i) => el.classList.toggle('on', i === n)); }
setScene(0);
