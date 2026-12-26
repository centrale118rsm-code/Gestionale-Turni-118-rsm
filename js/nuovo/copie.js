// ═══ COPIE DI SICUREZZA: fare, scaricare, ripristinare (26/12/2026, Mat) ═══════
// Stesso formato delle app (buildSnapshotContent, restoreFromContent in js/10-coordinatore.js): una copia fatta qui si
// ripristina anche lì e viceversa. L'unico punto che riscrive i turni è cpRestore: password del portale, prima una copia
// di adesso, poi una transazione che si ferma se nel frattempo qualcuno ha cambiato qualcosa.
'use strict';
PA.cp = { n: 15 };
const CP_APP = { aut: 'turni-autisti', inf: 'turni-infermieri' };
const CP_KIND = { daily: 'del giorno', settimanale: 'della settimana', weekly: 'della settimana', manuale: 'fatta a mano' };
const cpKind = x => CP_KIND[x] || String(x || 'copia').replace(/^prima-del-/, 'prima del ').replace(/^prima-/, 'prima di ').replace(/-/g, ' ');
// le reperibilità degli infermieri stanno in un documento senza prefisso, come nella loro app
const cpRepDoc = async k => k === 'inf' ? (await fdb(T(k).fb)).collection(T(k).cfgCol).doc('reperibilita') : cfgDoc(k, 'reperibilita');
const cpMonths = y => Array.from({ length: 24 }, (_, i) => (y + (i > 11 ? 1 : 0)) + '-' + String(i % 12 + 1).padStart(2, '0'));

// legge tutto dal server: impostazioni, reperibilità, dodici mesi dell'anno e quelli dell'anno dopo già scritti
async function cpRead(k) {
    const server = { source: 'server' }, set = await (await cfgDoc(k, 'settings')).get(server); if(!set.exists) throw new Error('impostazioni non trovate');
    const S = set.data(), y = +S.activeYear || new Date().getFullYear(), M = cpMonths(y); if(S.dataSource && S.dataSource !== 'firebase') throw new Error('questa app non tiene i turni su Firebase');
    const [rep, ...docs] = await Promise.all([(await cpRepDoc(k)).get(server), ...M.map(async m => (await cfgDoc(k, 'turni_' + m)).get(server))]);
    const cells = {}; docs.forEach((d, i) => { if(d.exists) cells[M[i]] = (d.data() || {}).cells || {}; });
    return { S, y, M, cells, rep: rep.exists ? rep.data() || {} : {} };
}
function cpContent(k, R, kind) {
    const C = { app: CP_APP[k], version: 1, ns: T(k).ns, createdAt: new Date().toISOString(), createdBy: acWho(), mode: 'firebase', activeYear: R.y, kind,
        settings: { operatorConfig: R.S.operatorConfig || {}, nameOverrides: R.S.nameOverrides || {}, coordinatorName: R.S.coordinatorName || null }, reperibilita: { turni: R.rep.turni || {}, cessioni: R.rep.cessioni || {} }, turni: {}, turniNext: {} };
    Object.entries(R.cells).forEach(([m, c]) => { if(+m.slice(0, 4) === R.y) C.turni[m.slice(5)] = c; else C.turniNext[m] = c; });
    return C;
}
async function cpSave(k, R, kind) {
    const C = cpContent(k, R, kind), json = JSON.stringify(C), d = new Date(), id = 'snap_' + ymd(d) + '_' + [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0')).join('');
    if(json.length > 950000) throw new Error('la copia è troppo grande per Firebase: usa «Scarica tutto»');
    const db = await fdb(T(k).fb), ref = await cfgDoc(k, id), ix = await cfgDoc(k, 'snapindex'), it = { kind, createdAt: C.createdAt, size: json.length };
    await db.runTransaction(async tx => { const o = await tx.get(ref); if(o.exists) throw new Error('riprova tra un secondo'); tx.set(ref, Object.assign({ data: json }, it)); tx.set(ix, { items: { [id]: it } }, { merge: true }); });
    if(PA.data[k]) PA.data[k].snaps = PA.data[k].snaps.concat(Object.assign({ id }, it));
    return id;
}
function cpDown(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
async function cpDo(id, fn) { if(PA.cp.busy) return; PA.cp.busy = id; rerender(); try { await fn(PA.team); } catch(e) { console.error(e); acFail('Non riuscito', e); } PA.cp.busy = ''; rerender(); }
const cpGet = async (k, id) => { const d = await (await cfgDoc(k, id)).get({ source: 'server' }); if(!d.exists) throw new Error('questa copia non c’è più'); return JSON.parse(d.data().data); };

const cpNow = () => cpDo('new', async k => { await cpSave(k, await cpRead(k), 'manuale'); audit('Copia di sicurezza fatta a mano', k); toast('Copia fatta'); });
const cpGetFile = id => cpDo('d' + id, async k => cpDown(`${CP_APP[k]}-${id}.json`, JSON.stringify(await cpGet(k, id))));
// tutto: stato di adesso e anni passati archiviati
const cpAll = () => cpDo('all', async k => {
    const R = await cpRead(k), C = cpContent(k, R, 'backup-manuale'); C.archivio = {};
    for(const y of (R.S.archivedYears || []).map(Number)) { const meta = await (await cfgDoc(k, 'anno_' + y)).get(), turni = {}, docs = await Promise.all(cpMonths(y).slice(0, 12).map(async m => (await cfgDoc(k, 'turni_' + m)).get())); docs.forEach((d, i) => { if(d.exists) turni[String(i + 1).padStart(2, '0')] = d.data().cells || {}; }); C.archivio[y] = { meta: meta.exists ? meta.data() : null, turni }; }
    cpDown(`backup-${CP_APP[k]}-${ymd(new Date())}.json`, JSON.stringify(C, null, 1)); audit('Backup completo scaricato', k); toast('Scaricato: tienilo in un posto sicuro');
});
function cpPick() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { const f = i.files[0]; if(f) cpDo('file', async k => { let C; try { C = JSON.parse(await f.text()); } catch(e) { throw new Error('il file non è una copia dei turni'); } await cpRestore(k, C, f.name); }); }; i.click(); }
const cpBack = id => cpDo('r' + id, async k => cpRestore(k, await cpGet(k, id), id));

// che cosa cambia: caselle diverse mese per mese
function cpDiff(R, C) {
    const target = {}, by = []; let n = 0;
    for(let m = 1; m <= 12; m++) { const x = String(m).padStart(2, '0'); target[R.y + '-' + x] = (C.turni || {})[x] || {}; }
    Object.entries(C.turniNext || {}).forEach(([m, c]) => { target[m] = c || {}; });
    Object.entries(target).forEach(([m, c]) => { const now = R.cells[m] || {}; let d = 0; new Set(Object.keys(now).concat(Object.keys(c))).forEach(x => { if(acNorm(now[x]) !== acNorm(c[x])) d++; }); if(d) { by.push([m, d]); n += d; } });
    const empty = Object.keys(target).filter(m => Object.keys(R.cells[m] || {}).length >= 50 && !Object.keys(target[m]).length);
    return { target, by, n, empty, keep: Object.keys(R.cells).filter(m => !target[m] && Object.keys(R.cells[m]).length) };
}
const cpSort = v => Array.isArray(v) ? v.map(cpSort) : v && typeof v === 'object' && typeof v.toMillis !== 'function' ? Object.fromEntries(Object.keys(v).sort().map(x => [x, cpSort(v[x])])) : v;
const cpSame = (a, b) => JSON.stringify(cpSort(a)) === JSON.stringify(cpSort(b));
const cpMonth = m => nice(MOD_MONTHS[+m.slice(5) - 1]) + ' ' + m.slice(0, 4);
async function cpRestore(k, C, label) {
    if(!C || C.app !== CP_APP[k]) throw new Error(`questa non è una copia dei turni ${TEAMS[k].name.toLowerCase()}`);
    if((C.ns || '') !== T(k).ns) throw new Error('questa copia è dell’altra app (prova o ufficiale): non la ripristino per non mescolare i turni');
    const R = await cpRead(k); if(C.mode !== 'firebase' || +C.activeYear !== R.y) throw new Error(`questa copia è del ${C.activeYear || 'periodo in cui i turni erano su Excel'}: adesso l’anno aperto è il ${R.y}`);
    const D = cpDiff(R, C), at = when(ms(C.createdAt)), oc = C.settings && C.settings.operatorConfig, sameRep = !C.reperibilita || (cpSame(C.reperibilita.turni || {}, R.rep.turni || {}) && cpSame(C.reperibilita.cessioni || {}, R.rep.cessioni || {})), sameOp = !oc || (cpSame(oc, R.S.operatorConfig || {}) && cpSame(C.settings.nameOverrides || {}, R.S.nameOverrides || {}));
    if(D.empty.length) throw new Error(`in questa copia ${D.empty.map(cpMonth).join(', ')} è vuoto, mentre adesso è pieno: non la ripristino`);
    if(!D.n && sameRep && sameOp) { await ask('Niente da ripristinare', `Turni, reperibilità e operatori sono già uguali alla copia del ${at}.`, 'Ho capito'); return; }
    const html = `<p>Tutto torna com’era il <b>${at}</b>.</p><ul class="ac-l">${D.by.map(([m, n]) => `<li>${cpMonth(m)}: ${plur(n, 'casella cambia', 'caselle cambiano')}</li>`).join('')}${sameRep ? '' : '<li>Cambiano le reperibilità</li>'}${sameOp ? '' : '<li>Cambia l’elenco degli operatori (ordine, nomi, nascosti, ore di contratto)</li>'}</ul>${D.keep.length ? `<p>${D.keep.map(cpMonth).join(', ')} non ${D.keep.length === 1 ? 'è' : 'sono'} nella copia e resta${D.keep.length === 1 ? '' : 'no'} com’è adesso.</p>` : ''}
        <div class="ac-warn${acLive(k) ? ' live' : ''}">${ico('warning')}<div><b>${acLive(k) ? 'ATTENZIONE: CAMBIA I TURNI UFFICIALI' : 'Cambia solo l’app di prova'}</b><p>Si perde quello che è stato salvato dopo quella data. Prima faccio una copia di adesso, così puoi tornare indietro.</p></div></div>`;
    if(!(await acPassword('Ripristinare questa copia?', html, 'Ripristina', true))) return;
    const safeId = await cpSave(k, R, 'prima-del-ripristino'), db = await fdb(T(k).fb), now = new Date().toISOString(), refs = await Promise.all(R.M.map(m => cfgDoc(k, 'turni_' + m))), setRef = await cfgDoc(k, 'settings'), repRef = await cpRepDoc(k), log = await cfgDoc(k, 'log_' + acToday());
    await db.runTransaction(async tx => {
        const [s, rep, ...docs] = await Promise.all([tx.get(setRef), tx.get(repRef), ...refs.map(r => tx.get(r))]), cur = {}; docs.forEach((d, i) => { if(d.exists) cur[R.M[i]] = (d.data() || {}).cells || {}; });
        const r = rep.exists ? rep.data() || {} : {}; if(!cpSame(cur, R.cells) || !cpSame([r.turni || {}, r.cessioni || {}], [R.rep.turni || {}, R.rep.cessioni || {}]) || !cpSame((s.data() || {}).operatorConfig || {}, R.S.operatorConfig || {})) throw new Error('nel frattempo qualcuno ha salvato delle modifiche. Non ho cambiato niente: riprova');
        D.by.forEach(([m]) => tx.set(refs[R.M.indexOf(m)], { cells: D.target[m], updatedAt: now, restoredFrom: C.createdAt }));
        // le copie più vecchie non hanno l'elenco di base dei nomi: senza, l'app non saprebbe chi mostrare
        if(!sameOp) tx.update(setRef, { operatorConfig: Array.isArray(oc.baseNames) && oc.baseNames.length ? oc : Object.assign({}, oc, { baseNames: (R.S.operatorConfig || {}).baseNames || [] }), nameOverrides: C.settings.nameOverrides || {} });
        if(!sameRep) tx.set(repRef, { turni: C.reperibilita.turni || {}, cessioni: C.reperibilita.cessioni || {}, updatedAt: now });
        acLog(tx, log, 'pr' + Date.now().toString(36), `Ripristino dal portale della copia del ${at}`, R.y);
    });
    audit(`Ripristinata la copia del ${at} (${label}): ${D.n} caselle. Copia di prima: ${safeId}`, k); delete PA.st[arKey(k)]; if(PA.ac[arKey(k)]) { PA.ac[arKey(k)].wait = null; PA.ac[arKey(k)].res = null; }
    toast(`Ripristinato: ${plur(D.n, 'casella cambiata', 'caselle cambiate')}.`);
}
function page_copie() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading(); const l = D.snaps.slice().sort((a, b) => ms(b.createdAt) - ms(a.createdAt)), B = PA.cp.busy, dis = B ? 'disabled' : '', last = l[0] ? ms(l[0].createdAt) : 0;
    const b = (id, js, ic, t, c) => `<button class="btn ${c || ''}" ${dis} onclick="${js}">${ico(B === id ? 'progress_activity' : ic, B === id ? 'spin' : '')}${t}</button>`;
    return `<div class="kpis">${kpi('', last ? ago(last) : 'mai', 'ultima copia', '', last && Date.now() - last < PA.limits.backupWarnD * 864e5 ? 'ok' : 'warn')}${kpi('', l.length, 'copie salvate')}</div>
        <div class="toolbar">${b('new', 'cpNow()', 'add_a_photo', 'Fai una copia adesso', 'primary')}${b('all', 'cpAll()', 'download', 'Scarica tutto')}${b('file', 'cpPick()', 'upload_file', 'Ripristina da un file')}</div>
        ${card('Copie salvate', '', l.length ? l.slice(0, PA.cp.n).map(s => `<div class="rowi st-cp"><div><b>${when(ms(s.createdAt))}</b><small>Copia ${esc(cpKind(s.kind))}, ${ago(ms(s.createdAt))}</small></div>${b('d' + s.id, `cpGetFile(${jsq(s.id)})`, 'download', 'Scarica', 'sm')}${b('r' + s.id, `cpBack(${jsq(s.id)})`, 'settings_backup_restore', 'Ripristina', 'sm danger-ghost')}</div>`).join('') + (l.length > PA.cp.n ? `<div class="row-act"><button class="btn" onclick="PA.cp.n+=20;rerender()">Mostra le altre ${l.length - PA.cp.n}</button></div>` : '') : empty('backup', 'Nessuna copia'))}
        ${note('L’app fa da sola una copia al giorno (tenuta 14 giorni) e una a settimana (tenuta 12 settimane). <b>Ripristina</b> mostra prima quante caselle cambiano in ogni mese e chiede la password. Prima di toccare i turni salva una copia di adesso: se hai sbagliato, ripristini quella.')}`;
}
