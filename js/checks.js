// ═══ CONTROLLI: il semaforo di ogni pezzo delle due app ════════════════════
'use strict';

// errori dei telefoni raggruppati (stesso raggruppamento dell'area admin delle app: i "risolto" valgono in tutte e due)
const NET_RX = /Could not reach Cloud Firestore backend|client is offline|operate in offline mode|Failed to fetch|NetworkError|Load failed|net::ERR|ERR_INTERNET_DISCONNECTED|\bunavailable\b/i;
const INFO_RX = [
    [/ResizeObserver loop/i, 'Avviso innocuo del browser mentre ridisegna una tabella (nessun effetto sull’app)'],
    [/Failed to obtain primary lease/i, 'Firebase: l’app era aperta in più schede sullo stesso dispositivo (normale, nessun effetto sui dati)'],
    [/update time that is in the future/i, 'Firebase: l’orologio del dispositivo non è sincronizzato (nessun effetto sui turni)'],
    [/^Script error\.?$/i, 'Errore in uno script esterno (estensione del browser o libreria), senza dettagli: di solito non riguarda l’app']
];
const normMsg = m => String(m || '').replace(/^\[\d{4}-\d{2}-\d{2}T[^\]]*\]\s*/, '').replace(/^@firebase\/firestore:\s*Firestore \([\d.]+\):\s*/, 'Firebase: ').trim();
function admHash(s) { let h = 5381; for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'e' + (h >>> 0).toString(36); }
const ERR_KIND = { errore: ['Errore', 'err', 'error'], promessa: ['Errore (operazione)', 'err', 'error'], console: ['Avviso', 'warn', 'warning'], rete: ['Rete', 'info', 'wifi_off'], info: ['Info', 'info', 'info'] };
function errorGroups(k, days) {
    const D = PA.data[k]; if(!D) return [];
    const from = Date.now() - days * 864e5, G = {};
    D.real.forEach(s => (s.errors || []).forEach(e => {
        if(!e || !e.msg || (e.t || 0) < from) return;
        const raw = normMsg(e.msg), net = NET_RX.test(raw), info = INFO_RX.find(x => x[0].test(raw));
        const kind = net ? 'rete' : info ? 'info' : (e.kind || 'errore');
        const msg = net ? 'Connessione a Firebase assente o lenta: per un po’ il dispositivo ha lavorato offline (poi si risincronizza da solo)' : info ? info[1] : raw;
        const sig = admHash(kind + '|' + msg.replace(/\d+/g, '#').slice(0, 160));
        const g = G[sig] || (G[sig] = { sig, kind, msg, orig: raw, n: 0, people: new Set(), devices: new Set(), views: new Set(), vers: new Set(), first: e.t, last: e.t, src: e.src, stack: e.stack });
        g.n++; g.people.add(s.who || 'Non identificato'); if(s.device) g.devices.add(s.device); if(e.view) g.views.add(e.view); if(e.ver) g.vers.add(e.ver);
        g.first = Math.min(g.first, e.t); if(e.t >= g.last) { g.last = e.t; g.src = e.src || g.src; g.stack = e.stack || g.stack; }
    }));
    return Object.values(G).map(g => Object.assign(g, { resolved: (D.errResolved[g.sig] || 0) >= g.last })).sort((a, b) => b.last - a.last);
}
const realProblems = (k, days) => errorGroups(k, days).filter(g => !g.resolved && g.kind !== 'rete' && g.kind !== 'info');

function motoreInfo(k) {
    const g = PA.gh[k]; if(!g || !g.runs) return null;
    const runs = g.runs, done = runs.filter(r => r.status === 'completed');
    const running = runs.find(r => r.status === 'in_progress');
    const lastOk = done.find(r => r.conclusion === 'success');
    const failed24 = done.filter(r => r.conclusion === 'failure' && Date.now() - ms(r.updated_at) < 864e5);
    // un giro resta acceso quasi 6 ore e lavora ogni 15 minuti: se è in corso conta come "vivo"
    const last = running ? Date.now() : Math.max(0, ...done.map(r => ms(r.updated_at)));
    // ore delle ultime 24 in cui il motore NON era acceso (GitHub fa partire i giri in ritardo)
    const from = Date.now() - 864e5, iv = runs.map(r => [Math.max(from, ms(r.run_started_at || r.created_at)), r.status === 'completed' ? ms(r.updated_at) : Date.now()]).filter(x => x[1] > from).sort((a, b) => a[0] - b[0]);
    let on = 0, cur = from; iv.forEach(([a, b]) => { if(b <= cur) return; on += b - Math.max(a, cur); cur = b; });
    const offH = Math.max(0, (864e5 - on) / 36e5);
    return { runs, running, lastOk, failed24, last, lastRun: runs[0], offH, problem: g.state && g.state.problem ? String(g.state.problem) : '' };
}

const calInRoster = (k, f) => { const key = nameKey(f.replace(/\.ics$/, '').replace(/-/g, ' ')); return peopleOf(k).some(n => nameKey(n) === key) && !/^(TEST|MOSCA|COORDINATORE)$/.test(key); };
function peopleOf(k) {
    // i nomi della squadra: elenco account, altrimenti i calendari del motore
    const n = acctNames(k); if(n.length) return n;
    const g = PA.gh[k]; return g && g.state && g.state.schedule ? Object.keys(g.state.schedule) : [];
}

function checksOf(k) {
    const C = T(k), D = PA.data[k], g = PA.gh[k], L = PA.limits, out = [];
    const add = (id, icon, title, tone, summary, page, detail) => out.push({ id, icon, title, tone, summary, page, detail, team: k });
    if(!D || !g) { add('wait', 'hourglass_top', 'Controlli in corso', 'wait', 'Sto leggendo i dati…'); return out; }

    // 1. app pubblicata
    if(g.appUp === false) add('app', 'public', 'App pubblicata', 'err', 'La pagina dell’app non risponde', null, C.app);
    else add('app', 'public', 'App pubblicata', g.appUp ? 'ok' : 'wait', (g.appUp ? 'Online' : 'Controllo…') + (g.swVer ? ' · versione ' + g.swVer : '') + (g.main ? ' · ultima pubblicazione ' + ago(g.main.at) : ''), null, g.main ? g.main.msg : '');

    // 2. errori sui telefoni
    if(C.sessions.kind === 'autUff') add('errori', 'bug_report', 'Errori sui telefoni', 'info', 'Questa app non registra ancora gli errori', 'errori');
    else { const p = realProblems(k, 1), p7 = realProblems(k, 7); add('errori', 'bug_report', 'Errori sui telefoni', p.length ? (p.some(x => x.kind !== 'console') ? 'err' : 'warn') : p7.length ? 'warn' : 'ok', p.length ? p.length + (p.length === 1 ? ' tipo di errore' : ' tipi di errore') + ' nelle ultime 24 ore' : p7.length ? 'Nessuno oggi, ' + p7.length + ' in 7 giorni' : 'Nessun errore in 7 giorni', 'errori'); }

    // 3. motore
    const M = motoreInfo(k);
    if(!M) add('motore', 'smart_toy', 'Motore notifiche e calendari', g.ghLimit ? 'warn' : 'wait', g.ghLimit ? 'GitHub ha chiesto una pausa: riprova tra qualche minuto' : 'GitHub non risponde', 'motore');
    else { const min = (Date.now() - M.last) / 60000; const tone = M.problem || M.failed24.length || min > L.motoreErrMin ? 'err' : min > L.motoreWarnMin ? 'warn' : 'ok';
        add('motore', 'smart_toy', 'Motore notifiche e calendari', tone, (M.running ? 'Al lavoro adesso' : 'Fermo da ' + ago(M.last).replace(' fa', '')) + (M.failed24.length ? ' · ' + M.failed24.length + ' giri falliti in 24 ore' : '') + (M.offH >= 1 ? ' · spento ' + Math.round(M.offH) + ' ore su 24' : '') + (M.problem ? ' · ' + M.problem : ''), 'motore'); }

    // 4. notifiche
    if(!D.pushOk) add('notifiche', 'notifications', 'Notifiche sul telefono', 'warn', 'Non riesco a leggere le iscrizioni', 'notifiche');
    else { const owners = new Set(D.subs.map(s => nameKey(s.owner)).filter(Boolean)), ppl = peopleOf(k), without = ppl.filter(n => !owners.has(nameKey(n)));
        const tone = !D.subs.length ? 'err' : without.length > ppl.length / 2 ? 'warn' : 'ok';
        add('notifiche', 'notifications', 'Notifiche sul telefono', tone, D.subs.length ? owners.size + ' persone iscritte (' + D.subs.length + ' telefoni)' + (ppl.length ? ' · ' + without.length + ' senza' : '') : 'Nessun telefono iscritto: le notifiche non arrivano a nessuno', 'notifiche'); }

    // 5. calendari
    const I = ICS[k];
    if(!g.calC && !g.calFiles) add('calendari', 'event', 'Calendari Google', 'wait', 'GitHub non risponde', 'calendari');
    else { const h = g.calC && g.calC.at ? (Date.now() - g.calC.at) / 36e5 : null;
        const bad = I && !I.pending ? Object.entries(I.files).filter(([f, x]) => !x.ok || (!x.fut && calInRoster(k, f))).length : 0;
        const tone = h === null ? 'warn' : h > L.calErrH || bad ? 'err' : h > L.calWarnH ? 'warn' : 'ok';
        add('calendari', 'event', 'Calendari Google', tone, (g.calFiles ? g.calFiles.length + ' calendari' : '') + (h !== null ? ' · aggiornati ' + ago(g.calC.at) : '') + (bad ? ' · ' + bad + ' senza turni futuri' : ''), 'calendari'); }

    // 6. file turni
    if(C.excel) { const e = g.excelC; add('excel', 'table_view', 'File turni (Excel)', !e ? 'wait' : 'ok', e && e.at ? 'Caricato ' + ago(e.at) + (e.by ? ' da ' + e.by : '') : 'Non trovato', null, e ? e.msg : ''); }

    // 7. Firebase
    const cons = D.consumi && D.consumi.days ? D.consumi.days : null;
    if(!D.ok) add('firebase', 'cloud_off', 'Collegamento Firebase', 'err', 'Non riesco a leggere i dati: ' + (D.err || 'permesso negato o rete assente'), 'consumi');
    else { const day = cons ? Object.keys(cons).sort().pop() : null, r = day && cons[day].tot ? cons[day].tot.r || 0 : 0;
        add('firebase', 'cloud_done', 'Firebase', r > L.readsErr ? 'err' : r > L.readsWarn ? 'warn' : 'ok', 'Collegato' + (day ? ' · ' + fmtN(r) + ' letture contate dalle app il ' + day.split('-').reverse().slice(0, 2).join('/') : ''), 'consumi'); }

    // 8. richieste
    const pend = D.requests.filter(r => reqState(r)[1] === 'warn'), old = pend.filter(r => Date.now() - ms(r.timestamp) > L.reqWarnD * 864e5);
    add('richieste', 'inbox', 'Richieste del portale', old.length ? 'warn' : 'ok', pend.length ? pend.length + ' da gestire' + (old.length ? ', ' + old.length + ' ferme da oltre ' + L.reqWarnD + ' giorni' : '') : 'Niente in sospeso', 'richieste');

    // 9. copie
    const lastSnap = Math.max(0, ...D.snaps.map(s => ms(s.createdAt)));
    const dd = lastSnap ? (Date.now() - lastSnap) / 864e5 : 99;
    add('copie', 'backup', 'Copie di sicurezza', dd > L.backupErrD ? 'err' : dd > L.backupWarnD ? 'warn' : 'ok', lastSnap ? D.snaps.length + ' copie · ultima ' + ago(lastSnap) : 'Nessuna copia trovata', 'copie');

    // 10. account e telefoni
    if(PA.acct) { const nm = acctNames(k), prov = nm.filter(n => !acctRec(k, n).h), blk = nm.filter(n => acctRec(k, n).blocked);
        const multi = nm.filter(n => !ACCT_PH_FREE.includes(n) && acctPhones(k, n).length > ACCT_PH_MAX);
        add('account', 'manage_accounts', 'Account e telefoni', multi.length ? 'warn' : 'ok', nm.length - prov.length + '/' + nm.length + ' con password scelta' + (blk.length ? ' · ' + blk.length + ' bloccati' : '') + (multi.length ? ' · ' + multi.length + ' con più di ' + ACCT_PH_MAX + ' telefoni' : ''), 'account'); }
    return out;
}
const TONE_RANK = { err: 4, warn: 3, wait: 2, info: 1, ok: 0 };
const worst = list => list.reduce((w, c) => TONE_RANK[c.tone] > TONE_RANK[w] ? c.tone : w, 'ok');
function updateBadges() {
    const all = ['aut', 'inf'].flatMap(checksOf).filter(c => c.tone === 'err' || c.tone === 'warn');
    ['#nb-console', '#nb-bottom'].forEach(id => { const b = $(id); if(b) { b.textContent = all.length || ''; b.className = 'nb ' + (all.some(c => c.tone === 'err') ? 'err' : all.length ? 'warn' : ''); } });
    const team = checksOf(PA.team);
    team.forEach(c => { const pg = c.page && (MORE_TEAM.some(m => m[0] === c.page) ? 'altro' : c.page); const x = pg && $('#nb-' + pg); if(x && (c.tone === 'err' || c.tone === 'warn') && !x.classList.contains('err')) { x.textContent = '!'; x.className = 'nb ' + c.tone; } });
}
