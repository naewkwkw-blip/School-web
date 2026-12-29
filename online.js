// เก็บคะแนนบน Firebase เมื่อเปิดจากเว็บจริง (https)
// เปิดจากเครื่องของตัวเองด้วย start.bat (http) ไฟล์นี้ไม่ทำอะไร เกมและหลังบ้านคุยกับ Server.cs เหมือนเดิม
globalThis.scoreCloud = location.protocol !== "https:" ? null : (() => {
  // สองค่านี้เปิดเผยได้ ไม่ใช่รหัสลับ สิ่งที่กันคนอื่นแก้คะแนนคือกฎใน firebase-rules.json
  const KEY = "AIzaSyDlJ6V4luL_ZnClllFHe8Wst1QfeUiqwH0", DB = "https://bug-game-aab60-default-rtdb.asia-southeast1.firebasedatabase.app";
  const STAFF = "staff@code-cyber.example";   // ต้องตรงกับใน firebase-rules.json ทีมงานพิมพ์แค่รหัสผ่าน
  const CLUB = "ชุมนุมเขียนโปรแกรม", CARDS = 40, GONE = 45000;
  const STAMP = { ".sv": "timestamp" };       // ให้เซิร์ฟเวอร์ใส่เวลาเอง นาฬิกามือถือบางเครื่องไม่ตรง

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* บางเบราว์เซอร์ปิดไว้ */ } }
  };
  const problem = (status, message) => Object.assign(new Error(message), { status });
  let skew = 0;                               // เวลาเซิร์ฟเวอร์ ลบเวลาเครื่องนี้
  const now = () => Date.now() + skew, today = () => new Date(now()).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });

  async function ask(url, options) {
    let res;
    try { res = await fetch(url, options); }
    catch { throw Object.assign(new Error("ติดต่อระบบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่"), { offline: true }); }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw problem(res.status, String(data && data.error && (data.error.message || data.error) || "ระบบตอบกลับผิดรูปแบบ ลองใหม่อีกครั้ง"));
    return data;
  }

  // ---------- การยืนยันตัว: ผู้เล่นได้บัญชีไม่ระบุชื่อเครื่องละหนึ่งบัญชี ทีมงานใช้รหัสผ่าน ----------
  const auth = (action, body) => ask(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${KEY}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, returnSecureToken: true }) });
  function session(name) {
    let who = null, renewing = null;
    const keep = (token, refresh, uid, seconds) => { store.set(name, { refresh }); return who = { token, uid, until: Date.now() + (seconds - 120) * 1000 }; };
    return {
      get live() { return who && Date.now() < who.until ? who : null; },
      async enter(action, body) { const r = await auth(action, body); return keep(r.idToken, r.refreshToken, r.localId, +r.expiresIn); },
      leave() { who = null; store.set(name, null); },
      renew() {
        return renewing = renewing || (async () => {
          const saved = store.get(name);
          if (!saved) return null;
          try {
            const r = await ask(`https://securetoken.googleapis.com/v1/token?key=${KEY}`, { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: saved.refresh }) });
            return keep(r.id_token, r.refresh_token, r.user_id, +r.expires_in);
          } catch (e) { if (e.status !== 400) throw e; this.leave(); return null; }
        })().finally(() => { renewing = null; });
      }
    };
  }
  const player = session("bug-game-cloud"), team = session("queue-admin-cloud");
  let joining = null;
  const join = () => joining = joining || (async () => await player.renew() || player.enter("signUp", {}))().finally(() => { joining = null; });

  // ---------- ฐานข้อมูล: days/วันที่/now = กลุ่มที่เปิดอยู่, days/วันที่/groups/g1/รหัสผู้เล่น = คะแนน ----------
  // ส่งแบบ POST ธรรมดา เบราว์เซอร์จะได้ไม่ต้องถามเซิร์ฟเวอร์ก่อนหนึ่งรอบ ตอนปิดหน้าเกมจึงยังส่งทัน
  async function db(who, path, value) {
    const url = `${DB}/${path}.json?auth=${who.token}`;
    try { return await (value === undefined ? ask(url) : ask(url + "&x-http-method-override=PUT", { method: "POST", keepalive: true, body: JSON.stringify(value) })); }
    catch (e) { throw e.status === 401 && /denied/i.test(e.message) ? problem(403, "ฐานข้อมูลไม่อนุญาต ตรวจกฎใน Firebase") : e; }
  }
  const number = g => Number(g.slice(1));
  // เล่นซ้ำในกลุ่มเดิมด้วยชื่อเดิม ยังเป็นแถวเดียว และนับครั้งที่ดีที่สุด
  const again = p => p.best !== undefined, score = p => again(p) ? Math.max(p.best, p.score) : p.score, right = p => again(p) && p.best >= p.score ? p.bestRight : p.right;
  const status = p => p.status === "done" ? "done" : p.status === "left" || p.at < now() - GONE ? (again(p) ? "done" : "left") : "playing";
  const ranked = all => Object.entries(all || {}).filter(([, p]) => !p.removed)
    .map(([id, p]) => ({ id, name: p.name, skin: p.skin, score: score(p), right: right(p), card: p.card, status: status(p), start: p.start }))
    .sort((a, b) => b.score - a.score || a.start - b.start);

  // ---------- เกม ----------
  const ROWS = "bug-game-rows", rows = store.get(ROWS) || {}, first = {};   // รหัสเกม -> แถวในฐานข้อมูล, รหัสเกม -> การบันทึกครั้งแรกที่ยังไม่เสร็จ
  const saveRows = () => { for (const k of Object.keys(rows).slice(0, -20)) delete rows[k]; store.set(ROWS, rows); };
  async function place(who, body) {
    const date = today(), group = await db(who, `days/${date}/now`) || "g1", path = `days/${date}/groups/${group}`, all = await db(who, path) || {};
    const old = Object.entries(all).find(([id, p]) => id.startsWith(who.uid + "-") && p.name === body.name);
    const row = { group, path, id: old ? old[0] : `${who.uid}-${body.key.slice(0, 12)}` };
    if (old && (old[1].status === "done" || again(old[1]))) { row.best = score(old[1]); row.bestRight = right(old[1]); }
    rows[body.key] = row; saveRows();
    return row;
  }
  const reply = (code, data) => ({ ok: code === 200, status: code, json: async () => data });
  const answer = async work => { try { return reply(200, await work()); } catch (e) { if (e.offline) throw e; return reply(e.status || 500); } };

  // เวลาเริ่มเล่นเซิร์ฟเวอร์เป็นคนใส่ตอนบันทึกครั้งแรก ครั้งต่อไปต้องส่งเวลาเดิมกลับไป
  // เน็ตช้าจึงต้องรอครั้งแรกเสร็จก่อน ไม่อย่างนั้นเวลาไม่ตรงกัน แล้วฐานข้อมูลไม่รับคะแนนที่เหลือทั้งเกม
  async function write(body) {
    const started = () => rows[body.key] && rows[body.key].start;
    while (!started() && first[body.key]) await first[body.key].catch(() => {});
    if (started()) return save(body);
    try { await (first[body.key] = save(body)); } finally { delete first[body.key]; }
  }
  async function save(body, retried) {
    const who = player.live || await join(), known = rows[body.key] && rows[body.key].id.startsWith(who.uid + "-");
    if (!known && body.status === "left") return;
    const row = known ? rows[body.key] : await place(who, body);
    let saved;
    try { saved = await db(who, `${row.path}/${row.id}`, {
      name: body.name, skin: body.skin, card: body.card, score: body.score, right: body.right, status: body.status,
      start: row.start || STAMP, at: STAMP, ...(row.best === undefined ? {} : { best: row.best, bestRight: row.bestRight })
    }); }
    catch (e) {
      // ยังไม่เคยบันทึกได้สักครั้ง กลุ่มที่เลือกไว้อาจจบไปแล้ว ครั้งหน้าจึงเลือกกลุ่มใหม่
      if (!row.start) { delete rows[body.key]; saveRows(); if (e.status === 403 && !retried) return save(body, true); }
      throw e;
    }
    skew = saved.at - Date.now();
    if (!row.start) { row.start = saved.start; saveRows(); }
  }
  const report = body => answer(() => write(body));
  const board = key => answer(async () => {
    const row = rows[key];
    if (!row) throw problem(404, "ไม่พบกลุ่มที่เล่น");
    const players = ranked(await db(player.live || await join(), row.path)).map(p => ({ ...p, me: p.id === row.id }));
    if (!players.some(p => p.me)) throw problem(404, "ไม่พบกลุ่มที่เล่น");
    return { round: number(row.group), players };
  });

  // ---------- หลังบ้าน: รับคำสั่งชุดเดียวกับ Server.cs ----------
  async function staff() {
    const who = team.live || await team.renew();
    if (!who) throw problem(401, "เข้าสู่ระบบก่อน");
    return who;
  }
  async function login(password, wrong) {
    try { return await team.enter("signInWithPassword", { email: STAFF, password }); }
    catch (e) {
      if (e.offline) throw e;
      throw problem(400, /TOO_MANY/.test(e.message) ? "ลองผิดหลายครั้งแล้ว รอสักครู่ค่อยลองใหม่"
        : /INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND|MISSING_PASSWORD/.test(e.message) ? wrong : "เข้าสู่ระบบไม่ได้ " + e.message);
    }
  }
  const routes = {
    "admin/status": async () => ({ loggedIn: !!(team.live || await team.renew()) }),
    "admin/login": async ({ password }) => { await login(password, "รหัสผ่านไม่ถูกต้อง"); },
    "admin/logout": async () => team.leave(),
    "admin/password": async ({ current, password }) => {
      if (password.length < 8) throw problem(400, "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัว");
      const who = await login(current, "รหัสผ่านเดิมไม่ถูกต้อง");
      await team.enter("update", { idToken: who.token, password });
    },
    "admin/state": async () => { skew = await db(await staff(), "clock", STAMP) - Date.now(); return { settings: { clubName: CLUB }, notices: [], urls: [] }; },
    "admin/games": async (_, query) => {
      const who = await staff(), t = today(), asked = query.get("date"), date = /^\d{4}-\d\d-\d\d$/.test(asked) ? asked : t;
      const day = await db(who, `days/${date}`) || {}, next = number(day.now || "g1");
      const rounds = Object.entries(day.groups || {}).map(([g, all]) => {
        const plays = ranked(all).map(p => ({ ...p, key: `${date}/groups/${g}/${p.id}` }));
        return { no: number(g), startedAt: Math.min(...plays.map(p => p.start)), open: date === t && number(g) === next, plays };
      }).filter(g => g.plays.length).sort((a, b) => b.no - a.no);
      return { today: t, date, cards: CARDS, next, rounds };
    },
    "admin/games/end": async ({ no }) => {
      const who = await staff(), path = `days/${today()}/now`;
      if (number(await db(who, path) || "g1") !== no) throw problem(409, "กลุ่มนี้จบไปแล้ว");
      await db(who, path, "g" + (no + 1));
    },
    // เหลือป้ายไว้แทนชื่อ มือถือของคนที่ถูกลบจึงส่งคะแนนกลับเข้ามาอีกไม่ได้
    "admin/games/delete": async ({ key }) => { await db(await staff(), "days/" + key, { removed: true }); }
  };
  const api = (path, body) => { const [name, query] = path.split("?"); return routes[name](body || {}, new URLSearchParams(query)); };

  return { report, board, api, game: new URL("./", location.href).href };
})();
