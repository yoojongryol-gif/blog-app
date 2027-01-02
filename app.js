/* 블로그 사진 — 순수 정적 PWA (1단계: 종류·사진·칸·임시저장·업로드 / 2단계: 초안 보기·올려·고쳐줘·버림·장소 고르기). 설정은 config.js. ?demo=1 이면 로그인 없이 화면만. */
(() => {
const C = window.APP_CONFIG, Q = new URLSearchParams(location.search), DEMO = Q.has('demo');
const $app = document.getElementById('app');
const STAR = 'M12 2.6l2.85 6.05 6.6.8-4.87 4.55 1.27 6.55L12 17.3l-5.85 3.25 1.27-6.55L2.55 9.45l6.6-.8z';
const I = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>', down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 9"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  alert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>',
  out: '<svg viewBox="0 0 24 24"><path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4M15 8l4 4-4 4M19 12H9"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/></svg>'
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = n => String(n).padStart(2, '0');
const uid8 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const TYPE = id => C.types.find(t => t.id === id);
const g = id => document.getElementById(id);
let user = null, FB = null, cur = null, saveT = null, view = 'home';
const thumbs = new Map();
function toast(t, ms) { document.querySelectorAll('.toast').forEach(e => e.remove()); const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), ms || 3500); }
const when = ts => { const d = new Date(ts), n = new Date(); const same = d.toDateString() === n.toDateString(); return same ? `오늘 ${pad(d.getHours())}:${pad(d.getMinutes())}` : `${d.getMonth() + 1}월 ${d.getDate()}일`; };

/* ---- IndexedDB: drafts(글), photos(사진 Blob) ---- */
let _db;
function idb() {
  if (_db) return _db;
  _db = new Promise((res, rej) => { const r = indexedDB.open('blog-app', 1); r.onupgradeneeded = () => { r.result.createObjectStore('drafts', { keyPath: 'id' }); r.result.createObjectStore('photos', { keyPath: 'id' }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return _db;
}
async function tx(store, mode, fn) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(store, mode), s = t.objectStore(store); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); }
const dbPut = (st, v) => tx(st, 'readwrite', s => s.put(v));
const dbGet = (st, k) => tx(st, 'readonly', s => s.get(k));
const dbDel = (st, k) => tx(st, 'readwrite', s => s.delete(k));
const dbAll = st => tx(st, 'readonly', s => s.getAll());

function newDraft() { return { id: uid8(), type: null, fields: {}, menu: [], custom: [], ratings: {}, nearby_on: true, opinion: '', tlink: '', photos: [], postId: null, uploaded: {}, created: Date.now(), updated: Date.now() }; }
function isEmpty(d) { return !d.type && !d.photos.length && !Object.values(d.fields).some(v => v) && !d.custom.length && !d.menu.length && !(d.opinion || '').trim() && !(d.tlink || '').trim(); }
async function saveNow() { clearTimeout(saveT); if (!cur) return; cur.updated = Date.now(); try { await dbPut('drafts', cur); const s = g('saved'); if (s) s.textContent = '저장됨'; } catch (e) { toast('임시저장에 실패했어요. 저장 공간을 확인해 주세요.'); } }
function saveSoon() { const s = g('saved'); if (s) s.textContent = '저장 중…'; clearTimeout(saveT); saveT = setTimeout(saveNow, 500); }
async function thumbUrl(pid) { if (thumbs.has(pid)) return thumbs.get(pid); const p = await dbGet('photos', pid); if (!p) return ''; const u = URL.createObjectURL(p.blob); thumbs.set(pid, u); return u; }
async function dropDraft(d) { for (const pid of d.photos) { await dbDel('photos', pid); const u = thumbs.get(pid); if (u) { URL.revokeObjectURL(u); thumbs.delete(pid); } } await dbDel('drafts', d.id); }

/* ---- 사진: canvas 로 긴 변 2048 축소 + JPEG 재인코딩 (EXIF·위치정보 제거, HEIC 도 JPEG 로) ---- */
function loadImg(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => res({ i, u }); i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('decode')); }; i.src = u; }); }
async function toJpeg(file) {
  const { i, u } = await loadImg(file);
  try {
    let w = i.naturalWidth, h = i.naturalHeight; const s = Math.min(1, C.maxSide / Math.max(w, h)); w = Math.round(w * s); h = Math.round(h * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(i, 0, 0, w, h);
    let q = C.jpegQuality, b = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    while (b && b.size > C.maxBytes && q > 0.5) { q -= 0.12; b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); }
    c.width = c.height = 0; if (!b) throw new Error('encode');
    return { blob: b, w, h };
  } finally { URL.revokeObjectURL(u); }
}
async function addFiles(files) {
  files = [...files].slice(0, Math.max(0, C.maxPhotos - cur.photos.length));
  if (!files.length) { toast(`사진은 ${C.maxPhotos}장까지 넣을 수 있어요`); return; }
  let bad = 0; const box = g('phs');
  for (let n = 0; n < files.length; n++) {
    if (box) { const tmp = document.createElement('div'); tmp.className = 'ph busy'; tmp.id = 'phtmp'; tmp.innerHTML = `<img alt=""><div class="no">사진 정리 중… <small>${n + 1}/${files.length}</small></div>`; g('phtmp')?.remove(); box.appendChild(tmp); }
    try { const r = await toJpeg(files[n]); const pid = uid8(); await dbPut('photos', { id: pid, blob: r.blob, w: r.w, h: r.h }); cur.photos.push(pid); await saveNow(); }
    catch (e) { bad++; }
  }
  g('phtmp')?.remove();
  if (bad) toast(`${bad}장은 열 수 없는 형식이라 빠졌어요`);
  renderEditor(true);
}

/* ---- Firebase ---- */
async function loadFB() {
  if (FB) return FB;
  const [A, U, F, S] = await Promise.all(['app', 'auth', 'firestore', 'storage'].map(n => import(C.sdkBase + 'firebase-' + n + '.js')));
  const app = A.initializeApp(C.firebase, 'blog');
  const auth = U.initializeAuth(app, { persistence: [U.indexedDBLocalPersistence, U.browserLocalPersistence] });
  FB = { A, U, F, S, app, auth, db: F.getFirestore(app), st: S.getStorage(app) };
  return FB;
}
const errMsg = e => { const c = (e && e.code) || ''; if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return '이메일 또는 비밀번호가 맞지 않아요.'; if (/invalid-email/.test(c)) return '이메일 형식을 확인해 주세요.'; if (/too-many/.test(c)) return '시도가 너무 많아요. 잠시 후 다시 해 주세요.'; if (/network|offline|unavailable|retry-limit/.test(c)) return '인터넷 연결을 확인해 주세요.'; if (/permission|unauth/.test(c)) return '이 계정은 권한이 없어요.'; if (/quota/.test(c)) return '저장 공간 한도에 걸렸어요.'; return '문제가 생겼어요. 잠시 후 다시 시도해 주세요.'; };

/* ---- 공통 ---- */
function topbar(title, sub, left, right) { return `<div class="top">${left || ''}<div class="ttl">${esc(title)}${sub ? `<small>${sub}</small>` : ''}</div>${right || ''}</div>${DEMO ? '<span class="demo">데모</span>' : ''}`; }
function draftTitle(d) { const f = d.fields || {}; return f.name || f.place || f.title || f.sport || (d.type ? TYPE(d.type).name : '종류 미정'); }
function postTitle(p) { const f = p.fields || {}; return f.name || f.place || f.title || f.sport || (TYPE(p.type) || {}).name || '글'; }

/* ---- 로그인 ---- */
function renderLogin(msg) {
  view = 'login';
  $app.innerHTML = `<form class="login" id="lf"><div class="grow"></div><div class="logo">${I.cam}</div><h1>${esc(C.appName)}</h1><div class="sub">쇼츠·하루기록과 같은 계정으로 들어와요.</div>
  <input id="em" type="email" autocomplete="username" placeholder="이메일" inputmode="email" required><input id="pw" type="password" autocomplete="current-password" placeholder="비밀번호" required>
  <div class="err" id="er">${esc(msg || '')}</div><button class="btn pri wide big" type="submit">들어가기</button></form>`;
  g('lf').onsubmit = async e => {
    e.preventDefault(); const er = g('er'), b = e.target.querySelector('button'); b.disabled = true; er.textContent = '';
    try { await FB.U.signInWithEmailAndPassword(FB.auth, g('em').value.trim(), g('pw').value); }
    catch (x) { er.textContent = errMsg(x); b.disabled = false; }
  };
}

/* ---- 새 버전: 홈 화면 앱은 껐다 켜지 않으면 옛 화면이 남는다. 다시 열 때 확인해 홈이면 새로 고치고, 쓰는 중이면 알리기만 한다 ---- */
async function checkNew() {
  try {
    const r = await fetch('config.js?fresh=' + Date.now(), { cache: 'no-store' }), m = /clientVer:\s*'([^']+)'/.exec(r.ok ? await r.text() : '');
    if (!m || m[1] === C.clientVer) return;
    const idle = view === 'home' || (view === 'login' && !(g('em') || {}).value && !(g('pw') || {}).value);
    if (!idle) { toast('새 버전이 나왔어요. 첫 화면의 새로고침을 누르면 바뀌어요.'); return; }
    if (sessionStorage.getItem('tried') === m[1]) return;   // 한 버전에 한 번만: 새로 고침이 되풀이되지 않게
    sessionStorage.setItem('tried', m[1]); location.reload();
  } catch (e) { }
}

async function refreshApp() {   // 화면 파일 보관분(caches)만 지운다. 쓰던 글·사진(IndexedDB)과 로그인은 그대로
  toast('최신 화면을 받는 중…');
  try { sessionStorage.removeItem('tried'); if (self.caches) await Promise.all((await caches.keys()).filter(k => k.startsWith('blog-app-')).map(k => caches.delete(k))); await Promise.all(['./', 'index.html'].map(u => fetch(u, { cache: 'reload' }))); } catch (e) { toast('인터넷 연결을 확인해 주세요.'); return; }
  location.reload();
}

/* ---- 홈: 새 글 / 보관함 / 내 글 ---- */
async function renderHome() {
  stopWatch(); view = 'home'; cur = null;
  const drafts = (await dbAll('drafts').catch(() => [])).sort((a, b) => b.updated - a.updated);
  const dItems = await Promise.all(drafts.map(async d => { const t = d.photos[0] ? await thumbUrl(d.photos[0]) : ''; return `<button class="it" data-d="${d.id}">${t ? `<img src="${t}" alt="">` : `<span class="noimg">${I.pen}</span>`}<span class="tx"><b>${esc(draftTitle(d))}</b><small>${d.type ? esc(TYPE(d.type).name) + ' · ' : ''}사진 ${d.photos.length}장 · ${when(d.updated)}</small></span><span class="st">${d.postId ? '올리는 중 멈춤' : '쓰는 중'}</span></button>`; }));
  $app.innerHTML = `${topbar(C.appName, '사진 찍고 적으면 초안을 만들어요', '', DEMO ? '' : `<button class="ib" id="out" aria-label="로그아웃">${I.out}</button>`)}
  <div class="scroll" style="padding-bottom:40px">
    <button class="btn pri wide big" id="new">${I.plus}새 글 쓰기</button>
    <p class="hint" style="text-align:center">사진만 먼저 넣어 두고 나중에 이어 써도 돼요.</p>
    <div class="hd"><h2>보관함 <span class="muted" style="font-size:13px;font-weight:500">이 폰에만 저장</span></h2></div>
    <div class="list">${dItems.join('') || '<p class="muted">임시저장한 글이 없어요.</p>'}</div>
    <div class="hd"><h2>내 글</h2></div>
    <div class="list" id="mine"><p class="muted">불러오는 중…</p></div>
    <div style="text-align:center;margin-top:24px"><button class="btn" id="fresh">새로고침</button><p class="hint">화면 버전 ${esc(C.clientVer.split('-').pop())} · 쓰던 글은 지워지지 않아요</p></div>
  </div>`;
  if (g('out')) g('out').onclick = async () => { if (confirm('로그아웃할까요? 보관함은 이 폰에 그대로 남아요.')) await FB.U.signOut(FB.auth); };
  g('fresh').onclick = refreshApp;
  g('new').onclick = async () => { cur = newDraft(); renderEditor(); };
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { cur = await dbGet('drafts', b.dataset.d); if (cur) renderEditor(); });
  loadMine();
}
const DEMO_DRAFT = { title_options: ['성수동 칼국수 솔직후기', '가족과 다녀온 성수 칼국수', '성수 칼국수, 내돈내산 후기'], tags: ['칼국수', '성수동'], category: 28, source: 'llm', search_note: '',
  body_md: '내돈내산 후기예요.\n\n## 한눈에 보기\n- 가게: 성수 칼국수\n- 동네: 성수동\n- 누구와: 가족\n- 먹은 메뉴: 바지락 칼국수 10,000원\n\n## 먹은 것\n바지락 칼국수를 먹었다. 국물이 진하고 면이 쫄깃했다.\n\n## 아쉬운 점\n주차는 [사장님 확인].\n\n## 검색 정보\n- 도로명 주소: 서울 성동구 예시로 1\n- 출처: https://map.naver.com/p/search/%EC%84%B1%EC%88%98\n\n## 별점 한눈에 보기\n- 종합 ★★★★☆ 4.0',
  layout_md: '![](01.jpg)\n\n## 먹은 것\n바지락 칼국수를 먹었다. 국물이 진하고 면이 쫄깃했다.\n\n![](02.jpg)\n\n## 아쉬운 점\n주차는 [사장님 확인].',
  captions: { '01.jpg': '가게 앞 간판이에요. 흰 바탕에 가게 이름이 적혀 있어요.', '02.jpg': '바지락 칼국수예요. 바지락이 면 위에 올라가 있어요.' }, questions: ['같이 간 가족은 어떤 점을 좋아했나요?', '두 번째 사진의 반찬 이름을 아시나요?'],
  photo_order: ['01.jpg', '02.jpg'], fill_needed: ['주차는 [사장님 확인].'], nearby_sources: [] };
const DEMO_TRIP = { title_options: ['가을 범어사 나들이', '단풍 든 범어사 산책', '범어사와 근처 추천 코스'], tags: ['범어사', '부산여행'], category: 9, source: 'llm', search_note: '', captions: {}, questions: [], photo_order: [], fill_needed: [], nearby_sources: [],
  body_md: '[광고] 이 글은 네이버 여행 커넥트 활동의 일환으로, 아래 링크로 예약이 이루어지면 수수료를 제공받습니다.\n\n## 한눈에 보기\n- 장소: 범어사\n\n## 단풍길\n단풍이 한창이라 걷기 좋았다.\n\n## 함께 둘러보는 추천 코스\n범어사에서 가까운 곳을 이어 본 코스예요.\n\n- 범어사 (다녀온 곳)\n- 금정산성 (부산 금정구)\n\n## 이 지역 여행 상품 (광고)\n직접 이용해 본 상품은 아닙니다.\n\nhttps://naver.me/example' };
const DEMO_ROWS = [
  { id: 'd6', type: 'trip', fields: { place: '범어사' }, status: 'drafted', draft: DEMO_TRIP, photos: [], created_at: Date.now() - 1e5 },
  { id: 'd1', type: 'food', fields: { name: '성수 칼국수' }, status: 'drafted', draft: DEMO_DRAFT, photo_info: { '01.jpg': { facts: '["흰 바탕 간판","유리문"]' }, '02.jpg': { facts: '["바지락","흰 그릇","배추김치"]' } }, photos: [{ path: '01.jpg' }, { path: '02.jpg' }], created_at: Date.now() - 3e5 },
  { id: 'd2', type: 'food', fields: { name: '무거동 국밥' }, status: 'pick_place', candidates: [{ name: '무거국밥 본점', category: '한식>국밥', address: '울산 남구 무거동 1' }, { name: '무거국밥 2호점', category: '한식>국밥', address: '울산 남구 무거동 2' }], photos: [{ path: '01.jpg' }], created_at: Date.now() - 6e5 },
  { id: 'd3', type: 'product', fields: { name: '무선 청소기' }, status: 'submitted', photos: [1, 2], created_at: Date.now() - 864e5 },
  { id: 'd4', type: 'trip', fields: { place: '서울숲' }, status: 'error', error_from: 'submitted', error_msg: '노트북 처리 중 문제가 생겼어요(Timeout). 다시 시도해 주세요.', photos: [1], created_at: Date.now() - 2 * 864e5 },
  { id: 'd5', type: 'daily', fields: { title: '비 오는 날' }, status: 'queued', queued_md: '20261215_photo_9_appd5.md', chosen_title: '비 오는 날 산책', photos: [1], created_at: Date.now() - 3 * 864e5 }];
async function fetchMine() {
  if (DEMO) return DEMO_ROWS;
  const { F, db } = await loadFB();
  const s = await F.getDocs(F.query(F.collection(db, C.collection), F.where('owner_uid', '==', user.uid), F.limit(60)));
  return s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, created_at: x.created_at && x.created_at.toMillis ? x.created_at.toMillis() : 0 }; }).sort((a, b) => b.created_at - a.created_at);
}
async function loadMine() {
  const box = g('mine'); let rows;
  try { rows = await fetchMine(); } catch (e) { if (view === 'home' && box) box.innerHTML = `<p class="muted">불러오지 못했어요. ${esc(errMsg(e))}</p>`; return; }
  if (view !== 'home' || !g('mine')) return;
  g('mine').innerHTML = rows.length ? rows.map(p => `<button class="it" data-p="${esc(p.id)}"><span class="noimg">${I.img}</span><span class="tx"><b>${esc(p.chosen_title || postTitle(p))}</b><small>${esc((TYPE(p.type) || {}).name || '')} · 사진 ${(p.photos || []).length}장 · ${p.created_at ? when(p.created_at) : ''}</small></span><span class="st ${esc(p.status)}">${esc(C.status[p.status] || p.status)}</span></button>`).join('') : '<p class="muted">아직 보낸 글이 없어요.</p>';
  g('mine').querySelectorAll('[data-p]').forEach(b => b.onclick = () => openPost(b.dataset.p, rows.find(r => r.id === b.dataset.p)));
}

/* ---- 내 글 한 건: 상태별 화면 (노트북 watcher 가 status 를 바꾸면 실시간 반영) ---- */
const PH = '[사장님 확인]', WAIT = ['submitted', 'processing', 'revise_requested', 'approved', 'revise'];
let unsub = null, pe = null, peSaveT = null;
function stopWatch() { if (unsub) { unsub(); unsub = null; } clearTimeout(peSaveT); }
const hl = s => s.split(esc(PH)).join(`<mark>${esc(PH)}</mark>`);
const linkify = s => s.replace(/(https?:\/\/[^\s<]+)/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.length > 46 ? u.slice(0, 46) + '…' : u}</a>`);
function mdHtml(md, urlOf, capOf) { return String(md || '').split('\n').map(l => { if (!l.trim()) return ''; const im = /^!\[\]\(([^)]+)\)$/.exec(l.trim()); if (im) return urlOf && urlOf[im[1]] ? `<img class="inl" src="${esc(urlOf[im[1]])}" alt="사진" loading="lazy">${capOf && capOf(im[1]) ? `<p class="cap">${hl(esc(capOf(im[1])))}</p>` : ''}` : ''; if (/^## /.test(l)) return `<h3>${hl(esc(l.slice(3)))}</h3>`; if (/^- /.test(l)) return `<p class="li">${linkify(hl(esc(l.slice(2))))}</p>`; return `<p>${linkify(hl(esc(l)))}</p>`; }).join(''); }
const capsOf = p => ({ ...((p.draft || {}).captions || {}), ...(p.captions_edit || {}) });   // 노트북이 쓴 설명 위에 내가 고친 설명
const factsOf = (p, n) => { const v = ((p.photo_info || {})[n] || {}).facts; if (Array.isArray(v)) return v; try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const textLen = s => String(s || '').replace(/^!\[\].*$/gm, '').replace(/^#+ |^- /gm, '').replace(/\n+/g, '').length;
function holes() { return pe ? ((pe.title || '') + (pe.body || '') + pe.order.map(n => pe.caps[n] || '').join('')).split(PH).length - 1 : 0; }
async function openPost(id, row) {
  stopWatch(); view = 'post'; pe = null;
  if (DEMO) return renderPost(row);
  $app.innerHTML = `${topbar('불러오는 중', '', `<button class="ib" id="bk" aria-label="뒤로">${I.back}</button>`)}<div class="scroll"><p class="muted">불러오는 중…</p></div>`;
  g('bk').onclick = () => { stopWatch(); renderHome(); };
  const { F, db } = await loadFB(); let lastKey = '';
  unsub = F.onSnapshot(F.doc(db, C.collection, id), s => {
    if (view !== 'post') return;
    if (!s.exists()) { toast('글을 찾지 못했어요'); stopWatch(); return renderHome(); }
    const x = s.data(), p = { id, ...x, created_at: x.created_at && x.created_at.toMillis ? x.created_at.toMillis() : 0 };
    const ga = x.draft && x.draft.generated_at && x.draft.generated_at.toMillis ? x.draft.generated_at.toMillis() : '';
    const key = p.status + '|' + ga;
    if (key === lastKey) return;   // 내가 저장한 고침(body_edit 등)으로 다시 그려 입력이 날아가지 않게
    lastKey = key; renderPost(p);
  }, e => toast('불러오지 못했어요. ' + errMsg(e)));
}
async function update(p, data, okMsg) {
  if (DEMO) { Object.assign(p, data); toast(okMsg || '저장했어요'); return renderPost(p); }
  try { await FB.F.updateDoc(FB.F.doc(FB.db, C.collection, p.id), { ...data, client_at: FB.F.serverTimestamp() }); if (okMsg) toast(okMsg); return true; }
  catch (e) { toast('저장하지 못했어요. ' + errMsg(e)); return false; }
}
async function photoUrls(p, order) {
  const byName = {}; (p.photos || []).forEach(x => { const path = x && x.path ? x.path : String(x); byName[path.split('/').pop()] = path; });
  const fx = p.photos_fixed || {}, inf = p.photo_info || {};   // 노트북이 보정한 사진이 있으면 그것을, 1번이 간판이면 자른 사진을 보여 준다
  order.forEach((n, i) => { const cv = i === 0 && inf[n] && inf[n].cover; if (fx[n]) byName[n] = (cv && fx[cv]) || fx[n]; });
  return Promise.all(order.map(async n => { if (DEMO) return 'icon-512.png'; if (!byName[n]) return ''; try { return await FB.S.getDownloadURL(FB.S.ref(FB.st, byName[n])); } catch (e) { return ''; } }));
}
function renderPost(p) {
  view = 'post';
  const back = `<button class="ib" id="bk" aria-label="뒤로">${I.back}</button>`;
  const head = (sub) => topbar(p.chosen_title || postTitle(p), esc((TYPE(p.type) || {}).name || '') + (sub ? ' · ' + sub : ''), back);
  const stLabel = `<span class="st ${esc(p.status)}">${esc(C.status[p.status] || p.status)}</span>`;
  const bindBack = () => { g('bk').onclick = () => { stopWatch(); renderHome(); }; };
  if (p.status === 'drafted') return renderDraft(p, head, bindBack);
  if (p.status === 'pick_place') {
    const cs = p.candidates || [];
    $app.innerHTML = `${head()}<div class="scroll"><div class="card">${stLabel}<p class="lead">검색하니 비슷한 곳이 ${cs.length}곳 나왔어요. 다녀온 곳을 골라 주세요.</p><p class="hint">고르면 그 가게의 주소·전화만 사실로 넣어요.</p></div>
      <div class="list" style="margin-top:12px">${cs.map((c, i) => `<button class="it cand" data-c="${i}"><span class="noimg">${I.check}</span><span class="tx"><b>${esc(c.name)}</b><small>${esc(c.category || '')}</small><small>${esc(c.road_address || c.address || '')}</small></span></button>`).join('')}
      <button class="it cand" data-c="none"><span class="noimg">${I.x}</span><span class="tx"><b>여기 없어요</b><small>검색 정보 빼고 내가 적은 내용으로만 써요</small></span></button></div></div>`;
    bindBack();
    document.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => {
      const v = b.dataset.c, picked = v === 'none' ? { none: true } : Object.fromEntries(Object.entries(cs[+v]).filter(([, x]) => typeof x === 'string'));
      document.querySelectorAll('[data-c]').forEach(x => x.disabled = true);
      if (await update(p, { status: 'submitted', picked_place: picked }, '골랐어요. 노트북이 초안을 만들어요.') === false) document.querySelectorAll('[data-c]').forEach(x => x.disabled = false);
    });
    return;
  }
  if (p.status === 'error') {
    const hasDraft = !!(p.draft && p.draft.body_md), retry = p.error_from === 'approved' ? 'approved' : 'submitted';
    $app.innerHTML = `${head()}<div class="scroll"><div class="card warnc">${stLabel}<p class="lead" style="display:flex;gap:8px;align-items:flex-start">${I.alert}<span>${esc(p.error_msg || '노트북에서 처리하다 문제가 생겼어요.')}</span></p></div></div>
      <div class="bar"><div><button class="btn" id="dis">버림</button>${hasDraft ? '<button class="btn" id="todraft">초안으로</button>' : ''}<button class="btn pri" id="re">다시 시도</button></div></div>`;
    bindBack();
    g('re').onclick = () => update(p, { status: retry }, '다시 보냈어요. 노트북에서 처리 중이에요.');
    if (g('todraft')) g('todraft').onclick = () => update(p, { status: 'drafted' });
    g('dis').onclick = () => { if (confirm('이 글을 버릴까요? 블로그에 올라가지 않아요.')) update(p, { status: 'discarded' }, '버렸어요'); };
    return;
  }
  const waitMsg = { submitted: '노트북이 초안을 만들 차례를 기다리고 있어요. 보통 1~2분 걸려요. 노트북이 꺼져 있으면 켜진 뒤 처리돼요.', processing: '노트북에서 처리 중이에요. 보통 1~2분 걸려요.', revise_requested: '고쳐 달라는 내용으로 다시 쓰는 중이에요. 보통 1~2분 걸려요.', approved: '발행 대기열에 넣는 중이에요. 잠시만요.', revise: '고쳐 달라는 요청을 처리하는 중이에요.' }[p.status];
  const doneMsg = { queued: '발행 대기열에 들어갔어요. 블로그에 올라가면 여기에 발행됨으로 바뀌어요.', discarded: '버린 글이에요. 블로그에 올라가지 않아요.', published: '블로그에 발행됐어요.' }[p.status] || '';
  const body = p.body_edit || (p.draft && p.draft.body_md) || '';
  $app.innerHTML = `${head()}<div class="scroll"><div class="card">${stLabel}<p class="lead">${esc(waitMsg || doneMsg)}</p>${WAIT.includes(p.status) ? '<div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>' : ''}
    <p class="hint">사진 ${(p.photos || []).length}장 · ${p.created_at ? when(p.created_at) : ''}${p.queued_md ? ' · ' + esc(p.queued_md) : ''}</p></div>
    ${body && !WAIT.includes(p.status) ? `<div class="sec"><h2>본문</h2><div class="card prev">${mdHtml(body)}</div></div>` : ''}</div>
    ${p.status === 'submitted' ? '<div class="bar"><div><button class="btn wide" id="dis">이 글 버리기</button></div></div>' : ''}`;
  bindBack();
  if (g('dis')) g('dis').onclick = () => { if (confirm('이 글을 버릴까요? 노트북이 초안을 만들지 않아요.')) update(p, { status: 'discarded' }, '버렸어요'); };
}
async function renderDraft(p, head, bindBack) {
  const d = p.draft || {}, opts = d.title_options || [];
  pe = { id: p.id, title: p.chosen_title || opts[0] || '', body: p.body_edit || d.body_md || '', order: (p.photo_order || d.photo_order || []).slice(), caps: capsOf(p), capEdit: { ...(p.captions_edit || {}) }, answers: (d.questions || []).map(q => ({ q, a: ((p.answers || []).find(x => x.q === q) || {}).a || '' })), editing: false };
  const urls = await photoUrls(p, pe.order);
  if (view !== 'post') return;
  const urlOf = {}; pe.order.forEach((n, i) => urlOf[n] = urls[i]);
  const prevHtml = () => d.layout_md && pe.body === (d.body_md || '') && pe.order.join() === (d.photo_order || []).join() ? mdHtml(d.layout_md, urlOf, n => pe.caps[n]) : (d.layout_md ? '<p class="hint">글이나 사진 순서를 바꿨어요. 사진 자리는 올릴 때 새로 맞춰요.</p>' : '') + mdHtml(pe.body);
  $app.innerHTML = `${head('초안')}<div class="scroll">
    ${d.source === 'template' ? '<div class="card warnc"><p class="lead">글 생성이 잘 안 돼서 적은 내용만 정리했어요. 고쳐줘로 다시 써 달라고 할 수 있어요.</p></div>' : ''}
    ${d.body_md && !d.captions ? '<p class="hint">사진 설명이 생기기 전에 만든 초안이에요. 고쳐줘로 다시 쓰면 사진마다 설명이 붙어요.</p>' : ''}
    ${d.search_note ? `<p class="hint">${esc(d.search_note)}</p>` : ''}
    <div class="sec"><h2>제목 <small>하나 고르거나 직접 고쳐요</small></h2><div class="opts">${opts.map((t, i) => `<button class="opt${pe.title === t ? ' on' : ''}" data-o="${i}" aria-pressed="${pe.title === t}"><span class="n">${i + 1}</span><span>${hl(esc(t))}</span></button>`).join('')}</div>
      <input id="ttl" value="${esc(pe.title)}" aria-label="제목" style="margin-top:8px"></div>
    <div id="holes"></div><p class="hint" id="adn" hidden>제휴 링크가 있어 올릴 때 첫 줄에 광고 문구를 자동으로 넣어요.</p>
    <div class="sec"><h2>본문 <small><button class="lnk" id="edit">${I.pen}직접 고치기</button></small></h2><p class="hint" id="cnt"></p><div class="card prev" id="prev">${prevHtml()}</div><textarea id="bed" rows="16" hidden>${esc(pe.body)}</textarea></div>
    ${pe.answers.length ? `<div class="sec"><h2>더 알려 주세요 <small>아는 것만 적어요</small></h2><div class="card">${pe.answers.map((x, i) => `<label class="qa"><span>${esc(x.q)}</span><textarea rows="2" maxlength="500" data-q="${i}" placeholder="비워 두면 글에 넣지 않아요">${esc(x.a)}</textarea></label>`).join('')}<button class="btn wide" id="ans">답하고 다시 쓰기</button></div></div>` : ''}
    <div class="sec"><h2>사진과 설명 <small>1번이 대표 사진</small></h2>${d.photo_note ? `<p class="hint">${esc(d.photo_note)}</p>` : ''}<div class="phs" id="pord"></div></div>
    <div id="rv" class="sec" hidden><h2>어떻게 고칠까요?</h2><div class="rvrow"><input id="rvn" maxlength="500" placeholder="예: 더 짧게, 주차는 건물 뒤 공영주차장"><button class="btn pri" id="rvs">보내기</button></div><p class="hint">적은 사실은 글에 그대로 반영돼요.</p></div>
  </div>
  <div class="bar"><div><button class="btn" id="dis">버림</button><button class="btn" id="fix">고쳐줘</button><button class="btn pri" id="ok">${I.check}올려</button></div></div>`;
  bindBack();
  const paintOrder = () => { g('pord').innerHTML = pe.order.map((n, i) => `<div class="ph"><img src="${urlOf[n] || ''}" alt="사진 ${i + 1}"><div class="no">${i + 1}번${i === 0 ? '<small>대표 사진</small>' : ''}</div><button class="ib" data-mv="-1" data-i="${i}" aria-label="앞으로" ${i === 0 ? 'disabled' : ''}>${I.up}</button><button class="ib" data-mv="1" data-i="${i}" aria-label="뒤로" ${i === pe.order.length - 1 ? 'disabled' : ''}>${I.down}</button><div class="capb"><textarea rows="3" maxlength="500" data-cap="${esc(n)}" aria-label="사진 ${i + 1} 설명" placeholder="사진 설명 (비워 두면 설명 없이 올라가요)">${esc(pe.caps[n] || '')}</textarea>${factsOf(p, n).length ? `<details><summary>사진에서 읽은 것 ${factsOf(p, n).length}가지</summary><p>${esc(factsOf(p, n).join(' · '))}</p></details>` : ''}</div></div>`).join('');
    g('pord').querySelectorAll('[data-cap]').forEach(t => t.oninput = () => { pe.caps[t.dataset.cap] = pe.capEdit[t.dataset.cap] = t.value; if (!pe.editing) g('prev').innerHTML = prevHtml(); paintHoles(); saveEdits(p); });
    g('pord').querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const i = +b.dataset.i, j = i + +b.dataset.mv; [pe.order[i], pe.order[j]] = [pe.order[j], pe.order[i]]; paintOrder(); if (!pe.editing) g('prev').innerHTML = prevHtml(); saveEdits(p); }); };
  const adGone = () => p.type === 'trip' && AFF.test(pe.body) && !/^\[광고\].*수수료(?!.*수 (있|도))/.test(pe.body.trim());
  const paintHoles = () => { g('adn').hidden = !adGone(); const n = holes(), cl = pe.order.reduce((a, x) => a + textLen(pe.caps[x]), 0); g('cnt').textContent = `본문 ${textLen(pe.body)}자${cl ? ` + 사진 설명 ${cl}자` : ''}`; g('holes').innerHTML = n ? `<div class="card warnc" style="margin-top:14px"><p class="lead" style="display:flex;gap:8px;align-items:flex-start">${I.alert}<span>빈칸 ${esc(PH)} ${n}곳을 채워야 올릴 수 있어요. 본문 "직접 고치기"나 사진 설명에서 채우거나, 고쳐줘에 사실을 적어 주세요.</span></p></div>` : ''; g('ok').disabled = n > 0; };
  paintOrder(); paintHoles();
  document.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { pe.title = opts[+b.dataset.o]; g('ttl').value = pe.title; document.querySelectorAll('[data-o]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); paintHoles(); saveEdits(p); });
  g('ttl').oninput = () => { pe.title = g('ttl').value; document.querySelectorAll('[data-o]').forEach(x => { const on = opts[+x.dataset.o] === pe.title; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); paintHoles(); saveEdits(p); };
  g('edit').onclick = () => { pe.editing = !pe.editing; g('bed').hidden = !pe.editing; g('prev').hidden = pe.editing; g('edit').innerHTML = pe.editing ? `${I.check}미리보기` : `${I.pen}직접 고치기`; if (pe.editing) { const t = g('bed'); t.focus(); const k = t.value.indexOf(PH); if (k >= 0) t.setSelectionRange(k, k + PH.length); } else g('prev').innerHTML = prevHtml(); };
  g('bed').oninput = () => { pe.body = g('bed').value; paintHoles(); saveEdits(p); };
  document.querySelectorAll('[data-q]').forEach(t => t.oninput = () => { pe.answers[+t.dataset.q].a = t.value; saveEdits(p); });
  if (g('ans')) g('ans').onclick = async () => { if (!pe.answers.some(x => x.a.trim())) { toast('답을 하나 이상 적어 주세요'); return; } g('ans').disabled = true; clearTimeout(peSaveT); if (await update(p, { status: 'revise_requested', ...edits(p) }, '보냈어요. 노트북이 답을 넣어 다시 써요(1~2분).') === false) g('ans').disabled = false; };
  g('fix').onclick = () => { g('rv').hidden = false; g('rv').scrollIntoView({ behavior: 'smooth', block: 'center' }); g('rvn').focus(); };
  g('rvs').onclick = async () => { const n = g('rvn').value.trim(); if (!n) { toast('고칠 내용을 한 줄 적어 주세요'); return; } g('rvs').disabled = true; clearTimeout(peSaveT); if (await update(p, { status: 'revise_requested', revise_note: n, ...edits(p) }, '보냈어요. 노트북이 다시 써요(1~2분).') === false) g('rvs').disabled = false; };
  g('dis').onclick = () => { if (confirm('이 초안을 버릴까요? 블로그에 올라가지 않아요.')) { clearTimeout(peSaveT); update(p, { status: 'discarded' }, '버렸어요'); } };
  g('ok').onclick = async () => {
    if (holes()) { paintHoles(); return; }
    if (!pe.title.trim()) { toast('제목을 골라 주세요'); return; }
    if (!confirm(pe.answers.some(x => x.a.trim()) ? '적은 답은 "답하고 다시 쓰기"를 눌러야 글에 들어가요. 답을 빼고 이대로 발행 대기열에 넣을까요?' : '발행 대기열에 넣을까요?')) return;
    clearTimeout(peSaveT); g('ok').disabled = true;
    if (await update(p, { status: 'approved', ...edits(p) }, '올렸어요. 노트북이 대기열에 넣어요.') === false) g('ok').disabled = false;
  };
}
function edits(p) { const d = p.draft || {}, o = { chosen_title: pe.title.trim(), photo_order: pe.order }; if (pe.body !== (d.body_md || '')) o.body_edit = pe.body; if (Object.keys(pe.capEdit).length) o.captions_edit = pe.capEdit; const an = pe.answers.filter(x => x.a.trim()); if (an.length || (p.answers || []).length) o.answers = an; return o; }
function saveEdits(p) { clearTimeout(peSaveT); peSaveT = setTimeout(() => { if (view === 'post' && pe && pe.id === p.id && !DEMO) update(p, { status: 'drafted', ...edits(p) }); }, 1200); }

/* ---- 글 쓰기 ---- */
function starsSvg(v) {
  let h = '';
  for (let i = 1; i <= 5; i++) {
    const full = v != null && v >= i, half = v != null && !full && v >= i - 0.5, id = 'h' + uid8();
    h += `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR}" fill="${full ? 'var(--star)' : 'var(--line)'}"/>${half ? `<clipPath id="${id}"><rect width="12" height="24"/></clipPath><path d="${STAR}" fill="var(--star)" clip-path="url(#${id})"/>` : ''}</svg>`;
  }
  return h;
}
function rateRow(k, l, i) { const v = cur.ratings[k]; return `<div class="rt" data-r="${k}"><span class="rl${i === 0 ? ' main' : ''}">${esc(l)}</span><span class="stars" role="slider" aria-label="${esc(l)} 별점" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${v == null ? '' : v}">${starsSvg(v)}</span><span class="rv">${v == null ? '' : v.toFixed(1)}</span>${v == null ? '<span style="width:40px"></span>' : `<button class="ib rc" aria-label="${esc(l)} 별점 지우기">${I.x}</button>`}</div>`; }
function fieldHtml(f) {
  const v = cur.fields[f.k];
  if (f.kind === 'choice') return `<div class="fld"><span class="lb">${esc(f.l)}</span><div class="chips" data-c="${f.k}">${f.opts.map(o => `<button class="chip${v === o ? ' on' : ''}" data-o="${esc(o)}" aria-pressed="${v === o}">${esc(o)}</button>`).join('')}</div></div>`;
  if (f.kind === 'menu') return `<div class="fld menu"><span class="lb">${esc(f.l)}</span><div id="menu">${cur.menu.map((m, i) => `<div class="mr"><input data-m="${i}" data-mk="name" value="${esc(m.name)}" placeholder="메뉴"><input data-m="${i}" data-mk="price" value="${esc(m.price)}" placeholder="가격" inputmode="text"><button class="ib" data-mdel="${i}" aria-label="이 줄 지우기">${I.x}</button></div>`).join('')}</div><button class="btn ghost addrow wide" id="addm">${I.plus}메뉴 한 줄 추가</button></div>`;
  const id = 'f_' + f.k;
  if (f.kind === 'area') return `<div class="fld"><label for="${id}">${esc(f.l)}</label><textarea id="${id}" data-f="${f.k}" rows="${f.rows || 3}" placeholder="${esc(f.ph || '')}">${esc(v || '')}</textarea></div>`;
  return `<div class="fld"><label for="${id}">${esc(f.l)}</label><input id="${id}" data-f="${f.k}" type="${f.kind === 'date' ? 'date' : 'text'}" value="${esc(v || '')}" placeholder="${esc(f.ph || '')}"></div>`;
}
const OP = {   // 종류마다 의견을 끌어내는 질문. 답은 custom_fields 의 '내 의견' 으로 보낸다
  food: ['맛과 분위기는 어땠나요?', '예: 국물이 구수한데 조금 짰다. 고기보다 해물이 나았다. 가게는 넓고 조용했다.'],
  product: ['써 보니 성능은 어땠나요?', '예: 가볍고 조용한데 흡입력은 아쉽다. 침대 밑 청소가 편해졌다.'],
  workout: ['오늘 운동은 어땠나요?', '예: 5km를 쉬지 않고 뛰었다. 3km부터 힘들었지만 기분은 좋았다.'],
  trip: ['가 보니 어땠나요?', '예: 단풍이 한창이라 걷기 좋았다. 사람이 많아 조금 북적였다.'],
  daily: ['어떤 순간이었나요?', '예: 출근길에 산 커피. 생각보다 진했다.']
};
const FRONT = { trip: 'place' };   // 의견 칸과 함께 꺼내 놓는 칸. 여행은 장소 이름이 있어야 코스와 근처 맛집을 찾는다
/* 여행 커넥트: 링크 한 칸. 첫 줄 광고 문구와 글 끝 링크는 노트북(photo_post_gen)이 넣는다 */
const TLINK = '여행 커넥트 링크', AFF = /https?:\/\/(naver\.me|([\w-]+\.)*brandconnect\.naver\.com)\//;
const linkIn = s => (/https:\/\/[^\s<>"']+/.exec(s || '') || [''])[0];   // 공유 글째 붙여 넣어도 주소만
const isNaver = u => { try { return /(^|\.)naver\.(me|com)$/.test(new URL(u).hostname); } catch { return false; } };
const tlinkMsg = () => { const v = (cur.tlink || '').trim(), u = linkIn(v); return !v ? '링크를 넣으면 글 첫 줄에 광고 문구가, 글 끝에 링크가 자동으로 들어가요. 비우면 지금처럼 써요.' : !u ? 'https:// 로 시작하는 주소가 안 보여요. 발급받은 링크를 그대로 붙여 넣어 주세요.' : !isNaver(u) ? '네이버 주소가 아니에요. 여행 커넥트에서 발급받은 링크가 맞는지 봐 주세요.' : '확인했어요. 글 첫 줄에 광고 문구가 자동으로 붙어요.'; };
const moreOpen = t => cur.more || t.fields.some(f => f.k !== FRONT[t.id] && cur.fields[f.k]) || cur.menu.length > 0 || cur.custom.length > 0 || Object.values(cur.ratings).some(v => v != null);
async function renderEditor(keepScroll) {
  view = 'edit'; const y = keepScroll ? window.scrollY : 0; const t = cur.type ? TYPE(cur.type) : null;
  const ph = await Promise.all(cur.photos.map(async (pid, i) => `<div class="ph" data-ph="${pid}"><img src="${await thumbUrl(pid)}" alt="사진 ${i + 1}"><div class="no">${i + 1}번${i === 0 ? '<small>대표 사진</small>' : ''}</div><button class="ib" data-mv="-1" aria-label="앞으로" ${i === 0 ? 'disabled' : ''}>${I.up}</button><button class="ib" data-mv="1" aria-label="뒤로" ${i === cur.photos.length - 1 ? 'disabled' : ''}>${I.down}</button><button class="ib" data-rm aria-label="빼기">${I.trash}</button></div>`));
  $app.innerHTML = `${topbar(t ? t.name : '새 글', '<span id="saved">자동 저장</span>', `<button class="ib" id="bk" aria-label="보관함으로">${I.back}</button>`, `<button class="ib" id="del" aria-label="이 글 지우기">${I.trash}</button>`)}
  <div class="scroll">
    <div class="sec" style="margin-top:6px"><h2>글 종류</h2><div class="types">${C.types.map(x => `<button class="tp${cur.type === x.id ? ' on' : ''}" data-t="${x.id}" aria-pressed="${cur.type === x.id}">${esc(x.name)}</button>`).join('')}</div></div>
    <div class="sec"><h2>사진 <small>${cur.photos.length}장 · 위치정보는 지우고 올려요</small></h2>
      <div class="addph"><button class="btn" id="bcam">${I.cam}바로 찍기</button><button class="btn" id="balb">${I.img}앨범에서 고르기</button></div>
      <input type="file" id="fcam" accept="image/*" capture="environment" hidden><input type="file" id="falb" accept="image/*" multiple hidden>
      <div class="phs" id="phs">${ph.join('')}</div></div>
    ${t ? `<div class="sec"><h2>${esc(OP[cur.type][0])} <small>${FRONT[t.id] ? '의견과 장소만 적으면 돼요' : '이것만 적으면 돼요'}</small></h2><textarea id="opn" rows="5" maxlength="2000" placeholder="${esc(OP[cur.type][1])}">${esc(cur.opinion || '')}</textarea><p class="hint">제목, 본문, 사진 설명, 태그는 사진과 이 의견으로 자동으로 써요.</p>${FRONT[t.id] ? fieldHtml(t.fields.find(f => f.k === FRONT[t.id])) + '<p class="hint">장소를 적으면 근처 관광지를 묶은 추천 코스와 근처 맛집을 찾아 글 끝에 붙여요.</p>' : ''}${t.id === 'trip' ? `<div class="fld"><label for="tl">${TLINK} (선택)</label><input id="tl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" value="${esc(cur.tlink || '')}" placeholder="https://naver.me/..."></div><p class="hint" id="tlm">${esc(tlinkMsg())}</p>` : ''}</div>
    <details class="more" id="more"${moreOpen(t) ? ' open' : ''}><summary>더 적기 <small>안 적어도 돼요</small></summary>
    <div class="sec"><h2>내용 <small>모두 비워도 돼요 · 빈 칸은 글에서 빠져요</small></h2>${t.fields.filter(f => f.k !== FRONT[t.id]).map(fieldHtml).join('')}</div>
    ${t.ratings.length ? `<div class="sec"><h2>별점 <small>0.5점 단위 · 안 누르면 생략</small></h2><div class="card" style="padding:4px 12px" id="rates">${t.ratings.map(([k, l], i) => rateRow(k, l, i)).join('')}</div><p class="hint">별 왼쪽 절반을 누르면 0.5점이에요.</p></div>` : ''}
    <div class="sec cust"><h2>내가 만든 칸 <small>예: 콜키지, 키즈존</small></h2><div id="cust">${cur.custom.map((c, i) => `<div class="cr"><div class="cc"><input data-ci="${i}" data-ck="label" value="${esc(c.label)}" placeholder="칸 이름"><textarea data-ci="${i}" data-ck="value" rows="2" placeholder="내용">${esc(c.value)}</textarea></div><button class="ib" data-cdel="${i}" aria-label="이 칸 지우기">${I.x}</button></div>`).join('')}</div><button class="btn ghost addrow wide" id="addc">${I.plus}항목 추가</button></div>
    ${t.nearby ? `<div class="sec"><div class="card" style="padding:4px 14px"><div class="sw" id="nb" role="switch" tabindex="0" aria-checked="${!!cur.nearby_on}"><span class="tx">주변 정보 찾아 넣기<small>${esc(t.nearby)} · 검색에 있는 것만, 출처 표시</small></span><span class="tg"></span></div></div></div>` : ''}</details>`
    : `<div class="sec"><div class="card"><p class="muted">글 종류를 고르면 알맞은 칸이 나와요. 사진만 먼저 넣어 둬도 보관함에 저장돼요.</p></div></div>`}
  </div>
  <div class="bar"><div><button class="btn" id="sv">임시저장</button><button class="btn pri" id="go">${I.check}초안 만들기</button></div></div>`;
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  bindEditor();
}
function bindEditor() {
  g('bk').onclick = async () => { await saveNow(); if (isEmpty(cur)) await dropDraft(cur); renderHome(); };
  g('del').onclick = async () => { if (!confirm('이 글을 보관함에서 지울까요? 사진도 이 앱에서 지워져요(앨범 원본은 그대로).')) return; await dropDraft(cur); renderHome(); };
  g('sv').onclick = async () => { await saveNow(); toast('보관함에 저장했어요'); };
  g('go').onclick = startUpload;
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { cur.type = b.dataset.t; saveNow(); renderEditor(true); });
  g('bcam').onclick = () => g('fcam').click(); g('balb').onclick = () => g('falb').click();
  ['fcam', 'falb'].forEach(id => g(id).onchange = e => { const f = e.target.files; if (f && f.length) addFiles(f); e.target.value = ''; });
  document.querySelectorAll('[data-ph]').forEach(row => {
    const pid = row.dataset.ph;
    row.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const i = cur.photos.indexOf(pid), j = i + Number(b.dataset.mv); if (j < 0 || j >= cur.photos.length) return; [cur.photos[i], cur.photos[j]] = [cur.photos[j], cur.photos[i]]; saveNow(); renderEditor(true); });
    row.querySelector('[data-rm]').onclick = async () => { cur.photos = cur.photos.filter(x => x !== pid); await dbDel('photos', pid); const u = thumbs.get(pid); if (u) { URL.revokeObjectURL(u); thumbs.delete(pid); } saveNow(); renderEditor(true); };
  });
  if (g('opn')) g('opn').oninput = () => { cur.opinion = g('opn').value; saveSoon(); };
  if (g('more')) g('more').ontoggle = () => { cur.more = g('more').open; };
  document.querySelectorAll('[data-f]').forEach(el => el.oninput = () => { cur.fields[el.dataset.f] = el.value; saveSoon(); });
  document.querySelectorAll('[data-c]').forEach(box => box.querySelectorAll('.chip').forEach(b => b.onclick = () => { const k = box.dataset.c, o = b.dataset.o; cur.fields[k] = cur.fields[k] === o ? null : o; box.querySelectorAll('.chip').forEach(x => { const on = cur.fields[k] === x.dataset.o; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); saveSoon(); }));
  document.querySelectorAll('[data-m]').forEach(el => el.oninput = () => { cur.menu[+el.dataset.m][el.dataset.mk] = el.value; saveSoon(); });
  document.querySelectorAll('[data-mdel]').forEach(b => b.onclick = () => { cur.menu.splice(+b.dataset.mdel, 1); saveNow(); renderEditor(true); });
  if (g('addm')) g('addm').onclick = () => { cur.menu.push({ name: '', price: '' }); saveNow(); renderEditor(true).then(() => { const l = document.querySelectorAll('[data-mk=name]'); l[l.length - 1]?.focus(); }); };
  if (g('tl')) g('tl').oninput = () => { cur.tlink = g('tl').value; g('tlm').textContent = tlinkMsg(); saveSoon(); };
  document.querySelectorAll('[data-ci]').forEach(el => el.oninput = () => { cur.custom[+el.dataset.ci][el.dataset.ck] = el.value; saveSoon(); });
  document.querySelectorAll('[data-cdel]').forEach(b => b.onclick = () => { cur.custom.splice(+b.dataset.cdel, 1); saveNow(); renderEditor(true); });
  if (g('addc')) g('addc').onclick = () => { cur.custom.push({ label: '', value: '' }); saveNow(); renderEditor(true).then(() => { const l = document.querySelectorAll('[data-ck=label]'); l[l.length - 1]?.focus(); }); };
  const nb = g('nb'); if (nb) { const tg = () => { cur.nearby_on = !cur.nearby_on; nb.setAttribute('aria-checked', cur.nearby_on); saveSoon(); }; nb.onclick = tg; nb.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tg(); } }; }
  const rates = g('rates');
  if (rates) rates.onclick = e => {
    const row = e.target.closest('[data-r]'); if (!row) return; const k = row.dataset.r, t = TYPE(cur.type), lab = t.ratings.find(r => r[0] === k);
    if (e.target.closest('.rc')) cur.ratings[k] = null;
    else { const st = e.target.closest('.stars'); if (!st) return; const r = st.getBoundingClientRect(); let v = Math.ceil(((e.clientX - r.left) / r.width) * 10) / 2; cur.ratings[k] = Math.min(5, Math.max(0.5, v)); }
    row.outerHTML = rateRow(k, lab[1], t.ratings.indexOf(lab)); saveSoon();
  };
}

/* ---- 초안 만들기 = 사진 업로드 + Firestore 접수 ---- */
function payload() {
  const t = TYPE(cur.type), fields = {};
  for (const f of t.fields) {
    if (f.kind === 'menu') { const m = cur.menu.map(r => ({ name: (r.name || '').trim(), price: (r.price || '').trim() })).filter(r => r.name || r.price); if (m.length) fields.menu = m; continue; }
    const v = cur.fields[f.k]; if (v != null && String(v).trim()) fields[f.k] = String(v).trim();
  }
  const ratings = {}; for (const [k] of t.ratings) ratings[k] = cur.ratings[k] == null ? null : cur.ratings[k];
  const custom_fields = cur.custom.map(c => ({ label: (c.label || '').trim(), value: (c.value || '').trim() })).filter(c => c.label && c.value);
  if ((cur.opinion || '').trim()) custom_fields.unshift({ label: '내 의견', value: cur.opinion.trim() });
  if (cur.type === 'trip' && linkIn(cur.tlink)) custom_fields.push({ label: TLINK, value: linkIn(cur.tlink) });
  return { type: cur.type, fields, custom_fields, ratings, nearby_on: !!(t.nearby && cur.nearby_on) };
}
async function startUpload() {
  if (!cur.type) { toast('글 종류를 먼저 골라 주세요'); window.scrollTo(0, 0); return; }
  if (!cur.photos.length) { toast('사진을 한 장 이상 넣어 주세요'); return; }
  if (!(cur.opinion || '').trim() && !moreOpen(TYPE(cur.type)) && !confirm('의견이 비어 있어요. 사진만으로 짧은 글을 만들고 의견은 나중에 여쭤볼까요?')) { g('opn').focus(); return; }
  if (FRONT[cur.type] && cur.nearby_on && !(cur.fields[FRONT[cur.type]] || '').trim() && !confirm('장소 이름이 비어 있어 추천 코스와 근처 맛집을 찾지 못해요. 그대로 만들까요?')) { g('f_' + FRONT[cur.type]).focus(); return; }
  if (cur.type === 'trip' && (cur.tlink || '').trim()) {
    if (!linkIn(cur.tlink)) { toast('여행 커넥트 링크는 https:// 로 시작해야 해요'); g('tl').focus(); return; }
    if (!isNaver(linkIn(cur.tlink)) && !confirm('네이버 주소가 아니에요. 그래도 여행 커넥트 링크로 넣을까요?')) { g('tl').focus(); return; }
  }
  const half = cur.custom.find(c => (c.label || '').trim() && !(c.value || '').trim() || !(c.label || '').trim() && (c.value || '').trim());
  if (half && !confirm('이름이나 내용이 빈 "내가 만든 칸"은 빠져요. 계속할까요?')) return;
  await saveNow(); renderUpload();
}
async function renderUpload() {
  view = 'upload'; const d = cur, n = d.photos.length, prog = new Array(n).fill(0), state = new Array(n).fill('wait');
  const names = d.photos.map((_, i) => pad(i + 1) + '.jpg');
  const rows = await Promise.all(d.photos.map(async (pid, i) => `<div class="u" id="u${i}"><img src="${await thumbUrl(pid)}" alt=""><span>${i + 1}번 사진</span><b class="us">대기</b></div>`));
  $app.innerHTML = `${topbar('초안 보내는 중', esc(TYPE(d.type).name) + ` · 사진 ${n}장`)}
  <div class="scroll"><div class="card"><div id="umsg" style="font-size:15px;font-weight:600">사진을 올리고 있어요. 화면을 켜 둔 채 기다려 주세요.</div><div class="prog"><i id="pbar"></i></div><div class="muted" id="ptx">0%</div></div>
  <div class="upl">${rows.join('')}</div></div>
  <div class="bar"><div id="ubar"><button class="btn wide" disabled>보내는 중…</button></div></div>`;
  const paint = () => { const p = Math.round(prog.reduce((a, b) => a + b, 0) / n * 100); g('pbar').style.width = p + '%'; g('ptx').textContent = p + '%'; };
  const mark = (i, s) => { state[i] = s; const r = g('u' + i); if (!r) return; r.className = 'u ' + s; r.querySelector('.us').innerHTML = s === 'ok' ? I.check : s === 'fail' ? '실패' : s === 'up' ? Math.round(prog[i] * 100) + '%' : '대기'; };
  try {
    if (!DEMO) await loadFB();
    if (!d.postId) { d.postId = DEMO ? 'demo' + uid8() : FB.F.doc(FB.F.collection(FB.db, C.collection)).id; d.uploaded = {}; await dbPut('drafts', d); }
  } catch (e) { return uploadFail(errMsg(e)); }
  const base = `${C.inbox}/${DEMO ? 'demo' : user.uid}/${d.postId}/`;
  const meta = [];
  const one = async i => {
    const pid = d.photos[i], ph = await dbGet('photos', pid); meta[i] = { path: base + names[i], w: ph.w, h: ph.h };
    if (d.uploaded[names[i]] === pid) { prog[i] = 1; mark(i, 'ok'); paint(); return true; }
    mark(i, 'up');
    try {
      if (DEMO) { for (let s = 1; s <= 5; s++) { await new Promise(r => setTimeout(r, 120)); prog[i] = s / 5; mark(i, 'up'); paint(); } }
      else {
        const { S, st } = FB;
        await new Promise((res, rej) => { const task = S.uploadBytesResumable(S.ref(st, base + names[i]), ph.blob, { contentType: 'image/jpeg' }); task.on('state_changed', s => { prog[i] = s.totalBytes ? s.bytesTransferred / s.totalBytes : 0; mark(i, 'up'); paint(); }, rej, res); });
      }
      prog[i] = 1; d.uploaded[names[i]] = pid; await dbPut('drafts', d); mark(i, 'ok'); paint(); return true;
    } catch (e) { prog[i] = 0; mark(i, 'fail'); paint(); console.warn('upload', i, e && e.code); return e; }
  };
  const results = new Array(n); let next = 0;
  await Promise.all([0, 1].map(async () => { while (next < n) { const i = next++; results[i] = await one(i); } }));
  const fails = results.filter(r => r !== true);
  if (fails.length) return uploadFail(`${fails.length}장을 올리지 못했어요. ${errMsg(fails[0])}`, true);
  g('umsg').textContent = '사진을 다 올렸어요. 접수하는 중…';
  try {
    const doc = { owner_uid: DEMO ? 'demo' : user.uid, ...payload(), photos: meta, status: 'submitted', client_ver: C.clientVer };
    if (DEMO) await new Promise(r => setTimeout(r, 300));
    else await FB.F.setDoc(FB.F.doc(FB.db, C.collection, d.postId), { ...doc, created_at: FB.F.serverTimestamp() });
  } catch (e) { return uploadFail('접수하지 못했어요. ' + errMsg(e)); }
  await dropDraft(d); cur = null;
  g('umsg').innerHTML = `접수됐어요. 노트북이 초안을 만들면 "내 글"에서 볼 수 있어요.`;
  g('ubar').innerHTML = `<button class="btn pri wide big" id="home">처음으로</button>`; g('home').onclick = renderHome;
}
function uploadFail(msg, partial) {
  const m = g('umsg'); if (m) { m.innerHTML = `<span style="color:var(--warn);display:flex;gap:8px;align-items:flex-start">${I.alert}<span>${esc(msg)}${partial ? ' 올라간 사진은 다시 올리지 않아요.' : ''}</span></span>`; }
  const b = g('ubar'); if (b) { b.innerHTML = `<button class="btn" id="keep">보관함에 두기</button><button class="btn pri" id="retry" style="flex:1">다시 시도</button>`; g('keep').onclick = renderHome; g('retry').onclick = renderUpload; }
}

async function boot() {
  if (!DEMO) { document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNew(); }); checkNew(); }
  if ('serviceWorker' in navigator && !DEMO && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if (DEMO) { user = { uid: 'demo' }; if (Q.get('demo') === 'login') return renderLogin(); if (Q.get('demo') === 'edit') { cur = newDraft(); cur.type = 'food'; cur.fields = { name: '성수 칼국수', area: '성수동', with: '가족', taste: '국물이 진하고 면이 쫄깃' }; cur.menu = [{ name: '바지락 칼국수', price: '10,000원' }, { name: '김치 만두', price: '6,000원' }]; cur.ratings = { overall: 4, taste: 4.5, price: 3.5 }; return renderEditor(); } return renderHome(); }
  try { await loadFB(); } catch (e) { return renderLogin('서버에 연결하지 못했어요.'); }
  FB.U.onAuthStateChanged(FB.auth, u => { user = u; if (u) { if (view === 'login' || view === 'home' || !cur) renderHome(); } else renderLogin(); });
}
boot();
})();
