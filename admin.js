import { $, h, api, dayShort, dayLong, toast, fail, play, soundOn, setSound, canAskSystem, systemNotify, noticeCenter, live, repaint } from './common.js';
import { qrMatrix, qrSvg } from './qr.js';

const DAYS = [[1, 'จันทร์'], [2, 'อังคาร'], [3, 'พุธ'], [4, 'พฤหัสบดี'], [5, 'ศุกร์'], [6, 'เสาร์'], [0, 'อาทิตย์']];
let state = null, run = null, painted = {}, closedDates = [], settingsShown = false;
const changed = (key, data) => { const s = JSON.stringify(data); if (painted[key] === s) return false; painted[key] = s; return true; };
const showError = (id, text) => { $(id).textContent = text || ''; $(id).hidden = !text; };

// เว็บจริงมีแค่เกม ไม่มีระบบจองคิว จึงซ่อนส่วนที่เป็นของการจอง (ดู online.js)
const online = globalThis.scoreCloud;
document.title = online ? 'เช็คคะแนน บนเว็บ' : 'เช็คคะแนน ในเครื่อง';   // สองที่หน้าตาเหมือนกันแต่คนละรหัส คนละคะแนน
if (online) {
  $('#bell').hidden = true;
  $('#tab-settings').remove();
  $('.top .brand').href = '#game'; $('#game-open').href = online.game;
}

// ---------- เข้าสู่ระบบ ----------
let setup = false;
async function gate() {
  const s = await api('admin/status');
  if (s.loggedIn) return start();
  setup = s.needsSetup;
  $('#app').hidden = true; $('#gate').hidden = false;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  const locked = setup && !s.canSetup;
  $('#gate-title').textContent = setup ? 'ตั้งรหัสผ่านทีมงาน' : 'เข้าสู่ระบบ';
  $('#gate-text').textContent = locked ? 'ยังไม่ได้ตั้งรหัสผ่าน เปิดหน้านี้จากเครื่องที่เปิดระบบ แล้วตั้งรหัสก่อน'
    : setup ? 'ใช้ครั้งแรกครั้งเดียว ทุกคนในทีมงานใช้รหัสนี้ร่วมกัน ตั้งอย่างน้อย 8 ตัว'
      : online ? 'หลังบ้านบนเว็บ คนละรหัสกับหลังบ้านในเครื่อง' : 'หลังบ้านในเครื่องนี้ คนละรหัสกับหลังบ้านบนเว็บ';
  $('#gate-text').hidden = !$('#gate-text').textContent;
  $('#pw-field').hidden = $('#gate-ok').hidden = locked;
  $('#pw2-field').hidden = !setup || locked;
  $('#pw').autocomplete = setup ? 'new-password' : 'current-password';
  $('#gate-ok').textContent = setup ? 'ตั้งรหัสและเข้าใช้งาน' : 'เข้าสู่ระบบ';
  if (!locked) $('#pw').focus();
}
$('#gate-form').addEventListener('submit', async e => {
  e.preventDefault(); showError('#gate-error');
  const password = $('#pw').value;
  if (setup && password !== $('#pw2').value) return showError('#gate-error', 'รหัสผ่านสองช่องไม่ตรงกัน');
  try { await api(setup ? 'admin/setup' : 'admin/login', { password }); $('#pw').value = $('#pw2').value = ''; await start(); }
  catch (x) { showError('#gate-error', x.message); }
});
$('#logout').addEventListener('click', async () => { try { await api('admin/logout', {}); await gate(); } catch (e) { fail(e); } });

// ปุ่มรูปตาในช่องรหัสผ่านทุกช่อง กดส่งแล้วซ่อนกลับเอง จะได้ไม่ค้างให้คนข้างหลังเห็น
for (const input of document.querySelectorAll('input[type=password]')) {
  const peek = h('button', { type: 'button', class: 'peek', onmousedown: e => e.preventDefault(), onclick: () => show(input.type === 'password') });
  peek.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg>';
  const show = on => {
    input.type = on ? 'text' : 'password';
    peek.title = on ? 'ซ่อนรหัสผ่าน' : 'ดูรหัสผ่าน'; peek.setAttribute('aria-label', peek.title); peek.classList.toggle('on', on);
  };
  const box = h('span', { class: 'peekable' }); input.replaceWith(box); box.append(input, peek);
  input.form.addEventListener('submit', () => show(false)); show(false);
}

async function start() {
  $('#gate').hidden = true; $('#app').hidden = false;
  painted = {}; settingsShown = false;
  if (!run) run = live(refresh); else await run();
}
// ส่งคำสั่งแล้วดึงสถานะล่าสุดเสมอ แม้คำสั่งไม่ผ่าน เพราะมักแปลว่าคนอื่นเพิ่งแก้ไป
async function send(path, body) {
  try { return await api('admin/' + path, body); }
  finally { await run(); }
}

// ---------- แท็บ ----------
function showTab(name) {
  const tabs = [...document.querySelectorAll('[data-tab]')];
  if (!tabs.some(t => t.dataset.tab === name)) name = 'game';
  for (const t of tabs) {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
    $('#p-' + t.dataset.tab).hidden = !on;
  }
}
for (const t of document.querySelectorAll('[data-tab]')) t.addEventListener('click', () => { history.replaceState(null, '', '#' + t.dataset.tab); showTab(t.dataset.tab); });
$('.tabs').addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  const tabs = [...document.querySelectorAll('[data-tab]')], next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
  next.focus(); next.click();
});
showTab(location.hash.slice(1));

// ---------- คะแนนเกม ----------
// ถามเซิร์ฟเวอร์ทุกวินาทีเฉพาะตอนเปิดแท็บนี้ คะแนนเปลี่ยนทุกการ์ด ถ้าส่งผ่านช่องสัญญาณสด มือถือผู้จองทุกเครื่องจะต้องโหลดตามไปด้วย
let games = null, day = null, gameBusy = false, gameArmed = '', qrOpen = null;   // games = วันนี้, day = วันที่เลือกในแท็บคะแนนตามวัน
const clock = ms => new Date(ms).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
const skinBox = (p, face) => { const el = h('span', { class: 'skin' }); el.innerHTML = skinSVG(p.skin, face); return el; };
const isTop = (g, p) => p.score > 0 && p.score === g.plays[0].score;
const rankOf = (g, p) => p.score > 0 ? 1 + g.plays.filter(x => x.score > p.score).length : 0;   // คะแนนเท่ากันได้อันดับเดียวกัน เหมือนหน้าจบเกม

// มีกลุ่มเก่าครบ 5 กลุ่มแล้วกลุ่มใหม่มา 5 กลุ่มนั้นจะหายจากหน้านี้ แล้วเริ่มนับชุดใหม่ (1-5, 6-10, ...) แท็บคะแนนตามวันยังดูได้ครบทุกกลุ่ม
const GROUPS_KEPT = 5;
const shownGroups = () => { const newest = games.rounds.length ? games.rounds[0].no : 1; return games.rounds.filter(g => g.no > newest - 1 - (newest - 1) % GROUPS_KEPT); };

// กดครั้งแรกถาม กดซ้ำภายใน 4 วินาทีจึงลบ จำไว้นอกปุ่มเพราะรายการวาดใหม่ทุกครั้งที่คะแนนขยับ
function removeButton(id, name, plays, text, sure) {
  return h('button', { type: 'button', class: 'link', 'data-key': 'del-' + id, 'aria-label': 'ลบ ' + name, onclick: async () => {
    if (gameArmed !== id) { gameArmed = id; paintScores(); setTimeout(() => { if (gameArmed === id) { gameArmed = ''; paintScores(); } }, 4000); return; }
    gameArmed = '';
    const failed = (await Promise.allSettled(plays.map(p => api('admin/games/delete', { key: p.key })))).find(r => r.reason && (plays.length === 1 || r.reason.status !== 404));   // 404 = คนนั้นถูกลบไปก่อนแล้ว
    if (failed) fail(failed.reason); else toast('ลบ ' + name + ' แล้ว');
    day = null; await loadGames();
  } }, gameArmed === id ? sure : text);
}
const deleteButton = p => removeButton(p.key, p.name, [p], 'ลบ', 'กดอีกครั้งเพื่อลบ');
const deleteGroup = g => removeButton('group-' + g.no + '-' + g.startedAt, 'กลุ่มที่ ' + g.no, g.plays, 'ลบทั้งกลุ่ม', `กดอีกครั้งเพื่อลบทั้ง ${g.plays.length} คน`);
function playerTile(g, p) {
  const level = Math.min(10, Math.floor(p.card / 4) + 1), rank = rankOf(g, p);
  return h('li', { class: 'is-' + p.status + (isTop(g, p) ? ' is-best' : '') },
    skinBox(p, isTop(g, p) ? 'party' : p.status === 'left' ? 'oops' : 'idle'),
    h('div', null, h('strong', null, p.name), rank >= 1 && rank <= 3 ? h('em', { class: 'rank-' + rank }, 'อันดับ ' + rank) : null),
    h('b', { class: 'mono' }, p.score),
    h('p', null, p.status === 'done' ? `จบแล้ว ถูก ${p.right} ใบ` : p.status === 'left' ? `ออกกลางคันที่ด่าน ${level}` : `ด่าน ${level} จาก 10`),
    deleteButton(p), h('progress', { max: games.cards, value: p.card, 'aria-label': 'เล่นไปแล้ว' }));
}
const roundList = groups => groups.map(g => h('section', { class: 'game-round' },
  h('header', null, h('h4', null, 'กลุ่มที่ ' + g.no, h('small', null, clock(g.startedAt))), deleteGroup(g)),
  h('ol', null, g.plays.map(p => h('li', { class: isTop(g, p) ? 'is-best' : '' }, skinBox(p, isTop(g, p) ? 'party' : 'idle'), h('span', null, p.name, p.status === 'done' ? null : h('small', null, p.status === 'playing' ? 'กำลังเล่น' : 'เล่นไม่จบ')), h('b', { class: 'mono' }, p.score), deleteButton(p))))));
function paintScores() { if (games) paintGames(); if (day) paintDay(); }
function paintDay() {
  if (!$('#day-date').value && document.activeElement !== $('#day-date')) $('#day-date').value = day.date;
  if (!changed('day', [day, gameArmed])) return;
  repaint($('#day-rounds'), h('h3', null, dayLong(day.date)), ...(day.rounds.length ? roundList(day.rounds) : [h('p', null, 'วันนั้นไม่มีคะแนนเกม')]));
}
function paintGames() {
  const next = games.next || (games.rounds.length ? games.rounds[0].no + 1 : 1), shown = shownGroups(), open = shown.find(g => g.open), past = shown.filter(g => !g.open);
  // ยังไม่มีใครเล่นให้โชว์ QR ไว้ก่อน มีคนเข้ามาแล้วพับเก็บเอง นอกจากกดเปิดไว้
  $('#game-qr').hidden = !(qrOpen === null ? !open : qrOpen);
  $('#game-qr-toggle').textContent = $('#game-qr').hidden ? 'แสดง QR' : 'ซ่อน QR';
  if (!changed('games', [games, gameArmed])) return;
  // กดเริ่มหนึ่งครั้งเปิดหนึ่งกลุ่ม ปุ่มจึงบอกเลขกลุ่มที่กำลังจะเริ่ม
  const waiting = games.room || [], upcoming = open ? open.no + 1 : next;
  repaint($('#game-wait'), h('section', { class: 'card' },
    h('div', { class: 'round-head' }, h('h3', null, 'ห้องรอ'), h('p', null, waiting.length ? `${waiting.length} คน พร้อมแล้ว ${waiting.filter(p => p.ready).length} คน` : 'ยังไม่มีใครเข้ามา'),
      h('button', { type: 'button', class: 'btn', 'data-key': 'start', disabled: games.starting || !waiting.length, onclick: () => startNow(waiting.length) }, games.starting ? 'กำลังเริ่ม…' : 'เริ่มเกมกลุ่มที่ ' + upcoming)),
    waiting.length ? h('ol', { class: waiting.length > 12 ? 'waiters many' : 'waiters' }, waiting.map(p => h('li', { class: p.ready ? 'is-ready' : '' }, skinBox(p, p.ready ? 'happy' : 'idle'), h('span', null, p.name, h('small', null, p.ready ? 'พร้อมแล้ว' : 'ยังไม่กดพร้อม'))))) : null));
  repaint($('#game-now'), ...(open ? [h('section', { class: 'card' },
    h('div', { class: 'round-head' }, h('h3', null, 'กลุ่มที่ ' + open.no), h('p', null, `${open.plays.length} คน เล่นจบแล้ว ${open.plays.filter(p => p.status === 'done').length} คน`),
      h('button', { type: 'button', class: 'btn small', 'data-key': 'end', onclick: () => endRound(open) }, 'จบกลุ่มนี้')),
    h('ol', { class: open.plays.length > 6 ? 'scores many' : 'scores' }, open.plays.map(p => playerTile(open, p))))]
    : [h('p', { class: 'card' }, `ให้ผู้เล่นสแกน QR เข้าห้องรอ มากันครบแล้วกดเริ่มเกม คะแนนของกลุ่มที่ ${next} จะขึ้นที่นี่`)]));
  $('#game-rounds').hidden = !past.length;
  repaint($('#game-rounds'), h('h3', null, 'กลุ่มก่อนหน้า'), ...roundList(past));
}
let startBusy = false;
async function startNow(people) {
  if (startBusy) return;
  startBusy = true;
  try { await api('admin/games/start', {}); toast(`เริ่มเกมให้ ${people} คนแล้ว`, 'กำลังนับถอยหลัง 5 วินาทีบนมือถือทุกเครื่อง'); await loadGames(); } catch (e) { fail(e); }
  finally { startBusy = false; }
}
async function endRound(g) {
  try { await api('admin/games/end', { no: g.no }); toast('จบกลุ่มที่ ' + g.no + ' แล้ว', 'คนที่เริ่มเล่นต่อจากนี้จะเข้ากลุ่มที่ ' + (g.no + 1)); qrOpen = null; await loadGames(); } catch (e) { fail(e); }
}
async function loadGames() {
  const onDay = !$('#p-days').hidden, asked = onDay ? $('#day-date').value : '';
  if (gameBusy || $('#app').hidden || !onDay && $('#p-game').hidden || document.hidden) return;
  if (onDay && day && day.date === asked && asked !== day.today) return;   // คะแนนวันก่อน ๆ ไม่ขยับแล้ว ไม่ต้องถามซ้ำ
  gameBusy = true;
  try { const got = await api('admin/games?date=' + asked); if (onDay) day = got; else games = got; paintScores(); if (online) $('#offline').hidden = true; }
  catch (e) { if (e.status === 401) await gate(); else if (!e.offline) console.error(e); else if (online) $('#offline').hidden = false; }
  finally { gameBusy = false; }
}
$('#day-date').addEventListener('change', loadGames);
$('#game-qr-toggle').addEventListener('click', () => { qrOpen = $('#game-qr').hidden; if (games) paintGames(); });
for (const id of ['#tab-game', '#tab-days']) $(id).addEventListener('click', loadGames);
setInterval(loadGames, online ? 2000 : 1000);

// ---------- เวลาและตั้งค่า ----------
function outsideWarn(r) {
  if (r.outside && r.outside.length) toast('มี ' + r.outside.length + ' คิวตกนอกเวลาชุดใหม่', r.outside.slice(0, 4).join(', ') + (r.outside.length > 4 ? ' และอื่น ๆ' : '') + ' ระบบยังไม่ยกเลิกให้', true);
}
function paintClosed() {
  $('#s-closed-list').replaceChildren(...closedDates.map(d => h('li', null, dayShort(d),
    h('button', { type: 'button', 'aria-label': 'เอาวันหยุด ' + dayShort(d) + ' ออก', onclick: () => { closedDates = closedDates.filter(x => x !== d); paintClosed(); } }, '×'))));
}
function fillSettings() {
  const s = state.settings; settingsShown = true;
  $('#s-club').value = s.clubName; $('#s-start').value = s.start; $('#s-end').value = s.end; $('#s-bs').value = s.breakStart; $('#s-be').value = s.breakEnd; $('#s-adv').value = s.advanceDays;
  $('#s-days').replaceChildren(...DAYS.map(([n, name]) => h('label', { class: 'pick' }, h('input', { type: 'checkbox', value: n, checked: s.days.includes(n) }), name)));
  closedDates = [...s.closedDates]; paintClosed();
}
$('#s-closed-add').addEventListener('click', () => {
  const d = $('#s-closed').value;
  if (d && !closedDates.includes(d)) { closedDates = [...closedDates, d].sort(); paintClosed(); }
  $('#s-closed').value = '';
});
$('#settings').addEventListener('submit', async e => {
  e.preventDefault(); showError('#settings-error');
  if ($('#s-closed').value) $('#s-closed-add').click(); // เลือกวันไว้แต่ลืมกดเพิ่ม
  try {
    const r = await send('settings', {
      clubName: $('#s-club').value, start: $('#s-start').value, end: $('#s-end').value, breakStart: $('#s-bs').value, breakEnd: $('#s-be').value,
      advanceDays: $('#s-adv').value, days: [...document.querySelectorAll('#s-days :checked')].map(x => Number(x.value)), closedDates
    });
    fillSettings(); toast('บันทึกการตั้งค่าแล้ว'); outsideWarn(r);
  } catch (x) { showError('#settings-error', x.message); }
});
$('#password').addEventListener('submit', async e => {
  e.preventDefault();
  try { await api('admin/password', { current: $('#pw-old').value, password: $('#pw-new').value }); e.target.reset(); toast('เปลี่ยนรหัสผ่านแล้ว'); } catch (x) { fail(x); }
});
const paintAlerts = () => { $('#sound').checked = soundOn(); $('#ask-system').hidden = !canAskSystem(); };
$('#sound').addEventListener('change', e => { setSound(e.target.checked); play('soft'); });
$('#ask-system').addEventListener('click', async () => { await Notification.requestPermission(); paintAlerts(); });
paintAlerts();

// ---------- ลิงก์และ QR ----------
function paintShare() {
  if (!changed('share', state.urls)) return;
  shareGame($('#share-game')); shareGame($('#game-qr'));
}
function shareGame(card) {
  const [url, ...others] = online ? [online.game] : state.urls.map(u => u + 'game');
  if (!url) return card.replaceChildren(h('p', null, 'ยังไม่มี QR เพราะเครื่องนี้ยังไม่ได้ต่อ Wi-Fi หรือเปิดระบบแบบใช้ในเครื่องเดียว มือถือจึงเข้าไม่ได้ เปิดด้วย start.bat และต่อ Wi-Fi แล้ว QR กับปุ่มโหลดจะขึ้นที่นี่เอง'));
  const box = h('div', { class: 'qr' }); box.innerHTML = qrSvg(url);
  card.replaceChildren(h('div', { class: 'share' }, box, h('div', { class: 'side' },
    h('a', { class: 'url', href: url, target: '_blank' }, url),
    h('div', { class: 'share-acts' }, h('button', { type: 'button', class: 'btn', onclick: () => saveQr(url).catch(fail) }, 'โหลดไฟล์ QR'),
    h('button', { type: 'button', class: 'btn line', onclick: () => navigator.clipboard ? navigator.clipboard.writeText(url).then(() => toast('คัดลอกลิงก์แล้ว')).catch(() => toast('คัดลอกไม่ได้', 'กดค้างที่ลิงก์แล้วเลือกคัดลอกแทน', true)) : toast('คัดลอกไม่ได้', 'กดค้างที่ลิงก์แล้วเลือกคัดลอกแทน', true) }, 'คัดลอกลิงก์')),
    online ? h('p', null, 'ใช้เน็ตมือถือหรือ Wi-Fi ไหนก็เข้าได้ ลิงก์และ QR นี้ไม่เปลี่ยน พิมพ์ไว้ล่วงหน้าได้')
      : [h('p', null, 'มือถือต้องต่อ Wi-Fi หรือฮอตสปอตเดียวกับเครื่องนี้'),
    h('p', { class: 'hint' }, 'ถ้าเปลี่ยน Wi-Fi ลิงก์จะเปลี่ยนตาม ไฟล์ QR ที่โหลดหรือพิมพ์ไว้จะใช้ไม่ได้ ให้โหลดใหม่ในวันงาน'),
    h('p', { class: 'hint' }, 'ถ้าสแกนแล้วหน้าไม่ขึ้น ให้ดูว่า Windows ถามเรื่องไฟร์วอลล์แล้วกดอนุญาตหรือยัง และ Wi-Fi โรงเรียนบางวงกันไม่ให้เครื่องคุยกัน ใช้ฮอตสปอตจากมือถือแทนได้')],
    others.length ? h('p', { class: 'hint' }, 'ลิงก์สำรอง ' + others.join(' ')) : null)));
}
// ไฟล์ภาพพร้อมพิมพ์: ชื่อเกม QR และลิงก์ เว้นขอบขาวรอบ QR อย่างน้อย 4 ช่องเพื่อให้สแกนติด
async function saveQr(url) {
  const looped = "'Noto Sans Thai Looped', sans-serif", mono = "'IBM Plex Mono', monospace", grid = qrMatrix(url), cell = Math.floor(900 / grid.length), left = Math.round((1200 - cell * grid.length) / 2);
  await Promise.all([document.fonts.load('600 40px ' + looped, 'กA'), document.fonts.load('400 40px ' + looped, 'กA'), document.fonts.load('40px ' + mono, 'A')]);
  const canvas = h('canvas', { width: 1200, height: 1500 }), g = canvas.getContext('2d');
  const write = (text, y, font) => { g.font = font; g.fillText(text, 600, y, 1100); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 1500);
  g.fillStyle = '#071c43'; g.textAlign = 'center';
  write('เจอบั๊ก กดเลย!', 155, '600 100px ' + looped);
  grid.forEach((r, y) => r.forEach((on, x) => { if (on) g.fillRect(left + x * cell, 300 + y * cell, cell, cell); }));
  write(url, 1370, '46px ' + mono);
  write(online ? 'สแกนแล้วเล่นบนมือถือได้เลย' : 'ต่อ Wi-Fi ของบูธก่อน แล้วค่อยสแกน', 1445, '400 44px ' + looped);
  const blob = await new Promise(done => canvas.toBlob(done, 'image/png')), link = h('a', { href: URL.createObjectURL(blob), download: 'qr-game.png' });
  link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  toast('โหลดไฟล์ QR แล้ว', 'ไฟล์ qr-game.png อยู่ในโฟลเดอร์ดาวน์โหลด');
}

// ---------- รวมทุกส่วน ----------
const gotNotices = noticeCenter('queue-admin', fresh => {
  for (const n of fresh.slice(-3)) toast(n.title, n.body);
  play(fresh.some(n => n.type === 'booked') ? 'near' : 'soft');
  const last = fresh[fresh.length - 1]; systemNotify(last.title, last.body);
});
async function refresh() {
  if ($('#app').hidden) return;
  try { state = await api('admin/state'); }
  catch (e) { if (e.status === 401) { await gate(); return; } throw e; }
  $('#club').textContent = state.settings.clubName;
  paintShare();
  if (!settingsShown && !online) fillSettings();
  gotNotices(state.notices);
}
gate().catch(fail);
