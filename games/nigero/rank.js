// Hide and Chase のランキング（一覧ページに出すので、ゲーム本体 game.js とは分けて先に読み込む。12/9 に game.js から移した）
// window.NigeroRank を作る。game.js はこれを Rank として使う（submit・render）
(() => {
'use strict';
const $ = id => document.getElementById(id);
const T = (k, v) => (window.t ? window.t(k, v) : k);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// アカウントの id から、本人にも他人にも変えられない4ケタの番号を作る（例：3F9A）
function tagOf(uid) {
  let h = 0x811c9dc5;
  for (const ch of String(uid)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h >>> 16).toString(16).toUpperCase().padStart(4, '0');
}
function localTag() { // claude.ai 以外で開いたときは、端末ごとの番号
  let t = store.get('nigero.tag', '');
  if (!/^[0-9A-F]{4}$/.test(t)) { t = (Math.random() * 65536 | 0).toString(16).toUpperCase().padStart(4, '0'); store.set('nigero.tag', t); }
  return t;
}
function showMyTag(t) { const el = $('myTag'); if (el) el.textContent = '#' + t; }
const Rank = {
  rows: [], db: null, me: null, tag: '',
  render() {
    const rows = this.rows.slice(0, 10);
    const html = rows.length
      ? rows.map((r, i) => {
          const tg = r.uid ? tagOf(r.uid) : (r.tag || '');
          const mine = this.db ? r.uid === this.me : tg === this.tag;
          return `<li class="${mine ? 'me' : ''}"><span class="n">${i + 1}</span><span class="nm">${esc(r.name)}<small class="tg">#${esc(tg)}</small></span><span class="t">${(+r.best || 0).toFixed(1)} ${T('sec')}</span></li>`;
        }).join('')
      : `<li class="empty">${T('rankEmpty')}</li>`;
    document.querySelectorAll('.rankList').forEach(el => { el.innerHTML = html; });
    document.querySelectorAll('.rankNote').forEach(el => { el.textContent = T(this.db ? 'rankAll' : 'rankLocal'); });
  },
  loadLocal() {
    try { this.rows = JSON.parse(store.get('nigero.localRank', '[]')) || []; } catch (e) { this.rows = []; }
  },
  async init() {
    this.tag = localTag(); showMyTag(this.tag);
    this.loadLocal(); this.render();
    // claude.ai で開いたときだけ、みんなで共有するランキングを使う
    for (let i = 0; i < 20 && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 150));
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      this.me = await user.id();
      if (!this.me) return;
      this.db = db;
      this.tag = tagOf(this.me); showMyTag(this.tag);
      this.render();
      db.collection('ranking').orderBy('best', 'desc').limit(20).onSnapshot(
        snap => { this.rows = snap.docs.map(d => d.data()); this.render(); },
        () => {}
      );
    } catch (e) { this.db = null; }
  },
  async submit(name, t) {
    t = Math.round(t * 10) / 10;
    if (!this.db) { // この端末だけのランキング（番号ごとに最高記録）
      const i = this.rows.findIndex(r => r.tag === this.tag);
      if (i < 0) this.rows.push({ name, tag: this.tag, best: t });
      else { this.rows[i].name = name; if (t > this.rows[i].best) this.rows[i].best = t; }
      this.rows.sort((a, b) => b.best - a.best); this.rows = this.rows.slice(0, 20);
      store.set('nigero.localRank', JSON.stringify(this.rows)); this.render();
      return;
    }
    try {
      const ref = this.db.doc('ranking/' + this.me);
      const snap = await ref.get();
      const prev = snap.exists ? snap.data() : null;
      const best = Math.max(t, +(prev && prev.best) || 0);
      if (!prev || best !== prev.best || prev.name !== name || prev.tag !== this.tag) await ref.set({ uid: this.me, name, tag: this.tag, best, at: Date.now() });
    } catch (e) {
      const p = $('overText'); if (p) p.insertAdjacentHTML('beforeend', `<br><small>${T('rankFail')}</small>`);
    }
  }
};
window.NigeroRank = Rank;
Rank.init();
addEventListener('langchange', () => Rank.render());
})();
