{
// Katalog bilan bitta login. Bu ikki qiymat ochiq, ma'lumotni bazadagi qoidalar (baza.sql) himoya qiladi.
const URL_ = 'https://atnscmjrznnnctdzytiy.supabase.co', ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF0bnNjbWpyem5ubmN0ZHp5dGl5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQwMDkxNTQsImV4cCI6MjEwOTU4NTE1NH0.HFD4Dgn3oASkpZJKnG1Gu4nJ3Yqs3nx6UQJIBmaGT3w', DOMEN = 'lako.uz';
const KORISH = .85; // videoning shuncha qismi ko'rilsa, «ko'rildi»
const sb = supabase.createClient(URL_, ANON, { auth: { persistSession: true, autoRefreshToken: true } });

const $ = (s, r = document) => r.querySelector(s), asosiy = $('#asosiy');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const daq = t => `${Math.round(t / 60)} daqiqa`;
const KIM = { A: 'Menejer', M: 'Mijoz' };
const PLAY = '<svg viewBox="0 0 22 24" aria-hidden="true"><path d="M2 2l18 10L2 22z" fill="#183d30" stroke="#183d30" stroke-width="3" stroke-linejoin="round"/></svg>';
let KURS, HAMMA, TAYYOR, MEN, ASOS; // darslar, foydalanuvchi, shifr kaliti

// ---- shifr: matn va videolar faqat login qilgan xodimda ochiladi
const kalit = async nom => {
  const n = new TextEncoder().encode(nom), x = new Uint8Array(ASOS.length + n.length);
  x.set(ASOS); x.set(n, ASOS.length);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', x)).slice(0, 16);
};
async function matnOch() {
  const r = await fetch('data.enc', { cache: 'no-cache' });
  if (!r.ok) throw Error('data.enc ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  const k = await crypto.subtle.importKey('raw', await kalit('matn'), 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12))));
}
let hls;
async function videoOch(v, n, xato) {
  const asos = new URL(`v/${n}/`, location.href.split('#')[0]), r = await fetch(new URL('list.m3u8', asos), { cache: 'no-cache' });
  if (!r.ok) throw Error('list ' + r.status);
  const k = 'data:application/octet-stream;base64,' + btoa(String.fromCharCode(...await kalit('dars-' + n)));
  const m = (await r.text()).replace('URI="KALIT"', `URI="${k}"`).replace(/^(\d+\.ts)$/gm, x => new URL(x, asos).href);
  if (!v.isConnected) return;
  if (Hls.isSupported()) {
    hls = new Hls({ enableWorker: false, maxBufferLength: 40, backBufferLength: 60 });
    let urin = 0;
    hls.on(Hls.Events.ERROR, (_, e) => {
      if (!e.fatal) return;
      if (urin++ > 3) return xato();
      e.type === Hls.ErrorTypes.MEDIA_ERROR ? hls.recoverMediaError() : setTimeout(() => hls?.startLoad(), 1500);
    });
    hls.loadSource(URL.createObjectURL(new Blob([m], { type: 'application/vnd.apple.mpegurl' })));
    hls.attachMedia(v);
  } else v.src = 'data:application/vnd.apple.mpegurl;base64,' + btoa(m); // eski iPhone
}

// ---- natija: brauzerda va bazada
let H = {}, KEY;
const iflos = new Set(); let navbatT;
const hol = n => H.d[n] ||= { bol: [], joy: 0, bil: [] };
function saqla(n, tez) {
  if (n) { hol(n).vaqt = new Date().toISOString(); iflos.add(n); clearTimeout(tez ? navbatT : 0); if (tez || !navbatT) navbatT = setTimeout(yubor, tez ? 800 : 12000); }
  try { localStorage.setItem(KEY, JSON.stringify(H)); } catch {}
}
async function yubor() {
  clearTimeout(navbatT); navbatT = 0;
  const L = [...iflos]; if (!L.length || !MEN) return; iflos.clear();
  const { error } = await sb.from('akademiya_natija').upsert(L.map(n => ({ user_id: MEN.id, dars: +n, bol: H.d[n].bol, bil: H.d[n].bil, joy: H.d[n].joy, tugagan_at: H.d[n].tug || null, updated_at: H.d[n].vaqt })), { onConflict: 'user_id,dars' });
  if (error) { L.forEach(n => iflos.add(n)); navbatT = setTimeout(yubor, 30000); }
}
async function natijaOl() {
  KEY = 'lako-akademiya-' + MEN.id;
  try { H = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { H = {}; }
  H.d ||= {};
  const { data, error } = await sb.from('akademiya_natija').select('*').eq('user_id', MEN.id);
  if (error) throw error;
  const uzoq = Object.fromEntries(data.map(r => [r.dars, r]));
  for (const n of new Set([...Object.keys(H.d), ...Object.keys(uzoq)])) {
    const r = uzoq[n], l = H.d[n];
    if (!r) { iflos.add(+n); continue; }
    const yangi = !l?.vaqt || Date.parse(r.updated_at) >= Date.parse(l.vaqt);
    H.d[n] = { bol: [...new Set([...r.bol, ...(l?.bol || [])])], bil: yangi ? r.bil : l.bil, joy: yangi ? r.joy : l.joy, tug: r.tugagan_at || l?.tug || null, vaqt: yangi ? r.updated_at : l.vaqt };
    if (!yangi) iflos.add(+n);
  }
  saqla(); yubor();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) yubor(); });
const korildi = d => (H.d[d.n]?.bol.length || 0) >= Math.floor(d.tot / 5) * KORISH;
const bilindi = d => (H.d[d.n]?.bil.length || 0) >= d.savol.length;
const tugadi = d => d.tayyor && !!H.d[d.n]?.tug;
const ochiqmi = d => d.tayyor; // hamma dars ochiq, tartib faqat tavsiya
const joriy = () => TAYYOR.find(d => !tugadi(d));
const hisobla = () => { $('#hisob').textContent = `${TAYYOR.filter(tugadi).length} / ${HAMMA.length} dars`; };

// ---- bosh sahifa
function boshSahifa() {
  document.title = 'LAKO Akademiya';
  const j = joriy(), d = j || TAYYOR[0], boshlangan = Object.values(H.d).some(x => x.bol.length);
  const soat = Math.round(TAYYOR.reduce((a, x) => a + x.tot, 0) / 60);
  asosiy.innerHTML = `
  <section class="bosh"><div class="en">
    <div class="soz"><h1>Birinchi kundan birinchi buyurtmagacha</h1>
      <p>${HAMMA.length} ta dars${TAYYOR.length < HAMMA.length ? `, ${TAYYOR.length} tasi tayyor` : ''}: ${Math.floor(soat / 60)} soat ${soat % 60} daqiqa video. Tartib bilan ko‘ring: har dars keyingisiga tayyorlaydi.</p>
      <a class="tug oltin" href="#/dars/${d.n}">${!j ? 'Darslarni takrorlash' : boshlangan ? 'Davom etish' : 'Birinchi darsni boshlash'}</a></div>
    <a class="katta" href="#/dars/${d.n}"><img src="img/${d.n}.webp" alt="" width="1280" height="720">
      <span class="tag"><span class="play">${PLAY}</span><span><b>${d.n}-dars. ${esc(d.t)}</b><small>${esc(d.d)}, ${daq(d.tot)}</small></span></span></a>
  </div></section>
  <div class="en yol">${KURS.map(b => `
    <section class="bolim"><div><h2>${esc(b.nom)}<small>${esc(b.izoh)}</small></h2></div>
      <ol class="bekat">${b.dars.map(x => qator(x, j)).join('')}${b === KURS.at(-1) ? `
        <li class="yopiq"><span class="raqam">${belgi('kubok')}</span><div class="dars"><span class="bosh-kadr">Jonli mashq</span><div><h3>Rahbar bilan mashq suhbati</h3><p>ErpGo’da sinov bitimini ochasiz va rahbar bilan suhbat o‘ynaysiz</p></div></div></li>` : ''}</ol></section>`).join('')}
  </div>`;
}
const belgi = k => k === 'ha'
  ? '<svg width="26" viewBox="0 0 26 26" aria-label="Tugadi"><path d="M5 14l6 6L22 6" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  : '<svg width="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M3 5h20v12H13l-6 5v-5H3z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>';
function qator(d, j) {
  const o = ochiqmi(d), t = tugadi(d), h = H.d[d.n];
  const holat = !d.tayyor ? 'Tez orada' : t ? 'Tugadi' : h?.bol.length ? (korildi(d) ? 'Test qoldi' : `${mmss(h.joy)} da to‘xtagan`) : daq(d.tot);
  const ich = `${d.tayyor ? `<img src="img/${d.n}.webp" alt="" loading="lazy" width="168" height="95">` : '<span class="bosh-kadr">Video tayyorlanmoqda</span>'}
    <div><h3>${esc(d.t)}</h3><p>${esc(d.d)}</p></div><span class="vaqt">${holat}</span>`;
  return `<li class="${t ? 'tugadi' : d === j ? 'joriy' : o ? '' : 'yopiq'}"><span class="raqam">${t ? belgi('ha') : d.n}</span>${o
    ? `<a class="dars" href="#/dars/${d.n}">${ich}</a>` : `<div class="dars">${ich}</div>`}</li>`;
}

// ---- dars
function darsSahifa(n, t0) {
  const d = HAMMA.find(x => x.n === n);
  if (!d) return (location.hash = '#/');
  document.title = `${d.n}-dars. ${d.t}`;
  if (!ochiqmi(d)) {
    asosiy.innerHTML = `<div class="en ichki"><a class="orqa" href="#/">Hamma darslar</a><div class="dars-bosh"><h1>${d.n}-dars. ${esc(d.t)}</h1></div>
      <p class="kut">Bu darsning videosi tayyorlanmoqda.</p></div>`;
    return;
  }
  const h = hol(n), oxir = i => d.bob[i + 1]?.[1] ?? d.tot;
  const kor = new Set(h.bol);
  asosiy.innerHTML = `<div class="en ichki">
    <a class="orqa" href="#/">Hamma darslar</a>
    <div class="dars-bosh"><div><h1>${d.n}-dars. ${esc(d.t)}</h1><p>${esc(d.d)}</p></div><ul class="shart" id="shart"></ul></div>
    ${d.yangi ? `<div class="ogoh"><b>Qoida yangilandi</b><span>${esc(d.yangi)}</span></div>` : ''}
    <div class="sahna"><div>
      <div class="ekran"><video id="v" poster="img/${n}.webp" controls playsinline preload="metadata"></video></div>
      <div class="lenta" id="lenta">${d.bob.map((b, i) => `<button data-t="${b[1]}" style="flex:${oxir(i) - b[1]} 0 0" aria-label="${esc(b[0])}" title="${esc(b[0])}"><i><b></b></i></button>`).join('')}</div>
      <div class="pult"><span class="hozir" id="hozir">${esc(d.bob[0][0])}</span>
        <span class="tez" id="tez" role="group" aria-label="Tezlik">${[1, 1.25, 1.5].map(x => `<button data-x="${x}" aria-pressed="${x === (H.tez || 1)}">${x}×</button>`).join('')}</span></div>
    </div>
    <aside class="yon"><div class="tab" role="tablist"><button role="tab" id="tb" aria-controls="oyna" aria-selected="true">Bo‘limlar</button><button role="tab" id="tm" aria-controls="oyna" aria-selected="false">Dars matni</button></div><div class="oyna" id="oyna" role="tabpanel"></div></aside></div>
    <section class="savollar"><div><h2>Dars bo‘yicha test</h2><p class="izoh">Har savolda bitta to‘g‘ri javob bor. Tanlashingiz bilan to‘g‘ri yoki xatoligini ko‘rasiz, xato savollarni oxirida qayta yechasiz.</p><div class="nuqta" id="nuqta"></div></div><div class="karta" id="karta"></div></section>
    <div class="keyingi" id="keyingi"></div></div>`;

  const v = $('#v'), oyna = $('#oyna'), lenta = [...$('#lenta').children];
  let tab = 'b', oldBob = -1, oldSatr = -1, qolda = 0;
  const chiz = () => {
    $('#tb').ariaSelected = tab === 'b'; $('#tm').ariaSelected = tab === 'm';
    oyna.innerHTML = tab === 'b'
      ? d.bob.map(b => `<button data-t="${b[1]}"><time>${mmss(b[1])}</time><span>${esc(b[0])}</span></button>`).join('')
      : d.matn.map(m => `<button data-t="${m[0]}"><time>${mmss(m[0])}</time><span>${KIM[m[1]] ? `<span class="kim">${KIM[m[1]]}</span>` : ''}${esc(m[2])}${m[3] ? ' <mark>yangilangan qoida</mark>' : ''}</span></button>`).join('');
    oldBob = oldSatr = -1; oyna.scrollTop = 0; yur();
  };
  const top = (L, k, t) => { let i = L.length - 1; while (i > 0 && L[i][k] > t + .25) i--; return i; };
  function yur() {
    const t = v.currentTime || 0, b = top(d.bob, 1, t);
    lenta.forEach((e, i) => { $('b', e).style.width = `${Math.max(0, Math.min(1, (t - d.bob[i][1]) / (oxir(i) - d.bob[i][1]))) * 100}%`; });
    if (b !== oldBob) $('#hozir').textContent = d.bob[b][0];
    const i = tab === 'b' ? b : top(d.matn, 0, t);
    if (i !== oldSatr) {
      oyna.children[oldSatr]?.classList.remove('shu');
      const e = oyna.children[i]; e?.classList.add('shu');
      if (e && Date.now() - qolda > 4000) oyna.scrollTop = e.offsetTop - oyna.clientHeight / 3;
      oldSatr = i;
    }
    oldBob = b;
  }
  const otish = (t, oyna_ = true) => { v.currentTime = t; if (oyna_) v.play().catch(() => {}); };
  const shart = () => {
    const a = korildi(d) || !!h.tug, b = bilindi(d) || !!h.tug;
    if (a && b && !h.tug) { h.tug = new Date().toISOString(); saqla(n, true); }
    $('#shart').innerHTML = `<li class="${a ? 'ha' : ''}">${a ? 'Video ko‘rildi' : 'Videoni oxirigacha ko‘ring'}</li><li class="${b ? 'ha' : ''}">${b ? 'Test yechildi' : `Test: ${h.bil.length} / ${d.savol.length}`}</li>`;
    const k = HAMMA[HAMMA.indexOf(d) + 1], o = k && ochiqmi(k);
    $('#keyingi').innerHTML = !k ? '' : `<div><span>${k.tayyor ? 'Keyingi dars' : 'Tez orada'}</span><b>${k.n}-dars. ${esc(k.t)}</b></div>${o ? `<a class="tug" href="#/dars/${k.n}">Keyingi darsga o‘tish</a>` : '<span class="tug" aria-disabled="true">Hali yopiq</span>'}`;
    hisobla();
  };
  let tejam = 0;
  v.ontimeupdate = () => {
    yur();
    if (v.paused || v.seeking) return;
    const q = Math.floor(v.currentTime / 5), yangi = !kor.has(q);
    if (yangi) { const oldin = korildi(d); kor.add(q); h.bol = [...kor]; if (oldin !== korildi(d)) shart(); }
    if (Date.now() - tejam > 3000) { tejam = Date.now(); h.joy = v.currentTime; saqla(n); }
  };
  v.onseeked = yur;
  v.onpause = () => { h.joy = v.currentTime; saqla(n, true); };
  v.onended = () => { h.joy = 0; saqla(n, true); shart(); };
  v.onloadedmetadata = () => {
    v.playbackRate = H.tez || 1;
    const t = t0 ?? (h.joy < d.tot - 10 ? h.joy : 0);
    if (t > 0) v.currentTime = t;
  };
  const xato = () => { if (v.isConnected) $('.ekran').innerHTML = '<p class="kut">Video ochilmadi. Internetni tekshirib, sahifani yangilang.</p>'; };
  videoOch(v, n, xato).catch(xato);
  for (const e of [oyna, $('#lenta')]) e.onclick = ev => { const b = ev.target.closest('[data-t]'); if (b) otish(+b.dataset.t); };
  for (const x of ['wheel', 'touchmove']) oyna.addEventListener(x, () => { qolda = Date.now(); }, { passive: true });
  $('#tb').onclick = () => { tab = 'b'; chiz(); };
  $('#tm').onclick = () => { tab = 'm'; chiz(); };
  $('#tez').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; H.tez = v.playbackRate = +b.dataset.x; saqla(); for (const e of $('#tez').children) e.ariaPressed = e === b; };

  // test: 4 variantdan bittasi to'g'ri; h.bil = to'g'ri yechilgan savollar, xatosi keyin qayta beriladi
  const aralash = L => { for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
  let navbat, jami, togri, xatolar, tartib;
  const boshla = () => { navbat = d.savol.map((_, i) => i).filter(i => !h.bil.includes(i)); jami = navbat.length; togri = 0; xatolar = []; };
  const nuqta = shu => { $('#nuqta').innerHTML = d.savol.map((_, x) => `<i class="${h.bil.includes(x) ? 'ha' : xatolar.includes(x) ? 'yoq' : x === shu ? 'shu' : ''}"></i>`).join(''); };
  const karta = tanlov => {
    const i = navbat[0], K = $('#karta');
    nuqta(i);
    if (i === undefined) {
      const x = xatolar.length;
      K.innerHTML = x
        ? `<p class="sav">Natija: ${jami} ta savoldan ${togri} tasi to‘g‘ri</p><p>${x} ta savolda xato qildingiz. Shularni qayta yeching, test shunda tugaydi.</p><div class="tugs"><button class="tug" data-a="xato">Xato savollarni qayta yechish</button><button class="tug och" data-a="qayta">Testni boshidan boshlash</button></div>`
        : `<p class="sav">${jami ? `Natija: ${jami} ta savoldan ${togri} tasi to‘g‘ri` : 'Test yechilgan'}</p><p>Bu darsning hamma savoliga to‘g‘ri javob berdingiz.</p><div class="tugs"><button class="tug och" data-a="qayta">Testni qaytadan ishlash</button></div>`;
      return;
    }
    const [sav, izoh, var_] = d.savol[i], bor = tanlov !== undefined;
    if (!bor) tartib = aralash(var_.map((_, x) => x)); // var_[0] doim to'g'ri javob
    K.innerHTML = `<p class="nechta">${jami - navbat.length + 1}-savol, jami ${jami} ta</p><p class="sav">${esc(sav)}</p>
      <div class="variant">${tartib.map((x, k) => `<button data-v="${x}" ${bor ? 'disabled' : ''} class="${!bor ? '' : x === 0 ? 'togri' : x === tanlov ? 'xato' : ''}"><b>${'ABCD'[k]}</b><span>${esc(var_[x])}</span></button>`).join('')}</div>
      <div role="status">${bor ? `<p class="jav ${tanlov === 0 ? '' : 'xato'}"><b>${tanlov === 0 ? 'To‘g‘ri!' : 'Xato.'}</b> ${esc(izoh)}</p>` : ''}</div>
      ${bor ? `<div class="tugs"><button class="tug" data-a="keyin">${navbat.length > 1 ? 'Keyingi savol' : 'Natijani ko‘rish'}</button></div>` : ''}`;
  };
  $('#karta').onclick = ev => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.v !== undefined) {
      const x = +b.dataset.v, i = navbat[0];
      if (x === 0) { togri++; h.bil.push(i); saqla(n, true); } else xatolar.push(i);
      karta(x); if (x === 0) shart();
    } else {
      const a = b.dataset.a;
      if (a === 'keyin') navbat.shift();
      if (a === 'qayta') { h.bil = []; saqla(n, true); shart(); }
      if (a === 'qayta' || a === 'xato') boshla();
      karta();
    }
    ($('#karta .tug') || $('#karta .variant button'))?.focus({ preventScroll: true });
  };
  boshla();
  chiz(); karta(); shart();
}

// ---- qidiruv: sarlavha, dars matni va savollar
const tekis = s => s.toLowerCase().replace(/[‘’'`ʻʼ]/g, '');
const KIRIL = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'ts',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ў:'o',қ:'q',ғ:'g',ҳ:'h' };
function qidiruv(s) {
  document.title = 'Qidiruv';
  const soz = x => tekis(x).split(/\s+/).filter(Boolean), asl = soz(s), lotin = soz([...s.toLowerCase()].map(c => KIRIL[c] ?? c).join(''));
  const topar = (k, x) => { const y = tekis(x); return k.every(w => y.includes(w)); }, bor = x => topar(asl, x) || topar(lotin, x);
  const R = [];
  for (const d of HAMMA) {
    if (bor(d.t + ' ' + d.d)) R.push([d, null, d.d]);
    if (d.tayyor) for (const m of d.matn) if (bor(m[2])) R.push([d, m[0], m[2]]);
  }
  const ajrat = x => { // belgilangan so'z atrofidagi gap
    const y = tekis(x), xarita = [...x].reduce((a, c, i) => (/[‘’'`ʻʼ]/.test(c) || a.push(i), a), []);
    const k = [topar(asl, x) ? asl[0] : lotin[0]], p = y.indexOf(k[0]); if (p < 0) return esc(x);
    const a = xarita[p], b = xarita[p + k[0].length - 1] + 1, bosh = Math.max(0, a - 90), son = Math.min(x.length, b + 130);
    return (bosh ? '…' : '') + esc(x.slice(bosh, a)) + `<em>${esc(x.slice(a, b))}</em>` + esc(x.slice(b, son)) + (son < x.length ? '…' : '');
  };
  asosiy.innerHTML = `<div class="en topildi"><h1>${R.length ? `«${esc(s)}» bo‘yicha ${R.length} ta joy` : `«${esc(s)}» topilmadi`}</h1>${R.length ? '' : '<p>Boshqa so‘z bilan qidirib ko‘ring, masalan «chegirma» yoki «maket».</p>'}
    ${R.slice(0, 60).map(([d, t, x]) => `<a href="#/dars/${d.n}${t === null ? '' : `/${Math.floor(t)}`}"><span class="raqam">${d.n}</span><span><b>${esc(d.t)}</b> <small>${t === null ? '' : mmss(t)}</small><br>${ajrat(x)}</span></a>`).join('')}</div>`;
}

// ---- rahbar uchun: kim qayerda
async function natijalar() {
  document.title = 'Natijalar';
  asosiy.innerHTML = '<div class="en nat"><h1>Xodimlar natijasi</h1><p>Yuklanmoqda…</p></div>';
  const [p, r] = await Promise.all([sb.from('profiles').select('id,name,active').eq('active', true).order('name'), sb.from('akademiya_natija').select('user_id,dars,bil,joy,tugagan_at,updated_at')]);
  if (!location.hash.startsWith('#/natijalar')) return;
  if (p.error || r.error) { $('.nat p').textContent = 'Natijalar ochilmadi. Internetni tekshirib, sahifani yangilang.'; return; }
  const kun = t => new Date(t).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const L = p.data.map(u => { const x = r.data.filter(y => y.user_id === u.id); return { u, x, t: x.filter(y => y.tugagan_at).length, s: x.map(y => y.updated_at).sort().at(-1) }; })
    .sort((a, b) => b.t - a.t || (b.s || '').localeCompare(a.s || ''));
  $('.nat').innerHTML = `<h1>Xodimlar natijasi</h1><p>To‘q yashil: dars tugagan. Sariq: boshlangan, hali tugamagan.</p>${L.map(({ u, x, t, s }) => `
    <div class="odam"><div><b>${esc(u.name)}</b><small>${s ? `Oxirgi marta ${kun(s)}` : 'Hali boshlamagan'}</small></div>
    <div class="katak">${HAMMA.map(d => { const y = x.find(z => z.dars === d.n), h = y?.tugagan_at ? 'ha' : y ? 'bor' : ''; return `<i class="${h}" title="${d.n}-dars. ${esc(d.t)}: ${h === 'ha' ? 'tugagan ' + kun(y.tugagan_at) : h ? `boshlangan, test ${y.bil.length} / ${d.savol.length}` : 'boshlanmagan'}">${d.n}</i>`; }).join('')}</div>
    <span class="son">${t} / ${HAMMA.length}</span></div>`).join('')}`;
}

// ---- kirish
function kirish(xabar = '') {
  document.title = 'Kirish. LAKO Akademiya';
  for (const x of ['.qidir', '#men']) $(x).hidden = true;
  $('#hisob').textContent = '';
  asosiy.innerHTML = `<div class="kir"><form id="kf"><h1>LAKO Akademiya</h1><p>Katalog saytidagi login va parolingiz bilan kiring.</p>
    <label>Login<input id="kl" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
    <label>Parol<input id="kp" name="password" type="password" autocomplete="current-password" required></label>
    <p class="xato" id="kx" role="alert">${esc(xabar)}</p><button class="tug">Kirish</button><small>Login yo‘qmi yoki parol esdan chiqdimi? Rahbaringizga ayting.</small></form></div>`;
  $('#kf').onsubmit = async e => {
    e.preventDefault();
    const b = $('#kf .tug'); b.disabled = true; $('#kx').textContent = '';
    let l = $('#kl').value.trim().toLowerCase(); if (!l.includes('@')) l += '@' + DOMEN;
    const { data, error } = await sb.auth.signInWithPassword({ email: l, password: $('#kp').value });
    if (error) { b.disabled = false; $('#kx').textContent = /credentials/i.test(error.message) ? 'Login yoki parol noto‘g‘ri.' : 'Ulanib bo‘lmadi. Internetni tekshirib, yana urinib ko‘ring.'; return; }
    ochil(data.session);
  };
}
async function chiqish(xabar) { await yubor().catch(() => {}); MEN = null; await sb.auth.signOut({ scope: 'local' }).catch(() => {}); kirish(xabar); }
async function ochil(session) {
  if (!session) return kirish();
  asosiy.innerHTML = '<div class="en ichki"><p class="kut">Darslar ochilmoqda…</p></div>';
  try {
    const { data, error } = await sb.from('profiles').select('id,name,role,active').eq('id', session.user.id).maybeSingle();
    if (error) throw error;
    if (!data?.active) return chiqish('Hisobingiz hali faollashtirilmagan. Rahbaringizga ayting.');
    const k = await sb.from('akademiya_kalit').select('kalit').single();
    if (k.error) throw k.error;
    MEN = data; ASOS = Uint8Array.from(k.data.kalit.match(/../g), x => parseInt(x, 16));
    KURS = await matnOch(); HAMMA = KURS.flatMap(b => b.dars); TAYYOR = HAMMA.filter(d => d.tayyor);
    await natijaOl();
  } catch (e) {
    console.error(e);
    asosiy.innerHTML = '<div class="en ichki"><p class="kut">Darslar ochilmadi. Internetni tekshiring.<br><br><button class="tug" id="yana">Qayta urinish</button></p></div>';
    $('#yana').onclick = () => location.reload(); return;
  }
  const admin = MEN.role === 'admin';
  $('.qidir').hidden = $('#men').hidden = false; $('#natlink').hidden = !admin;
  yol();
}

// ---- yo'nalish
function yol() {
  if (!MEN) return;
  const v = $('#v'); if (v) v.pause();
  hls?.destroy(); hls = null;
  const [, a, b, c] = location.hash.split('/');
  if (a === 'dars') darsSahifa(+b, c === undefined ? undefined : +c);
  else if (a === 'qidir' && b) { let s = b; try { s = decodeURIComponent(b); } catch {} qidiruv(s); }
  else if (a === 'natijalar' && MEN.role === 'admin') natijalar();
  else boshSahifa();
  if (a !== 'qidir') $('#q').value = '';
  hisobla(); scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', yol);
let kut;
$('#q').oninput = e => { clearTimeout(kut); const s = e.target.value.trim(); kut = setTimeout(() => { if (s.length > 1) location.hash = `#/qidir/${encodeURIComponent(s.replaceAll('/', ' '))}`; else if (!s && location.hash.startsWith('#/qidir')) location.hash = '#/'; }, 250); };
$('.qidir').onsubmit = e => e.preventDefault();
$('#chiq').onclick = () => chiqish();
sb.auth.getSession().then(({ data }) => ochil(data.session));
}
