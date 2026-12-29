// ส่วนที่หน้าผู้ใช้และหน้าหลังบ้านใช้ร่วมกัน

export const $ = (sel, root = document) => root.querySelector(sel);

// สร้าง element โดยใส่ข้อความผ่าน textContent เสมอ ชื่อที่ผู้ใช้กรอกจึงกลายเป็นโค้ดในหน้าไม่ได้
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'checked' || k === 'disabled' || k === 'value') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
  return el;
}

const BRACE = '<svg viewBox="0 0 48 180" aria-hidden="true"><path d="M42 7C20 7 25 34 25 58c0 18-5 29-19 32 14 3 19 14 19 32 0 24-5 51 17 51"/></svg>';
export function codeBox(code) {
  const box = h('div', { class: 'code' });
  box.innerHTML = BRACE + '<span></span>' + BRACE;
  box.querySelector('span').textContent = code;
  return box;
}

export async function api(path, body, headers = {}) {
  if (globalThis.scoreCloud) return scoreCloud.api(path, body); // เปิดจากเว็บจริง ดู online.js
  let res;
  try {
    res = await fetch('/api/' + path, body === undefined ? { headers } :
      { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error('ติดต่อระบบไม่ได้ ตรวจสอบว่าต่อ Wi-Fi เดียวกับบูธอยู่'), { offline: true });
  }
  const data = await res.json().catch(() => ({ error: 'ระบบตอบกลับผิดรูปแบบ ลองใหม่อีกครั้ง' }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}

const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const dayName = s => toDate(s).toLocaleDateString('th-TH', { weekday: 'short' });
export const dayShort = s => toDate(s).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
export const dayLong = s => toDate(s).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' });
export function addDays(s, n) {
  const d = toDate(s); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function toast(title, body, bad) {
  const el = h('div', { class: 'toast' + (bad ? ' bad' : '') },
    h('strong', null, title), body ? h('p', null, body) : null,
    h('button', { type: 'button', 'aria-label': 'ปิดข้อความ', onclick: () => el.remove() }, '×'));
  const box = $('#toasts');
  while (box.children.length > 3) box.firstElementChild.remove();
  box.append(el);
  // popover อยู่ชั้นบนสุดเสมอ ต้องเปิดใหม่เพื่อให้ขึ้นเหนือกล่องโต้ตอบที่เพิ่งเปิด
  if (box.showPopover) { if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); }
  setTimeout(() => el.remove(), bad ? 9000 : 7000);
}
export const fail = e => toast(e.message, '', true);

// ---------- เสียง ----------
// เบราว์เซอร์ไม่ให้เล่นเสียงจนกว่าจะแตะหน้าเว็บครั้งแรก
let audio;
const wake = () => {
  audio = audio || new AudioContext();
  if (audio.state !== 'running') audio.resume().then(() => dispatchEvent(new Event('sound-ready'))).catch(() => {});
};
addEventListener('pointerdown', wake);
addEventListener('keydown', wake);
export const soundReady = () => !!audio && audio.state === 'running';
export const soundOn = () => localStorage.getItem('queue-sound') !== 'off';
export const setSound = on => localStorage.setItem('queue-sound', on ? 'on' : 'off');

const TUNES = { soft: [[660, 0], [880, .13]], near: [[587, 0], [740, .16], [880, .32]], call: [[784, 0], [1047, .18], [784, .42], [1047, .6], [1319, .78]] };
export function play(name) {
  if (!soundOn() || !soundReady()) return;
  for (const [freq, at] of TUNES[name]) {
    const t = audio.currentTime + at, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = 'triangle'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(name === 'call' ? .5 : .25, t + .015);
    gain.gain.exponentialRampToValueAtTime(.001, t + .34);
    osc.connect(gain).connect(audio.destination);
    osc.start(t); osc.stop(t + .36);
  }
}
export const buzz = pattern => { if (navigator.vibrate) navigator.vibrate(pattern); };

// ---------- แจ้งเตือนของระบบเครื่อง ----------
// ใช้ได้เฉพาะ localhost หรือ https มือถือที่เข้าผ่าน http://192.168... จะได้เสียงกับข้อความในหน้าแทน
export const canAskSystem = () => 'Notification' in window && isSecureContext && Notification.permission === 'default';
export function systemNotify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || document.hasFocus()) return;
  try {
    const n = new Notification(title, { body });
    n.onclick = () => { window.focus(); n.close(); };
  } catch { /* Android ไม่รองรับวิธีนี้ เสียงและข้อความในหน้ายังทำงาน */ }
}

// ---------- รายการแจ้งเตือน ----------
// seen = ส่งเสียงไปแล้ว, read = เปิดกระดิ่งดูแล้ว
export function noticeCenter(key, onNew) {
  let list = [], seen = Number(localStorage.getItem(key + '-seen')), read = Number(localStorage.getItem(key + '-read'));
  const save = () => { localStorage.setItem(key + '-seen', seen); localStorage.setItem(key + '-read', read); };
  const badge = () => {
    const n = list.filter(x => x.id > read).length, b = $('#bell b');
    b.textContent = n > 99 ? '99+' : n; b.hidden = !n;
    $('#bell').setAttribute('aria-label', n ? `การแจ้งเตือน ยังไม่อ่าน ${n} รายการ` : 'การแจ้งเตือน');
  };
  $('#bell').addEventListener('click', () => {
    $('#feed').replaceChildren(...(list.length ? list.map(n => h('li', { class: n.id > read ? 'new' : '' },
      h('strong', null, n.title), h('p', null, n.body),
      h('time', null, new Date(n.id).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' น.')))
      : [h('li', null, 'ยังไม่มีการแจ้งเตือน')]));
    $('#notices').showModal();
    if (list.length) read = list[0].id;
    save(); badge();
  });
  return incoming => {
    list = incoming;
    const first = localStorage.getItem(key + '-seen') === null;
    const fresh = first ? [] : list.filter(n => n.id > seen).reverse();
    if (first && list.length) read = list[0].id;
    if (list.length) seen = Math.max(seen, list[0].id);
    save(); badge();
    if (fresh.length) onNew(fresh);
  };
}

// ---------- การเชื่อมต่อสด ----------
export function live(refresh) {
  let source, current = null, queued = null;
  const once = async () => {
    try { await refresh(); $('#offline').hidden = true; }
    catch (e) { if (e.offline) $('#offline').hidden = false; else console.error(e); }
  };
  // คนที่ await run() ต้องได้ข้อมูลที่ดึงหลังจากเรียกเสมอ ถ้ามีรอบเก่าค้างอยู่ให้ต่อคิวรอบใหม่
  const run = () => {
    if (!current) return current = once().finally(() => { current = null; });
    return queued = queued || current.then(() => { queued = null; return run(); });
  };
  const connect = () => {
    if (source) source.close();
    source = new EventSource('/api/events');
    source.onmessage = run;
    source.onerror = () => { $('#offline').hidden = false; };
  };
  if (globalThis.scoreCloud) run(); else connect(); // เว็บจริงไม่มีช่องสัญญาณสด ถามเป็นรอบแทน
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (source && source.readyState !== EventSource.OPEN) connect();
    run();
  });
  setInterval(run, 30000); // รอบที่ผ่านเวลาไปแล้วต้องหายไปแม้ไม่มีใครจอง
  return run;
}

// วาดใหม่โดยไม่ทำให้คนที่ใช้คีย์บอร์ดหลุดตำแหน่ง
export function repaint(box, ...kids) {
  const key = box.contains(document.activeElement) ? document.activeElement.getAttribute('data-key') : null;
  box.replaceChildren(...kids);
  if (key) { const el = box.querySelector(`[data-key="${CSS.escape(key)}"]`); if (el) el.focus({ preventScroll: true }); }
}

for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => b.closest('dialog').close());
