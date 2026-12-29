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
  async function db(who, path, value, method = "PUT") {
    const url = `${DB}/${path}.json?auth=${who.token}`;
    try { return await (value === undefined ? ask(url) : ask(`${url}&x-http-method-override=${method}`, { method: "POST", keepalive: true, body: JSON.stringify(value) })); }
    catch (e) { throw e.status === 401 && /denied/i.test(e.message) ? problem(403, "ฐานข้อมูลไม่อนุญาต ตรวจกฎใน Firebase") : e; }
  }
  const number = g => Number(g.slice(1));
  // เล่นซ้ำในกลุ่มเดิมด้วยชื่อเดิม ยังเป็นแถวเดียว และนับครั้งที่ดีที่สุด
  const again = p => p.best !== undefined, score = p => again(p) ? Math.max(p.best, p.score) : p.score, right = p => again(p) && p.best >= p.score ? p.bestRight : p.right;
  const status = p => p.status === "done" ? "done" : p.status === "left" || p.at < now() - GONE ? (again(p) ? "done" : "left") : "playing";
  const ranked = all => Object.entries(all || {}).filter(([, p]) => !p.removed)
    .map(([id, p]) => ({ id, name: p.name, skin: p.skin, score: score(p), right: right(p), card: p.card, status: status(p), start: p.start }))
    .sort((a, b) => b.score - a.score || b.right - a.right || a.start - b.start || (a.id < b.id ? -1 : 1));   // คะแนนเท่ากัน คนตอบถูกมากกว่าอยู่ก่อน แล้วจึงดูว่าใครเริ่มก่อน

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

  // ---------- ห้องรอ: days/วันที่/room/in/รหัสที่นั่ง = คนที่รออยู่, days/วันที่/room/go = เวลาที่ห้องรอเริ่มเกมครั้งล่าสุด ----------
  // มีตั้งแต่ 2 คนและทุกคนในห้องกดพร้อมครบเมื่อไรเกมเริ่มเอง ไม่ต้องมีใครกดที่หลังบ้าน
  // คนที่กดพร้อมระหว่างนับถอยหลังได้เริ่มด้วย คนที่ยังไม่กดอยู่ในห้องต่อ
  const COUNT = 5000, AWAY = 12000, PATIENCE = 20000;   // ต้องตรงกับ RoomCount, RoomAway และ RoomPatience ใน Server.cs
  const SETTLE = 5000;                        // เริ่มแล้วต้องรอให้ทุกเครื่องลงชื่อในกลุ่มก่อน จึงเริ่มกลุ่มถัดไปได้ (RoomSettle ใน Server.cs) COUNT + SETTLE ต้องตรงกับ 10000 ใน firebase-rules.json
  let seat = null;
  const inRoom = data => Object.entries(data.in || {}).map(([id, p]) => ({ ...p, id, since: p.since || p.join }))
    .filter(p => p.at >= now() - AWAY && (!p.ready || p.since >= (data.go || 0) + COUNT || now() < (data.go || 0) + COUNT)).sort((a, b) => a.join - b.join);
  // เริ่มหนึ่งครั้ง = หนึ่งกลุ่ม ใช้กลุ่มที่ยังไม่มีใครเล่นเสมอ คนที่ยังเล่นอยู่ในกลุ่มก่อนหน้าส่งคะแนนต่อได้
  // ทุกเครื่องสั่งพร้อมกันได้ ฐานข้อมูลรับแค่เครื่องแรก ที่เหลือได้ 403 แล้วเริ่มตามเครื่องแรก
  async function openGroup(who, day, extra) {
    const at = await db(who, `${day}/now`) || "g1", used = await db(who, `${day}/groups/${at}`), full = used && number(at) >= 9999;
    const group = used && !full ? "g" + (number(at) + 1) : at;
    try { await db(who, day, { ...(full ? {} : { now: group }), ...extra(group) }, "PATCH"); return group; }
    catch (e) { if (e.status !== 403) throw e; return null; }
  }
  // เล่นคนเดียว: ได้กลุ่มของตัวเองทันที เพื่อนที่รออยู่ในห้องไม่ถูกเริ่มไปด้วย
  // ถ้ามีกลุ่มเพิ่งเริ่ม รอให้ทุกเครื่องในกลุ่มนั้นลงชื่อก่อน (waitIn) ไม่อย่างนั้นจะปนกัน
  const solo = ({ key, name, skin }) => answer(async () => {
    const who = player.live || await join(), day = `days/${today()}`, left = (await db(who, `${day}/room/go`) || 0) + COUNT + SETTLE - now(), id = `${who.uid}-${key.slice(0, 12)}`;
    if (left > 0) return { waitIn: left };
    const group = await openGroup(who, day, g => ({ [`groups/${g}/${id}`]: { name, skin, card: 0, score: 0, right: 0, status: "playing", start: STAMP, at: STAMP } }));
    if (!group) return { waitIn: 1000 };
    const path = `${day}/groups/${group}`;
    rows[key] = { group, path, id, start: (await db(who, `${path}/${id}`)).start }; saveRows();
    return { waitIn: null };
  });
  const room = ({ key, name, skin, ready }) => answer(async () => {
    const who = player.live || await join(), path = `days/${today()}/room`;
    if (!seat || seat.key !== key || seat.path !== path) seat = { key, path, id: `${who.uid}-${key.slice(0, 12)}`, join: 0, at: 0 };
    const mine = seat;
    if (!mine.join || mine.ready !== ready || now() - mine.at > 4000) {
      if (mine.ready !== ready) mine.since = 0;
      const saved = await db(who, `${path}/in/${mine.id}`, { name, skin, ready, join: mine.join || STAMP, at: STAMP, ...(ready ? { since: mine.since || STAMP } : {}) });
      skew = saved.at - Date.now(); mine.join = saved.join; mine.at = saved.at; mine.ready = ready; mine.since = saved.since || 0; mine.row = saved;
    }
    // คนเยอะแล้วถามแค่สัญญาณเริ่ม ส่วนรายชื่อถามใหม่ทุก 4 วินาที มือถือจึงเริ่มทันกันและไม่เปลืองเน็ต
    const brief = mine.many && now() - mine.listed < 4000, data = brief ? { in: mine.in, go: await db(who, `${path}/go`) } : await db(who, path) || {};
    data.in = { ...data.in, [mine.id]: mine.row };
    const here = inRoom(data), set = here.filter(p => p.ready);
    if (!brief) { mine.in = data.in; mine.listed = now(); mine.many = here.length > 15; }
    const enough = set.length > 1;            // กดพร้อมคนเดียวคือรอเพื่อน อยากเล่นคนเดียวใช้อีกปุ่ม (solo) 20 วินาทีจึงนับจากคนที่สองกดพร้อม
    const from = enough ? Math.max(set.length === here.length ? 0 : set.map(p => p.since).sort((a, b) => a - b)[1] + PATIENCE, (data.go || 0) + COUNT + SETTLE) : 0;
    if (enough && !brief && now() >= from && set.some(p => p.id === mine.id)) {
      await openGroup(who, `days/${today()}`, () => ({ "room/go": STAMP }));
      data.go = await db(who, `${path}/go`);
    }
    const end = (data.go || 0) + COUNT, going = now() < end;
    let called = ready && mine.since < end;
    if (called && now() >= end + 20000) { called = false; mine.since = mine.at = 0; }   // หายไปนานจนเพื่อนเล่นไปไกลแล้ว นับเป็นเพิ่งกดพร้อม
    return { startIn: called ? end - now() : null, going, nextIn: enough && !going ? Math.max(0, from - now()) : null,
      players: here.map(p => ({ name: p.name, skin: p.skin, ready: p.ready, me: p.id === mine.id })) };
  });
  const leave = ({ key }) => answer(async () => {
    if (!seat || seat.key !== key) return;
    const { path, id } = seat;
    await db(player.live || await join(), `${path}/in/${id}`, null);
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

    "admin/state": async () => { skew = await db(await staff(), "clock", STAMP) - Date.now(); return { settings: { clubName: CLUB }, notices: [], urls: [] }; },
    "admin/games": async (_, query) => {
      const who = await staff(), t = today(), asked = query.get("date"), date = /^\d{4}-\d\d-\d\d$/.test(asked) ? asked : t;
      const day = await db(who, `days/${date}`) || {}, next = number(day.now || "g1");
      const rounds = Object.entries(day.groups || {}).map(([g, all]) => {
        const plays = ranked(all).map(p => ({ ...p, key: `${date}/groups/${g}/${p.id}` }));
        return { no: number(g), startedAt: Math.min(...plays.map(p => p.start)), open: date === t && number(g) === next, plays };
      }).filter(g => g.plays.length).sort((a, b) => b.no - a.no);
      return { today: t, date, cards: CARDS, next, rounds, room: date === t ? inRoom(day.room || {}).map(({ name, skin, ready }) => ({ name, skin, ready })) : null };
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

  return { report, board, room, solo, leave, api, game: new URL("./", location.href).href };
})();
