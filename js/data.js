// ═══ DATI: letture da Firebase e GitHub (solo lettura, una volta per aggiornamento) ═══
'use strict';

const REQ_LABELS = { copertura_reperibilita: 'Cessione reperibilità', cambio_turno: 'Cambio turno', cambio_riposo: 'Cambio riposo', ferie: 'Congedo ordinario', ferie_anno_prec: 'Congedo anno prec.', permesso_ore: 'Permesso a ore', permesso: 'Permesso straordinario', recupero_ore: 'Recupero ore', permesso_matrimonio: 'Permesso matrimonio', permesso_studio: 'Permesso studio', permesso_sportivo: 'Permesso sportivo', permesso_notte: 'Permesso notte', permesso_lutto: 'Permesso lutto', aspettativa: 'Aspettativa', permesso_sindacale: 'Permesso sindacale' };
function reqState(r) {
    if(r.obscured) return ['nascosta / rifiutata', 'muted'];
    if(r.insertedInShifts) return ['inserita nei turni', 'ok'];
    if(r.type === 'copertura_reperibilita' && r.autoApplied !== false) return ['cessione automatica', 'info'];
    return ['da gestire', 'warn'];
}

// aperture dell'app, nello stesso formato per le due squadre
function normSession(kind, id, x) {
    if(kind === 'autUff') {
        const views = x.views && typeof x.views === 'object' ? Object.keys(x.views).map(v => ({ view: v, t: ms(x.views[v]) || 0 })) : [];
        const last = ms(x.lastActiveAt);
        return { id, who: x.user && x.user !== 'Non identificato' ? x.user : '', device: x.device || deviceLabel(x.userAgent), ua: x.userAgent || '', start: ms(x.startedAt), last, online: !!last && Date.now() - last < 100000, views, errors: [], ver: '' };
    }
    const last = ms(x.lastActive);
    return { id, who: x.identity || '', device: x.device || deviceLabel(x.userAgent), ua: x.userAgent || '', start: ms(x.startTime), last, online: !!x.online && Date.now() - last < 120000, current: x.currentView || '',
        views: (x.viewHistory || []).filter(v => v && v.view).map(v => ({ view: v.view, t: v.time || 0 })), errors: x.errors || [], ver: (x.errors && x.errors[0] && x.errors[0].ver) || x.appVer || '', wheel: x.wheelSpins || 0,
        acts: Array.isArray(x.acts) ? x.acts.filter(a => a && a.w) : null, via: x.via || '', app: x.app || '' };
}
const isTestSess = s => /Headless/i.test(s.ua);

// light = aggiornamento automatico: le aperture si rileggono solo delle ultime ore e si uniscono a quelle già lette
// (rileggerle tutte ogni volta costava ~400-800 letture Firebase a giro)
async function loadTeam(k, light) {
    if(PA.loading[k]) return PA.loading[k];
    const C = T(k), prev = PA.data[k];
    const incr = !!(light && prev && prev.sessionsOk && prev.sessions);
    PA.loading[k] = (async () => {
        const db = await fdb(C.fb), cfg = n => db.collection(C.cfgCol).doc(C.ns + n);
        const since = Date.now() - PA_SESS_DAYS * 864e5, from = incr ? Date.now() - PA_SESS_LIGHT_H * 36e5 : since;
        const dates = []; for(let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); dates.push(ymd(d)); }
        const sessQ = C.sessions.kind === 'autUff' ? db.collection(C.sessions.col).where('startedAt', '>=', new Date(from).toISOString()).orderBy('startedAt', 'desc').limit(400)
            : db.collection(C.sessions.col).where('startTime', '>=', firebase.firestore.Timestamp.fromMillis(from)).orderBy('startTime', 'desc').limit(800);
        const idsQ = C.idsKind === 'doc' ? cfg('identities') : db.collection('infermieri26_identities');
        const O = C.sessions.old;   // raccolta della vecchia app (solo storico)
        const oldQ = O ? db.collection(O.col).where('startedAt', '>=', new Date(from).toISOString()).orderBy('startedAt', 'desc').limit(200) : null;
        const [sess, oldSess, ids, set, push, snap, req, cons, ...logs] = await Promise.all([
            safe(sessQ.get()), oldQ ? safe(oldQ.get()) : Promise.resolve(null), safe(idsQ.get()), safe(cfg('settings').get()), safe(cfg('push').get()), safe(cfg('snapindex').get()),
            safe(db.collection(C.req).orderBy('timestamp', 'desc').limit(80).get()), safe(cfg('consumi').get()),
            ...dates.map(d => safe(cfg('log_' + d).get())),
            ...(C.sessions.errDocs ? dates.map(d => safe(cfg('errori_' + d).get())) : [])
        ]);
        // autisti: gli errori dei telefoni stanno in un documento al giorno, per sessione (stesso id della sessione)
        const errDocs = logs.splice(dates.length);
        const S = set && set.exists ? set.data() || {} : {};
        let identities = [];
        if(ids && C.idsKind === 'doc') identities = Object.entries((ids.exists && ids.data().u) || {}).map(([uid, v]) => ({ uid, name: v.name, at: ms(v.updatedAt) }));
        else if(ids && ids.docs) identities = ids.docs.map(d => { const x = d.data() || {}; return { uid: d.id, name: x.name, at: ms(x.updatedAt) }; });
        let sessions = sess ? sess.docs.map(d => normSession(C.sessions.kind, d.id, d.data() || {})).filter(s => !s.start || s.start >= since) : [];
        if(oldSess) sessions = sessions.concat(oldSess.docs.map(d => Object.assign(normSession(O.kind, 'old_' + d.id, d.data() || {}), { oldApp: true })).filter(s => !s.start || s.start >= since)).sort((a, b) => (b.start || 0) - (a.start || 0));
        if(incr && sess) { const got = new Set(sessions.map(s => s.id)); sessions = sessions.concat(prev.sessions.filter(s => !got.has(s.id) && (!s.start || s.start >= since))).sort((a, b) => (b.start || 0) - (a.start || 0)); }
        else if(incr) sessions = prev.sessions;
        if(errDocs.length) {
            const byId = {}; sessions.forEach(s => { byId[s.id] = s; });
            errDocs.forEach(x => { if(!x || !x.exists) return; Object.entries((x.data() || {}).s || {}).forEach(([sid, v]) => {
                let s = byId[sid];
                if(!s) { s = byId[sid] = normSession('inf', sid, { identity: v.identity || '', device: v.device, userAgent: v.userAgent, startTime: v.lastErrorAt, lastActive: v.lastErrorAt }); sessions.push(s); }
                const seen = new Set((s.errors || []).map(e => e.t + '|' + e.msg)); s.errors = (s.errors || []).concat((v.errors || []).filter(e => !seen.has(e.t + '|' + e.msg)));
                if(!s.ver && s.errors[0] && s.errors[0].ver) s.ver = s.errors[0].ver;
            }); });
        }
        PA.data[k] = {
            at: Date.now(), ok: !!(sess || set), sessionsOk: !!sess,
            sessions, real: sessions.filter(s => !isTestSess(s)),
            identities, settings: S, releases: S.identityReleases || {}, errResolved: S.adminErrorsResolved || {},
            subs: push && push.exists ? Object.entries((push.data() || {}).subs || {}).map(([id, s]) => Object.assign({ id }, s)) : [], pushOk: !!push,
            snaps: snap && snap.exists ? Object.entries((snap.data() || {}).items || {}).map(([id, v]) => Object.assign({ id }, v)) : [],
            requests: req ? req.docs.map(d => Object.assign({ id: d.id }, d.data())) : [],
            consumi: cons && cons.exists ? cons.data() || {} : null,
            logs: logs.map((x, i) => ({ date: dates[i], entries: x && x.exists ? Object.entries((x.data() || {}).entries || {}).map(([id, e]) => Object.assign({ id }, e)) : [] }))
        };
    })().catch(e => { console.error('Dati ' + k, e); PA.data[k] = PA.data[k] || { at: Date.now(), ok: false, sessions: [], real: [], identities: [], settings: {}, releases: {}, errResolved: {}, subs: [], snaps: [], requests: [], logs: [], err: String(e.message || e) }; })
      .finally(() => { PA.loading[k] = null; });
    return PA.loading[k];
}

async function loadGh(k) {
    const C = T(k), key = k;
    const [main, runs, state, calC, calList, excelC, sw] = await Promise.all([
        lastCommit(C.repo), ghGet(`repos/${C.motoreRepo}/actions/workflows/motore.yml/runs?per_page=30`), rawGet(C.motoreRepo, 'push/state.json'),
        lastCommit(C.calRepo, 'cal'), ghGet(`repos/${C.calRepo}/contents/cal`, 30), C.excel ? lastCommit(C.repo, C.excel) : Promise.resolve(null), rawGet(C.repo, 'sw.js', true)
    ]);
    const swVer = sw ? ((sw.match(/CACHE_NAME\s*=\s*([^;\n]+)/) || [])[1] || '').replace(/CACHE_PREFIX\s*\+\s*/, '').replace(/['"\s]/g, '') : '';
    PA.gh[key] = { at: Date.now(), main, runs: runs && runs.workflow_runs ? runs.workflow_runs : null, ghLimit: !!(runs && runs._limit), state, calC, calFiles: Array.isArray(calList) ? calList.filter(f => /\.ics$/.test(f.name)).map(f => f.name) : null, excelC, swVer, appUp: null };
    // la pagina dell'app risponde? (fuori da GitHub Pages può risultare non raggiungibile)
    fetch(C.app + '?pa=' + Date.now(), { mode: 'no-cors', cache: 'no-store' }).then(() => { PA.gh[key].appUp = true; }).catch(() => { PA.gh[key].appUp = false; }).finally(() => { if(PA.page === 'console' || PA.page === 'panoramica') rerender(); });
}

// calendari: si leggono i file .ics solo quando servono
const ICS = {};
async function loadIcs(k) {
    const C = T(k), g = PA.gh[k]; if(!g || !g.calFiles) return;
    const today = ymd(new Date());
    ICS[k] = { pending: true, files: {} };
    await Promise.all(g.calFiles.map(async f => {
        const txt = await rawGet(C.calRepo, 'cal/' + f, true);
        if(txt === null) { ICS[k].files[f] = { ok: false }; return; }
        const evs = [...txt.matchAll(/BEGIN:VEVENT[\s\S]*?DTSTART[^:]*:(\d{8})[\s\S]*?SUMMARY:([^\r\n]*)[\s\S]*?END:VEVENT/g)].map(m => ({ d: m[1].slice(0, 4) + '-' + m[1].slice(4, 6) + '-' + m[1].slice(6, 8), s: m[2] }));
        const fut = evs.filter(e => e.d >= today);
        ICS[k].files[f] = { ok: /BEGIN:VCALENDAR/.test(txt) && /END:VCALENDAR/.test(txt), name: (txt.match(/X-WR-CALNAME:([^\r\n]*)/) || [])[1] || f, n: evs.length, fut: fut.length, last: fut.length ? fut[fut.length - 1].d : '', next: fut.slice(0, 3) };
    }));
    ICS[k].pending = false; ICS[k].at = Date.now();
}

// ── account (elenco unico delle due app, Firebase infermieri) ──
PA.acct = null; PA.acctDevs = null;
async function loadAccounts() {
    const db = await fdb(ACCT.fb);
    const [d, devs] = await Promise.all([safe(db.collection(ACCT.col).doc(ACCT.doc).get()), safe(db.collection(ACCT.ids).where('acctV', '==', 1).get())]);
    PA.acct = d && d.exists ? ((d.data() || {})[ACCT.field] || {}) : (d ? {} : null);
    const out = {};
    if(devs) devs.forEach(x => { const v = x.data() || {}; const key = v.acctView === 'fam' ? 'fam|' + v.acctTeam + '|' + v.famOf : v.acctTeam + '|' + v.acctName;
        (out[key] = out[key] || []).push({ uid: x.id, dev: v.acctDevice || 'Dispositivo', app: v.acctApp, at: ms(v.acctSeen), team: v.acctTeam, name: v.acctView === 'fam' ? v.famOf || '' : v.acctName, fam: v.acctView === 'fam', ua: v.acctUa || '' }); });
    Object.values(out).forEach(l => l.sort((a, b) => b.at - a.at));
    PA.acctDevs = out;
}
// 21/12/2026 (Mat): quanti telefoni entrano con quel nome. Contano quelli usati negli ultimi ACCT_PH_DAYS giorni
// (i familiari a parte, col loro codice). Ogni app installata o browser diverso è un "telefono": prova e ufficiale
// sullo stesso telefono contano 2.
const ACCT_PH_DAYS = 30, ACCT_PH_MAX = 2;
function acctPhones(t, n) { const out = PA.acct && PA.acct[t] && PA.acct[t][n] && PA.acct[t][n].out || {}; return ((PA.acctDevs || {})[t + '|' + n] || []).filter(d => !out[d.uid] && d.at && Date.now() - d.at <= ACCT_PH_DAYS * 864e5); }
const acctPhoneTone = c => c > ACCT_PH_MAX + 1 ? 'err' : c > ACCT_PH_MAX ? 'warn' : c ? 'ok' : 'muted';
const ACCT_PH_FREE = ['COORDINATORE', 'TESTER', 'TEST', 'BARBIERI', 'CENTRALE 118 1', 'CENTRALE 118 2', 'GUARDIOLA', 'PRONTO SOCCORSO'];
const acctMap = t => { const m = PA.acct && PA.acct[t]; return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; };
const acctRec = (t, n) => { const r = acctMap(t)[n]; return r && typeof r === 'object' ? r : {}; };
function acctNames(t) {
    const r = PA.acct && PA.acct.roster && Array.isArray(PA.acct.roster[t]) ? PA.acct.roster[t] : [];
    return [...new Set(r.concat(Object.keys(acctMap(t))))].filter(n => typeof n === 'string').sort((a, b) => a.localeCompare(b, 'it'));
}
async function acctSave(t, n, patch, msg) {
    const rec = Object.assign({}, acctRec(t, n), patch);
    Object.keys(rec).forEach(k => { if(rec[k] === null || rec[k] === undefined || rec[k] === '' || rec[k] === false) delete rec[k]; });
    try {
        const db = await fdb(ACCT.fb), ref = db.collection(ACCT.col).doc(ACCT.doc);
        await ref.update(new firebase.firestore.FieldPath(ACCT.field, t, n), rec);
        if(!PA.acct[t]) PA.acct[t] = {}; PA.acct[t][n] = rec;
        audit(msg, t); toast(msg); rerender();
    } catch(e) { toast('Non salvato: ' + (e.code || e.message), true); }
}

async function refreshAll(quiet, light) {
    const btn = $('#refresh'); if(btn) btn.classList.add('spin');
    PA.refreshing = true; rerender();
    await Promise.all([loadTeam('aut', light), loadTeam('inf', light), loadGh('aut'), loadGh('inf'), loadAccounts().catch(e => console.warn(e))]);
    PA.refreshing = false; PA.lastRefresh = Date.now();
    if(btn) btn.classList.remove('spin');
    $('#updated').textContent = 'Dati delle ' + new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    rerender(); if(!quiet) toast('Dati aggiornati');
    Promise.all(['aut', 'inf'].map(loadIcs)).then(rerender);
}
