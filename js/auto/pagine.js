// ═══ TURNI AUTOMATICI · crea, controlla, metti nei turni, annulla (24/12/2026) ═══════════════
// Le prove si fanno solo in memoria (motore.js). L'unico punto che scrive nei turni è acWrite, l'unico che li toglie è
// acUndo: tutti e due chiedono la password del portale e lavorano in una transazione, cioè tutto o niente.
//   scrive solo caselle ancora vuote al momento di scrivere, da domani in poi, e solo se dall'ora della prova
//   nessuno ha cambiato i turni di quel periodo; tiene in admin_config/portale_creazione_<id> l'elenco esatto delle
//   caselle messe (per l'annulla) e in admin_config/portale_creazioni l'indice.
'use strict';
PA.ac = {};
const acOf = k => PA.ac[arKey(k)] = PA.ac[arKey(k)] || { toMode: 'fine', from: '', to: '', choice: lsGet('pa_ac_ops_' + k, {}) };
const acCur = () => acOf(PA.team);
const acToday = () => ymd(new Date());
const acNice = iso => { const d = AutoMotore.dateOf(iso); return d.getDate() + ' ' + d.toLocaleDateString('it-IT', { month: 'long' }) + ' ' + d.getFullYear(); };
const acShort = iso => { const d = AutoMotore.dateOf(iso); return MOD_WD[d.getDay()] + ' ' + d.getDate() + ' ' + MOD_MS[d.getMonth()]; };
const acRepN = r => Object.keys(r.rep || {}).length;
const acName = (S, id) => nice((S.ops.find(o => o.id === id) || {}).name || id);
const acMonths = (a, b) => { const out = []; for(let [y, m] = a.split('-').map(Number); y + '-' + String(m).padStart(2, '0') <= b.slice(0, 7); m === 12 ? (y++, m = 1) : m++) out.push(y + '-' + String(m).padStart(2, '0')); return out; };
// chiave di una casella, come nelle app: NOME__MESE-giorno
// saldo ore al 31 dicembre prima di from. Le ore dovute l'app le conta per giorno (6 ore lun–sab; autisti 7 h 12 lun–ven, tranne la
// settimana da diurnista con l'orario da 6 ore), il motore le divide sui sette giorni: se l'anno finisce a metà settimana si pareggia
function acStart(k, A, from) {
    const y = +from.slice(0, 4), d = (y - 1) + '-12-31', wd = (AutoMotore.dateOf(d).getDay() + 6) % 7, out = {}, m = (A.S.diurni.filter(x => x.from <= d).pop() || {}).m;
    Object.entries((A.fine || {})[y] || {}).forEach(([id, min]) => { if(!Number.isFinite(+min)) return;
        const six = k === 'inf' || (m === '07:00-13:00' && Array.from({ length: 7 }, (_, j) => AutoMotore.rawOf((A.S.cells[AutoMotore.addDays(d, j - wd)] || {})[id])).some(v => /^[mpr]$/.test(v)));
        out[id] = { d, min: Math.round(+min + (six ? Math.min(wd + 1, 6) * 360 : Math.min(wd + 1, 5) * 432) - (wd + 1) * 2160 / 7) }; });
    return out;
}
const acKey = (id, iso) => id + '__' + MOD_MONTHS[+iso.slice(5, 7) - 1] + '-' + +iso.slice(8);
const acShared = k => TEAMS[k].prova.ns === TEAMS[k].ufficiale.ns && TEAMS[k].prova.fb === TEAMS[k].ufficiale.fb;   // infermieri: prova e ufficiale leggono gli stessi turni
const acLive = k => PA.mode[k] === 'ufficiale' || acShared(k);
const acRedraw = () => { if(MPAGE[PA.page] && MPAGE[PA.page].cat.id === 'auto') rerender(); };

function acCells(ym, doc, into) {
    Object.entries((doc && doc.cells) || {}).forEach(([key, v]) => { const i = key.indexOf('__'), j = key.lastIndexOf('-'); if(i < 0 || MOD_MONTHS[+ym.slice(5) - 1] !== key.slice(i + 2, j)) return;
        const iso = ym + '-' + String(+key.slice(j + 1)).padStart(2, '0'); (into[iso] = into[iso] || {})[key.slice(0, i)] = v; });
    return into;
}
// legge i turni dal server: da cinque mesi fa (o da gennaio) a fine dell'anno prossimo
async function acLoad(k, force) {
    const A = acOf(k); if(A.wait && !force) return A.wait;
    A.loading = true; A.err = '';
    return A.wait = (async () => {
        try {
            const now = new Date(), b5 = ymd(new Date(now.getFullYear(), now.getMonth() - 5, 1)), jan = now.getFullYear() + '-01-01', first = b5 < jan ? b5 : jan, last = (now.getFullYear() + 1) + '-12-31', M = acMonths(first, last);
            const set = await (await cfgDoc(k, 'settings')).get({ source: 'server' }), C = set.exists ? set.data() : {};
            const docs = await Promise.all(M.map(async ym => (await cfgDoc(k, 'turni_' + ym)).get({ source: 'server' })));
            const rd = await (await cpRepDoc(k)).get({ source: 'server' }), rep = Object.assign({}, rd.exists && rd.data().turni); Object.keys(rep).forEach(d => { if(!rep[d]) delete rep[d]; });
            const cells = {}; docs.forEach((d, i) => { if(d.exists) acCells(M[i], d.data(), cells); });
            const oc = C.operatorConfig || {}, hid = n => { const h = (oc.hidden || {})[n]; return h && !(h.until && acToday() > h.until); }, names = (oc.baseNames || []).concat((oc.added || []).map(o => String(o && o.name || '').trim().toUpperCase()));
            const D = AR_TEAM[k], ops = [...new Set(names)].filter(n => n && !(oc.removed || {})[n] && !hid(n)).map(id => ({ id, name: (C.nameOverrides || {})[id] || id, contract: Number((oc.contract || {})[id]) || 36 }));
            const ord = (oc.order || []); ops.sort((a, b) => (ord.indexOf(a.id) + 1 || 999) - (ord.indexOf(b.id) + 1 || 999));
            A.S = { ops, cells, rep, first, last, cov: Object.assign({}, D.cov, C.coverageMin || {}), maxFerie: D.maxFerie, diurni: D.diurni, custom: C.customCodes || {} };
            // saldo ore di fine anno, lo stesso del calendario: lo tiene aggiornato l'app (anno_AAAA)
            A.fine = {}; await Promise.all([now.getFullYear() - 1, now.getFullYear()].map(async y => { const d = await (await cfgDoc(k, 'anno_' + y)).get({ source: 'server' }); A.fine[y + 1] = (d.exists && d.data().saldoFine) || {}; }));
            A.year = C.activeYear || now.getFullYear(); A.fire = C.dataSource === 'firebase'; A.at = Date.now();
            acSetup(k); A.res = A.chk = null;
        } catch(e) { console.warn('Turni automatici:', e); A.err = e.code || e.message; A.wait = null; }
        A.loading = false; acRedraw();
    })();
}
function acSetup(k) { const A = acOf(k); AutoMotore.roster(A.S, acToday(), A.choice); const f = AutoMotore.firstEmpty(A.S, AutoMotore.addDays(acToday(), 1)); A.first = f.from; A.loose = f.loose; }
function acRange(k) {
    const A = acOf(k), min = AutoMotore.addDays(acToday(), 1); if(A.toMode === 'mese') { if(!A.mese) return null; const a = A.mese + '-01', b = ymd(new Date(+A.mese.slice(0, 4), +A.mese.slice(5), 0)); return b >= min && b <= A.S.last ? { from: a < min ? min : a, to: b } : null; }
    const from = A.from && A.from >= min ? A.from : A.first; if(!from) return null;
    const to = A.toMode === 'data' ? A.to : from.slice(0, 4) + '-12-31'; return to && to >= from && to <= A.S.last ? { from, to } : null;
}
function acSet(f, v) { const A = acCur(); A[f] = v; if(f === 'toMode' && v === 'mese' && !A.mese) A.mese = (A.from || A.first || AutoMotore.addDays(acToday(), 1)).slice(0, 7); if(f === 'toMode' && v === 'data' && !A.to && A.first) A.to = AutoMotore.addDays(A.from || A.first, 90); if(f !== 'month') A.res = null; rerender(); }
function acOp(id, on) { const A = acCur(); A.choice[id] = on; lsSet('pa_ac_ops_' + PA.team, A.choice); acSetup(PA.team); A.res = null; rerender(); }

// ── motore nel Worker: una prova alla volta ──
let acW = null;
function acRunWorker(what, S, tick) {
    if(acW) acW.terminate();
    return new Promise((ok, no) => {
        const w = acW = new Worker('js/auto/worker.js?v=4'), end = () => { w.terminate(); if(acW === w) acW = null; };
        w.onmessage = e => { const m = e.data; if(m.p !== undefined) { tick && tick(m.p); return; } end(); m.err ? no(new Error(m.err)) : ok(m.ok); };
        w.onerror = e => { end(); no(new Error(e.message || 'il motore non si è avviato')); };
        w.postMessage({ what, S });
    });
}
async function acTry() {
    const k = PA.team, A = acOf(k); if(A.busy) return; A.busy = true; A.prog = 0; A.res = null; rerender();
    try {
        await Promise.all([acLoad(k, true), arLoad(k)]); if(A.err) throw new Error(A.err);
        const R = PA.ar[arKey(k)]; if(R.err) throw new Error('regole non lette: ' + R.err);
        const g = acRange(k); if(!g) throw new Error('scegli un periodo valido');
        const L = arList(k), S = Object.assign({}, A.S, g, A.toMode === 'mese' || A.from ? {} : { repFrom: [g.from, AutoMotore.firstRep(A.S, AutoMotore.addDays(acToday(), 1))].filter(Boolean).sort()[0] }, { start: acStart(k, A, g.from), order: L.map(x => ({ id: x.id, on: x.on })) });
        const res = await acRunWorker('create', S, p => { A.prog = p; const b = $('#ac-bar'); if(b) b.style.width = Math.round(p * 100) + '%'; });
        A.res = Object.assign(res, { S, sig: arSig(L), at: Date.now(), key: arKey(k) }); A.month = g.from.slice(0, 7);
    } catch(e) { console.error(e); toast('Prova non riuscita: ' + e.message, true); }
    A.busy = false; acRedraw();
}
async function acCheck() {
    const k = PA.team, A = acOf(k); if(A.busy) return; A.busy = true; A.chk = null; rerender();
    try { await Promise.all([acLoad(k, true), arLoad(k)]); if(A.err) throw new Error(A.err);
        const from = acToday(), to = A.first ? AutoMotore.addDays(A.first, -1) : A.S.last, L = arList(k); if(to < from) throw new Error('non ci sono turni completi da controllare');
        const S = Object.assign({}, A.S, { from, to, order: L.map(x => ({ id: x.id, on: x.on })) }); A.chk = Object.assign(await acRunWorker('check', S), { S, at: Date.now() });
    } catch(e) { toast('Controllo non riuscito: ' + e.message, true); }
    A.busy = false; acRedraw();
}

// ── scrittura ──
// conferma con la password del portale: chi trova il portale già aperto su un telefono non può toccare i turni
function acPassword(title, html, label, danger) {
    return new Promise(res => {
        const m = $('#modal'), end = v => { m.classList.remove('open'); m.innerHTML = ''; m.onclick = null; res(v); };
        m.innerHTML = `<form class="modal-card" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${html}<label class="ac-pw"><span>Password del portale</span><input type="password" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"></label><div class="gate-err" role="alert"></div><div class="modal-act"><button type="button" class="btn" data-x="1">Annulla</button><button class="btn ${danger ? 'danger' : 'primary'}">${esc(label)}</button></div></form>`;
        m.classList.add('open'); m.onclick = e => { if(e.target === m || e.target.closest('[data-x]')) end(false); };
        const f = m.querySelector('form'), i = m.querySelector('input'); i.focus();
        f.onsubmit = async e => { e.preventDefault(); if(await sha256('portale118|' + i.value.trim().toLowerCase()) === PA_PW_H) end(true); else { i.value = ''; f.querySelector('.gate-err').textContent = 'Password sbagliata'; } };
    });
}
const acNorm = c => { if(!c) return '|'; const h = c.customMinutes, p = c.perm; return String(c.v || '').trim().replace(/^-$/, '') + '|' + AutoMotore.subOf(c) + (h !== undefined && h !== null && h !== '' ? '|h' + h : '') + (p && +p.h > 0 ? '|' + p.k + p.h : ''); };
const acWho = () => 'Portale Admin · ' + deviceLabel(navigator.userAgent);
const acLog = (tx, ref, id, note, year) => tx.set(ref, { entries: { [id]: { t: new Date().toISOString(), who: acWho(), note, year, mode: 'firebase', items: [] } } }, { merge: true });
// avvertimento: dove finiscono i turni quando si preme «Metti nei turni» (rosso se sono quelli veri)
function acWarn(k, short) {
    const live = acLive(k), who = k === 'inf' ? 'infermieri' : 'autisti';
    const h = live ? 'ATTENZIONE: SCRIVE NEI TURNI UFFICIALI' : 'Sei sull’app di prova';
    const t = !live ? '«Metti nei turni» scrive solo nell’app di prova: i turni ufficiali non cambiano.'
        : `«Metti nei turni» scrive nel calendario vero degli ${who}: lo vedono tutti subito.` + (acShared(k) ? ' Anche se il portale è su «Prova», perché le due app usano gli stessi turni.' : '');
    return `<div class="ac-warn${live ? ' live' : ''}" role="note">${ico(live ? 'warning' : 'info')}<div><b>${h}</b><p>${t}</p>${short ? '' : '<p>«Prova la creazione» invece non scrive niente: usala quanto vuoi.</p>'}</div></div>`;
}
const nRepOk = r => acRepN(r) ? ` e ${fmtN(acRepN(r))} reperibilità` : '';
async function acWrite() {
    const k = PA.team, A = acOf(k), r = A.res; if(!r || !r.n || A.busy) return;
    if(r.key !== arKey(k) || r.sig !== arSig(arList(k))) { toast('Le regole sono cambiate dopo questa prova: rifalla.', true); return; }
    if(!A.fire) { toast('Questa app non tiene i turni su Firebase: non posso scrivere.', true); return; }
    const gold = acGold(k, r);
    if(!(await acPassword('Mettere i turni creati?', `<p><b>${fmtN(r.n)} caselle${acRepN(r) ? ` e ${fmtN(acRepN(r))} reperibilità` : ''}</b>, dal ${acNice(r.from)} al ${acNice(r.to)}.</p>${acWarn(k, true)}<p>Quello che è già scritto non cambia. Chi ha le notifiche accese riceve un avviso «Nuovi turni».${gold ? ` <b class="err-t">${gold === 1 ? 'Resta' : 'Restano'} ${plur(gold, 'caso', 'casi')} da sistemare a mano</b> nelle regole d’oro.` : ''} Potrai annullare da «Creazioni fatte».</p>`, 'Mettili nei turni'))) return;
    if(A.res !== r || r.key !== arKey(k) || r.from <= acToday()) { toast('La prova non è più valida: rifalla.', true); return; }
    A.busy = 'write'; rerender();
    try {
        const db = await fdb(T(k).fb), S = r.S, id = Date.now().toString(36), M = acMonths(AutoMotore.addDays(r.from, -14), r.to), refs = await Promise.all(M.map(ym => cfgDoc(k, 'turni_' + ym))), adm = await arAdmin(k), logRef = await cfgDoc(k, 'log_' + acToday()), now = new Date().toISOString(), repRef = await cpRepDoc(k), nRep = acRepN(r);
        const people = S.ops.map(o => o.id);
        await db.runTransaction(async tx => {
            const [rd, ...docs] = await Promise.all([tx.get(repRef), ...refs.map(x => tx.get(x))]), curRep = (rd.exists && rd.data().turni) || {}, fresh = {}; docs.forEach((d, i) => { if(d.exists) acCells(M[i], d.data(), fresh); });
            // 1. i turni sono ancora quelli della prova?
            let ch = 0; for(let d = AutoMotore.addDays(r.from, -14); d <= r.to; d = AutoMotore.addDays(d, 1)) people.forEach(p => { if(acNorm((fresh[d] || {})[p]) !== acNorm((S.cells[d] || {})[p])) ch++; });
            if(ch) throw new Error(`nel frattempo qualcuno ha cambiato ${plur(ch, 'casella', 'caselle')}. Non ho scritto niente: rifai la prova`);
            Object.keys(r.rep || {}).forEach(d => { if(curRep[d] || d <= acToday() || !people.includes(r.rep[d])) throw new Error('nel frattempo qualcuno ha messo un reperibile il ' + acShort(d) + '. Non ho scritto niente: rifai la prova'); });
            // 2. solo caselle vuote, da domani in poi
            const by = {}, dash = []; let n = 0;
            Object.entries(r.cells).forEach(([p, row]) => Object.entries(row).forEach(([iso, c]) => {
                const cur = (fresh[iso] || {})[p]; if(iso <= acToday() || iso < r.from || iso > r.to || !AutoMotore.isFree(cur) || !/^(M|P|N|SM|R|M\+N|m|p|r)$/.test(c)) throw new Error('una casella non è più vuota (' + p + ', ' + iso + '). Non ho scritto niente');
                if(cur && String(cur.v || '').trim() === '-') dash.push(acKey(p, iso) + '@' + iso.slice(0, 7));
                (by[iso.slice(0, 7)] = by[iso.slice(0, 7)] || {})[acKey(p, iso)] = AutoMotore.cellOf(c); n++; }));
            if(n !== r.n) throw new Error('i conti non tornano. Non ho scritto niente');
            // 3. turni, elenco per l'annulla, indice e registro: tutto insieme o niente
            M.forEach((ym, i) => { if(by[ym]) tx.set(refs[i], { cells: by[ym], updatedAt: now }, { merge: true }); });
            if(nRep) tx.set(repRef, { turni: r.rep, updatedAt: now }, { merge: true });
            const info = { at: now, by: acWho(), ns: T(k).ns, team: k, from: r.from, to: r.to, n, nRep, gold, state: 'scritta' };
            tx.set(adm.doc('portale_creazione_' + id), Object.assign({ cells: JSON.stringify(by), dash, rep: JSON.stringify(r.rep || {}) }, info));
            tx.set(adm.doc('portale_creazioni'), { items: { [id]: info } }, { merge: true });
            acLog(tx, logRef, 'pa' + id, `Creazione automatica dal portale: ${n} caselle vuote riempite${nRep ? ` e ${nRep} reperibilità` : ''}, dal ${acNice(r.from)} al ${acNice(r.to)}`, A.year);
        });
        audit(`Turni automatici: messe ${r.n} caselle dal ${r.from} al ${r.to}`, k);
        // la linea rossa dell'app segna da dove comincia la parte creata (se non riesce, i turni sono comunque a posto)
        cfgDoc(k, 'bibbia_turni').then(async ref => { const d = await ref.get(), l = d.exists && (d.data().gen || {}).linea; if(!l || r.from < l) await ref.set({ gen: { linea: r.from, lineaAt: now, lineaBy: acWho() } }, { merge: true }); }).catch(e => console.warn('Linea rossa:', e.code));
        A.res = null; A.wait = null; A.list = null; A.busy = false; toast(`${fmtN(r.n)} caselle${nRepOk(r)} messe nei turni.`); go('creazioni');
    } catch(e) { console.error(e); A.busy = false; acRedraw(); acFail('Turni non scritti', e); }
}
function acFail(title, e) { const c = e.code || ''; ask(title, c === 'permission-denied' ? 'Firebase ha rifiutato la scrittura: non è cambiato niente.' : c === 'unavailable' ? 'Manca la connessione: non è cambiato niente.' : (e.message || c) + '.', 'Ho capito'); }

// ── creazioni fatte e annulla ──
async function acList(k) { const A = acOf(k); A.list = 'wait'; try { const d = await (await arAdmin(k)).doc('portale_creazioni').get(); A.list = Object.entries((d.exists && d.data().items) || {}).map(([id, x]) => Object.assign({ id }, x)).filter(x => x.ns === T(k).ns && x.team === k).sort((a, b) => b.at < a.at ? -1 : 1); } catch(e) { A.list = { err: e.code || e.message }; } acRedraw(); }
async function acUndo(id) {
    const k = PA.team, A = acOf(k), x = Array.isArray(A.list) && A.list.find(v => v.id === id); if(!x || x.state !== 'scritta' || A.busy) return;
    if(!(await acPassword('Togliere questi turni?', `<p>Tornano vuote le caselle${x.nRep ? ' e le reperibilità' : ''} messe da questa creazione, dal ${acNice(x.from)} al ${acNice(x.to)}. ${acLive(k) ? 'Cambiano i turni UFFICIALI.' : 'Cambia solo l’app di PROVA.'}</p><p>Restano come sono i giorni già passati, oggi, e le caselle che qualcuno ha cambiato dopo.</p>`, 'Togli i turni creati', true))) return;
    A.busy = 'undo'; rerender(); let off = 0, kept = 0, offR = 0;
    try {
        const db = await fdb(T(k).fb), adm = await arAdmin(k), rec = adm.doc('portale_creazione_' + id), M = acMonths(x.from, x.to), refs = await Promise.all(M.map(ym => cfgDoc(k, 'turni_' + ym))), logRef = await cfgDoc(k, 'log_' + acToday()), now = new Date().toISOString(), repRef = await cpRepDoc(k);
        await db.runTransaction(async tx => {
            off = 0; kept = 0; offR = 0; const [R, rd, ...docs] = await Promise.all([tx.get(rec), tx.get(repRef), ...refs.map(r => tx.get(r))]); if(!R.exists || R.data().state !== 'scritta' || R.data().ns !== T(k).ns) throw new Error('questa creazione è già stata annullata');
            const by = JSON.parse(R.data().cells), dash = new Set(R.data().dash || []), wr = [];
            Object.keys(by).forEach(ym => { const i = M.indexOf(ym), cur = docs[i] && docs[i].exists ? docs[i].data().cells || {} : {}, out = {};
                Object.entries(by[ym]).forEach(([key, v]) => { const iso = ym + '-' + key.slice(key.lastIndexOf('-') + 1).padStart(2, '0'); if(iso <= acToday() || acNorm(cur[key]) !== acNorm(v)) { kept++; return; } out[key] = { v: dash.has(key + '@' + ym) ? '-' : '', subV: '' }; off++; });
                if(Object.keys(out).length) wr.push([refs[i], out]); });
            // reperibilità: solo quelle ancora uguali a com’erano state messe e senza cessioni
            const mine = JSON.parse(R.data().rep || '{}'), RD = rd.exists ? rd.data() : {}, ced = Object.keys(RD.cessioni || {}), outR = {};
            Object.keys(mine).forEach(d => { const nx = AutoMotore.addDays(d, 1); if(d <= acToday() || (RD.turni || {})[d] !== mine[d] || ced.some(c => [d + '_2', d + '_3', nx + '_0', nx + '_1'].includes(c))) return; outR[d] = ''; offR++; });
            if(offR) tx.set(repRef, { turni: outR, updatedAt: now }, { merge: true });
            wr.forEach(([ref, cells]) => tx.set(ref, { cells, updatedAt: now }, { merge: true }));
            const st = { state: 'annullata', undoAt: now, off, kept }; tx.set(rec, st, { merge: true }); tx.set(adm.doc('portale_creazioni'), { items: { [id]: st } }, { merge: true });
            acLog(tx, logRef, 'pu' + id, `Creazione automatica annullata dal portale: ${off} caselle${offR ? ` e ${offR} reperibilità` : ''} di nuovo vuote${kept ? `, ${kept} caselle lasciate com’erano` : ''}`, A.year || +x.from.slice(0, 4));
        });
        audit(`Turni automatici: annullata la creazione dal ${x.from} al ${x.to} (${off} caselle)`, k);
        cfgDoc(k, 'bibbia_turni').then(async ref => { const d = await ref.get(); if(d.exists && (d.data().gen || {}).linea === x.from) await ref.set({ gen: { linea: '' } }, { merge: true }); }).catch(() => {});
        toast(`${fmtN(off)} caselle${offR ? ` e ${fmtN(offR)} reperibilità` : ''} di nuovo vuote${kept ? `, ${fmtN(kept)} lasciate com’erano` : ''}.`);
    } catch(e) { console.error(e); acFail('Annulla non riuscito', e); }
    A.busy = false; A.wait = null; A.res = null; A.list = null; acRedraw();
}
function page_creazioni() {
    const k = PA.team, A = acOf(k); if(!A.list) acList(k); if(!A.list || A.list === 'wait') return loading('Leggo le creazioni…');
    if(A.list.err) return empty('error', 'Non riesco a leggere: ' + esc(A.list.err), 'err');
    if(!A.list.length) return empty('event_available', 'Dal portale non sono ancora stati creati turni per questa squadra.');
    return card('', '', A.list.map(x => { const on = x.state === 'scritta', past = x.to <= acToday(); return `<div class="rowi"><div><b>Dal ${acNice(x.from)} al ${acNice(x.to)}</b><small>${fmtN(x.n)} caselle${x.nRep ? ` e ${fmtN(x.nRep)} reperibilità` : ''}, messe il ${when(ms(x.at))}</small>${on ? '' : `<small>Annullata il ${when(ms(x.undoAt))}: ${fmtN(x.off)} caselle di nuovo vuote${x.kept ? `, ${fmtN(x.kept)} lasciate com’erano` : ''}</small>`}</div>${on && !past ? `<button class="btn danger-ghost" ${A.busy ? 'disabled' : ''} onclick="acUndo(${jsq(x.id)})">${ico(A.busy ? 'progress_activity' : 'undo', A.busy ? 'spin' : '')}Annulla</button>` : pill(on ? 'conclusa' : 'annullata', on ? 'ok' : '')}</div>`; }).join(''));
}

// ── pagine ──
const acGold = (k, r) => arList(k).filter(x => x.on && x.liv === 'oro' && x.id !== 'mn-ultima' && r.after.rules[x.id]).reduce((a, x) => a + r.after.rules[x.id].ex.length, 0);
// esito regola per regola, nell'ordine della classifica
function acRules(k, rep, S, created) {
    const none = { 'equita365': 1, 'festivi-media': 1 }, L = arList(k).filter(x => x.on && rep.rules[x.id]);
    return L.map(x => { const v = rep.rules[x.id], list = v.ex, n = list.length || (created && v.old ? 0 : v.n), tone = none[x.id] || !n ? 'ok' : x.liv === 'oro' && x.id !== 'mn-ultima' ? 'err' : 'warn', id = 'x-' + x.id, op = arOpen.has(id);
        const unit = x.id === 'riposo-extra' ? ['settimana fuori', 'settimane fuori'] : x.id === 'domeniche' ? ['domenica di differenza', 'domeniche di differenza'] : x.id === 'weekend-liberi' ? ['fine settimana di differenza', 'fine settimana di differenza'] : x.id === 'mn-ultima' ? ['volta', 'volte'] : ['caso', 'casi'];
        const lab = none[x.id] ? 'vedi i numeri' : x.id === 'mn-ultima' && !n ? 'mai usata' : n ? plur(n, ...unit) : 'rispettata', was = v.oldEx || [], more = list.length + was.length > 0, li = ([d, p, t]) => `<li><time>${acShort(d)}</time> ${p ? esc(acName(S, p)) : ''} ${esc(t || '')}</li>`;
        return `<div class="ac-r t-${tone}"><button ${more ? `aria-expanded="${op}" onclick="arToggleOpen('${id}')"` : 'disabled'}><i style="background:${BB_LIV[x.liv].c}" title="${BB_LIV[x.liv].l}"></i><span><b>${esc(x.s)}</b>${v.txt ? `<small>${esc(v.txt)}</small>` : ''}${v.old ? `<small>${plur(v.old, 'altro caso era', 'altri casi erano')} già nei turni scritti</small>` : ''}</span><em>${ico(tone === 'ok' ? 'check_circle' : tone === 'err' ? 'error' : 'warning')}${lab}</em>${more ? ico(op ? 'expand_less' : 'expand_more') : ''}</button>
            ${op ? `<ul>${list.slice(0, 40).map(li).join('')}${list.length > 40 ? `<li>e altri ${list.length - 40}</li>` : ''}${was.length ? `<li><b>Già nei turni scritti</b></li>${was.slice(0, 40).map(li).join('')}${was.length > 40 ? `<li>e altri ${was.length - 40}</li>` : ''}` : ''}</ul>` : ''}</div>`; }).join('');
}
const acH = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1).replace('.', ',');
function acPeople(rep, S) {
    return `<div class="ac-sc"><table class="ac-p"><thead><tr><th>Nome</th><th>Notti</th><th>Domeniche libere</th><th>Festivi lavorati</th><th>Mattina + notte</th>${rep.people.some(p => p.rep !== undefined) ? '<th>Reperibilità</th><th>di cui festive</th>' : ''}<th>Saldo ore</th></tr></thead><tbody>${rep.people.map(p => `<tr><th>${esc(acName(S, p.id))}</th><td>${p.nights}</td><td>${p.sun}</td><td>${p.hol} su ${p.holAv}</td><td>${p.mn}</td>${p.rep !== undefined ? `<td>${p.learn ? '–' : p.rep}</td><td>${p.learn ? '–' : p.repF}</td>` : ''}<td class="${Math.abs(p.end) > 7 ? 'bad' : ''}">${acH(p.end)}</td></tr>`).join('')}</tbody></table></div>`;
}
// calendario di un mese: persone in riga, giorni in colonna. Le caselle create sono piene, quelle già scritte solo contornate
function acGrid(A, r) {
    requestAnimationFrame(() => { const b = $('#ac-grid'), c = b && b.querySelector('th.cut'); if(c) b.scrollLeft = c.offsetLeft - b.querySelector('thead th').offsetWidth - 30; });   // si apre dal primo giorno creato
    const S = r.S, ym = A.month, y = +ym.slice(0, 4), m = +ym.slice(5), nd = new Date(y, m, 0).getDate(), days = Array.from({ length: nd }, (_, i) => ym + '-' + String(i + 1).padStart(2, '0')), M = acMonths(r.from, r.to), at = M.indexOf(ym);
    const i0 = AutoMotore.dateOf(r.from), idx = d => Math.round((AutoMotore.dateOf(d) - i0) / 864e5), cnt = d => { const i = idx(d); return i >= 0 && r.after.days[i] ? r.after.days[i] : null; }, need = r.after.need, off = d => AutoMotore.dateOf(d).getDay() === 0 || AutoMotore.isHol(d);
    const cls = d => (off(d) ? ' fes' : '') + (d === r.from ? ' cut' : '');
    const isRep = (o, d) => ((r.rep || {})[d] || (S.rep || {})[d]) === o.id ? ' rep' : '';
    const cell = (o, d) => { const n = (r.cells[o.id] || {})[d]; if(n) return `<td class="new${cls(d)}${isRep(o, d)}"><span class="mc mc-${n.replace(/\W/g, '')}">${n === 'SM' ? 'S' : n === 'F' ? 'NG' : n}</span></td>`;
        const c = (S.cells[d] || {})[o.id]; if(AutoMotore.isFree(c)) return `<td class="${cls(d)}"></td>`; const s = AutoMotore.subOf(c), ab = MOD_SUB[s], v = AutoMotore.rawOf(c), t = ab ? s.toUpperCase() : v.length > 3 ? v.slice(0, 2) + '.' : v; return `<td class="old${cls(d)}${isRep(o, d)}" title="${esc(ab || MOD_CODE[v] || v)}">${esc(t)}</td>`; };
    const tot = (f, l, q) => `<tr class="tot"><th>${l}</th>${days.map(d => { const c = cnt(d); return `<td class="${(c && c[f] < q ? 'bad' : '') + cls(d)}">${c ? c[f] : ''}</td>`; }).join('')}</tr>`;
    return `<div class="ac-m"><button class="icon-btn" aria-label="Mese prima" ${at > 0 ? '' : 'disabled'} onclick="acSet('month','${M[at - 1] || ym}')">${ico('chevron_left')}</button><b>${nice(MOD_MONTHS[m - 1])} ${y}</b><button class="icon-btn" aria-label="Mese dopo" ${at < M.length - 1 ? '' : 'disabled'} onclick="acSet('month','${M[at + 1] || ym}')">${ico('chevron_right')}</button></div>
        <div class="ac-sc" id="ac-grid"><table class="ac-g"><thead><tr><th></th>${days.map(d => `<th class="${cls(d)}">${+d.slice(8)}<small>${MOD_WD[AutoMotore.dateOf(d).getDay()][0]}</small></th>`).join('')}</tr></thead><tbody>${S.ops.map(o => `<tr><th>${esc(nice(o.name))}</th>${days.map(d => cell(o, d)).join('')}</tr>`).join('')}${tot('m', 'Mattina', need.M)}${tot('p', 'Pomeriggio', need.P)}${tot('n', 'Notte', need.N)}</tbody></table></div>
        <div class="lg"><span><span class="mc mc-M">M</span> creato adesso</span><span><span class="ac-old">M</span> già scritto, non cambia</span><span><i class="ac-rk"></i>reperibile</span><span><i style="background:#dc2626;width:3px;height:14px;margin-right:6px;vertical-align:-2px"></i>da qui in poi creati</span></div>`;
}
function page_crea() {
    const k = PA.team, A = acOf(k); if(!A.wait && !A.err) acLoad(k); arLoad(k); const R = PA.ar[arKey(k)];
    if(A.err) return empty('error', 'Non riesco a leggere i turni: ' + esc(A.err), 'err') + `<div class="toolbar"><button class="btn" onclick="acLoad('${k}',true);rerender()">${ico('refresh')}Riprova</button></div>`;
    if(!A.S || (A.loading && !A.busy) || !R || R.loading) return loading('Leggo i turni e le regole…');
    if(R.err) return empty('error', 'Non riesco a leggere le regole: ' + esc(R.err), 'err');
    const S = A.S, g = acRange(k), min = AutoMotore.addDays(acToday(), 1), inn = S.ops.filter(o => o.in), out = S.ops.filter(o => !o.in), r = A.res, dis = A.busy ? 'disabled' : '';
    const opRow = o => `<label class="ac-op${o.lock ? ' off' : ''}"><input type="checkbox" ${o.in ? 'checked' : ''} ${o.lock || A.busy ? 'disabled' : ''} onchange="acOp(${jsq(o.id)},this.checked)"><span><b>${esc(nice(o.name))}</b>${o.why || o.since || o.learn ? `<small>${esc(o.why || (o.learn ? 'in affiancamento: non conta nella copertura, niente notti né reperibilità' : 'dal ' + acNice(o.since)))}</small>` : ''}</span></label>`;
    let html = acWarn(k) + card('1. Che periodo', '', `<div class="ac-f">${A.toMode === 'mese' ? '' : `<label><span>Dal giorno</span><input type="date" min="${min}" max="${S.last}" value="${A.from || A.first}" ${dis} onchange="acSet('from',this.value)"></label>`}<div><span>${A.toMode === 'mese' ? 'Periodo' : 'Fino a'}</span>${segBtns(A.toMode, [['fine', 'Fine ' + (A.from || A.first || acToday()).slice(0, 4)], ['data', 'Una data'], ['mese', 'Un mese solo']], "acSet('toMode',$)")}</div>${A.toMode === 'mese' ? `<label><span>Mese</span><select class="sel" ${dis} onchange="acSet('mese',this.value)">${acMonths(min, S.last).map(m => `<option value="${m}" ${A.mese === m ? 'selected' : ''}>${nice(MOD_MONTHS[+m.slice(5) - 1])} ${m.slice(0, 4)}</option>`).join('')}</select></label>` : ''}${A.toMode === 'data' ? `<label><span>Ultimo giorno</span><input type="date" min="${A.from || A.first || min}" max="${S.last}" value="${A.to}" ${dis} onchange="acSet('to',this.value)"></label>` : ''}</div>
            <p class="muted">${A.first ? `Da ${acShort(A.first)} ${A.first.slice(0, 4)} in poi c’è ogni giorno qualche casella vuota.` : 'I turni sono già completi fino alla fine del calendario.'}${A.loose.length ? ` Prima ${A.loose.length === 1 ? 'ne resta vuota una sola' : 'ne restano vuote ' + A.loose.length + ' sparse'} (${A.loose.slice(0, 3).map(([d, p]) => esc(acName(S, p)) + ' ' + acShort(d)).join(', ')}${A.loose.length > 3 ? '…' : ''}): non le tocco.` : ''}</p>`)
        + `<details class="fold" ${A.opsOpen ? 'open' : ''} ontoggle="acCur().opsOpen=this.open"><summary>2. Chi partecipa: ${inn.length} su ${S.ops.length}${out.length ? ` (${out.length === 1 ? 'fuori' : 'fuori:'} ${out.map(o => esc(nice(o.name))).join(', ')})` : ''}</summary><div class="ac-ops">${S.ops.map(opRow).join('')}</div><p class="muted">Chi resta fuori conta comunque nella copertura con i turni che ha già.</p></details>`
        + `<section class="card ac-go"><div><b>${g ? `Dal ${acNice(g.from)} al ${acNice(g.to)}` : 'Scegli un periodo valido'}</b><small>La prova non scrive niente: la guardi e poi decidi.</small></div><button class="btn ${r ? '' : 'primary'}" ${g && !A.busy ? '' : 'disabled'} onclick="acTry()">${ico(A.busy ? 'progress_activity' : 'play_arrow', A.busy ? 'spin' : '')}${A.busy === 'write' ? 'Scrivo nei turni…' : A.busy ? 'Sto creando…' : r ? 'Rifai la prova' : 'Prova la creazione'}</button>${A.busy === true ? `<div class="ac-bar"><i id="ac-bar" style="width:${Math.round((A.prog || 0) * 100)}%"></i></div>` : ''}</section>`;
    if(!r) return html + acSafe();
    if(!r.n) return html + empty('event_available', 'Nel periodo scelto non ci sono caselle vuote da riempire.', 'ok');
    const gold = acGold(k, r), stale = r.sig !== arSig(arList(k)), sw = r.swaps;
    html += `<div class="kpis">${kpi('', fmtN(r.n), 'caselle create')}${acRepN(r) ? kpi('', fmtN(acRepN(r)), 'reperibilità create') : ''}${kpi('', plur(gold, 'caso', 'casi'), 'da sistemare nelle regole d’oro', '', gold ? 'err' : 'ok')}${kpi('', sw.length, 'cambi di blocco')}</div>
        ${card('Come rispetta le regole', '', acRules(k, r.after, r.S, true))}
        ${r.issues.length ? `<details class="fold"><summary>Avvisi del motore (${r.issues.length})</summary><ul class="ac-l">${r.issues.slice(0, 40).map(x => `<li><time>${acShort(x.iso)}</time> ${esc(x.text)}</li>`).join('')}</ul></details>` : ''}
        ${card('Calendario', '', acGrid(A, r))}
        <details class="fold"><summary>Quanto tocca a ognuno</summary>${acPeople(r.after, r.S)}<p class="muted">Notti, festivi e mattina + notte del periodo creato; domeniche libere e reperibilità da inizio anno (festive = domeniche e festivi). Il saldo ore è a fine periodo e parte da quello che ognuno ha già nei turni scritti.</p></details>
        ${sw.length ? `<details class="fold"><summary>Chi entra e chi esce dal turno (${sw.length})</summary><ul class="ac-l">${sw.map(x => `<li><time>${acShort(x.iso)}</time> entra ${esc(acName(r.S, x.in))}, esce ${esc(acName(r.S, x.out))}</li>`).join('')}</ul></details>` : ''}
        ${acWarn(k, true)}<section class="card ac-go"><div><b>${stale ? 'Le regole sono cambiate: rifai la prova' : 'Ti va bene così?'}</b><small>Ti chiede ancora la password prima di scrivere.</small></div><button class="btn primary" ${A.busy || stale || !A.fire ? 'disabled' : ''} onclick="acWrite()">${ico('lock')}Metti nei turni</button></section>`;
    return html + acSafe();
}
const acSafe = () => note('<b>Come sono protetti i turni.</b> Si riempiono solo caselle vuote, da domani in poi. Per scrivere serve di nuovo la password del portale. Prima di scrivere il portale rilegge i turni: se qualcuno li ha cambiati dopo la prova si ferma. Ogni creazione si può annullare, e l’annulla non tocca le caselle cambiate dopo a mano.');
function page_verifica() {
    const k = PA.team, A = acOf(k), c = A.chk; arLoad(k);
    const btn = `<section class="card ac-go"><div><b>Da oggi ai turni già completi</b><small>Legge soltanto, non cambia niente.</small></div><button class="btn ${c ? '' : 'primary'}" ${A.busy ? 'disabled' : ''} onclick="acCheck()">${ico(A.busy ? 'progress_activity' : 'fact_check', A.busy ? 'spin' : '')}${A.busy ? 'Controllo…' : c ? 'Controlla di nuovo' : 'Controlla'}</button></section>`;
    return btn + (c ? card(`Dal ${acNice(c.from)} al ${acNice(c.to)}`, '', acRules(k, c.after, c.S, false)) + card('Quanto tocca a ognuno', '', acPeople(c.after, c.S)) : '')
        + note('Il controllo usa le stesse regole della creazione, nell’ordine che hai scelto. Un caso segnalato non è per forza un errore: può essere una scelta fatta a mano dal coordinatore. Chi non partecipa alla creazione conta solo nella copertura.');
}
// richieste automatiche (prima stavano insieme alla Bibbia)
function page_autoreq() {
    const D = PA.bb[bbKey()]; if(!D || D.loading) { if(!D) bbLoad().then(() => { if(PA.page === 'autoreq') rerender(); }); return loading('Leggo le richieste automatiche…'); }
    if(D.err) return empty('error', 'Non riesco a leggere: ' + esc(D.err), 'err');
    const tipi = (D.au && D.au.tipi) || {}, isOn = t => tipi[t] && typeof tipi[t].on === 'boolean' ? tipi[t].on : !!AU_DEF_ON[t];
    const row = t => { const [l] = AU_LBL[t], on = isOn(t); return `<div class="rowi"><div><b>${l}</b><small>${on ? 'Passa da sola nei turni' : 'La inserisce il coordinatore'}</small></div><label class="sw"><input type="checkbox" aria-label="${l}" ${on ? 'checked' : ''} onchange="auSet('${t}',this.checked)"><span></span></label></div>`; };
    const all = Object.keys(AU_LBL).filter(t => !(PA.team === 'inf' && /^(cambio_riposo|aspettativa)$/.test(t)));   // gli infermieri li inseriscono sempre a mano
    return card('Ferie e permessi', '', all.filter(t => AU_LBL[t][1] === 'abs').map(row).join('')) + card('Cambi e reperibilità', '', all.filter(t => AU_LBL[t][1] === 'rep').map(row).join(''))
        + note('La scelta vale per le richieste che arrivano da adesso. I cambi e le cessioni che sono già nei turni restano come sono.');
}
