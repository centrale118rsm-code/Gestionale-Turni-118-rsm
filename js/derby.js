// ═══ GIOCHI · DERBY DEL 118 (14/12/2026, ampliato 20/12 su richiesta di Mat) ═══════════════
// Il Derby sta nel repo Giochi-ps (pagina derby/). Le regole stanno nello stesso documento dei punti:
// progetto autisti, derby118/sfida. Valgono per tutti (autisti e infermieri).
//   attivo      false = Derby spento (si guardano solo le classifiche)
//   inTurno     'si' | 'no' | 'min' + inTurnoMin
//   giochi      { 1:false, … } = quel gioco è spento (assente = acceso)
//   oroGiorno   gettoni d'ORO che arrivano ogni giorno nel salvadanaio (def 3; 0 = niente oro, tutto conta come prima)
//   oroMax      massimo di ori nel salvadanaio (def 45). Solo le partite con l'ORO danno punti alla squadra (21/12 Mat);
//               l'ARGENTO è illimitato e serve per giocare. Fanno punti solo Acchiappa, Turni in frantumi, Mortal PS online.
//   svDono      { id, n, at } = regalo di n ori a tutti (arriva quando ognuno riapre il Derby)
//   (coinGiorno, svOn, svStart del 20/12 non si usano più)
// Salvadanai:  derby118/sv_<chiave> { dk:'sv', n, t, oro, od, day, used (ori usati oggi) }
// Registro:    derby118/att_<AAAAMMGG>_<chiave> { dk:'att_AAAAMMGG', n, t, ses:{id:{a,e}}, ev:[{k,at,g,s,d,c}], ms, gp, sc, coins }
// Per provare senza toccare i dati veri: #derby con ?derbydoc=prova usa zz_prova (come ?doc=prova nel Derby).
'use strict';
PA.derby = null;
PA.dz = { tab: 'regole', per: 1, team: '', open: '' };
const DZ_PFX = (() => { const m = /[?&]derbydoc=([a-z0-9_-]{1,30})/i.exec(location.search); return m ? 'zz_' + m[1] + '_' : ''; })();
const DZ_DOC = DZ_PFX ? DZ_PFX.slice(0, -1) : 'sfida';
const DZ_GAMES = [[1, 'Acchiappa il collega'], [2, 'Turni in frantumi'], [3, 'Mortal PS'], [7, 'PSRally'], [8, 'Rubato il paziente'], [6, 'Codice Rosso']];
const DZ_NM = { 1: 'Acchiappa il collega', 2: 'Turni in frantumi', 3: 'Mortal PS', 4: 'Lupo in Centrale', 5: 'Nascondino 3D', 6: 'Codice Rosso', 7: 'PSRally', 8: 'Rubato il paziente' };
const dzCol = async () => (await fdb('aut')).collection('derby118');
const DERBY_REF = async () => (await dzCol()).doc(DZ_DOC);
const dzDay = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
const dzDur = ms => { const m = Math.round((ms || 0) / 60000); return m < 1 ? (ms > 0 ? Math.max(1, Math.round(ms / 1000)) + ' s' : '0') : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const dzN = n => Math.round(n || 0).toLocaleString('it-IT');
const dzNice = n => String(n || '').toLowerCase().replace(/(^|[\s'])\S/g, c => c.toUpperCase());

async function derbyLoad() {
    PA.derby = { loading: true };
    try { const s = await (await DERBY_REF()).get(); PA.derby = { doc: s.exists ? s.data() : {} }; }
    catch(e) { PA.derby = { err: e.code || e.message }; }
    if(PA.page === 'derby') renderPage();
}
async function derbySet(patch, msg) {
    const D = PA.derby; if(!D || !D.doc) return;
    D.doc = Object.assign({}, D.doc, patch); renderPage();
    try { await (await DERBY_REF()).set(Object.assign({ regoleAt: new Date().toISOString(), regoleBy: 'Portale Admin' }, patch), { merge: true }); audit('Giochi: ' + msg); toast(msg); }
    catch(e) { toast('Non salvato: ' + (e.code || e.message), true); derbyLoad(); }
}
function derbyMin(v) { v = Math.round(+v); if(!(v >= 1 && v <= 120)) { toast('Minuti tra 1 e 120', true); renderPage(); return; } derbySet({ inTurno: 'min', inTurnoMin: v }, 'In turno: massimo ' + v + ' minuti'); }
async function derbyPrize() {
    const t = prompt('Premio della sfida (lo vedono tutti nel Derby):', (PA.derby.doc || {}).premio || ''); if(t === null) return;
    derbySet({ premio: t.trim().slice(0, 300) }, 'Premio salvato');
}
function dzGame(n, on) { const g = Object.assign({}, (PA.derby.doc || {}).giochi || {}); g[n] = !!on; derbySet({ giochi: g }, DZ_NM[n] + (on ? ' acceso' : ' spento')); }
const dzOroG = d => d.oroGiorno === undefined || d.oroGiorno === null ? 3 : Math.round(+d.oroGiorno) || 0;
const dzOroM = d => d.oroMax === undefined || d.oroMax === null ? 45 : Math.round(+d.oroMax) || 45;
function dzOro(v) { v = Math.round(+v); if(!(v >= 0 && v <= 20)) { toast('Da 0 a 20 ori al giorno', true); renderPage(); return; } derbySet({ oroGiorno: v }, v ? 'Oro: ' + v + ' al giorno' : 'Oro spento: tutte le partite contano'); }
function dzOroMax(v) { v = Math.round(+v); if(!(v >= 1 && v <= 999)) { toast('Da 1 a 999', true); renderPage(); return; } derbySet({ oroMax: v }, 'Salvadanaio: al massimo ' + v + ' ori'); }
function dzGift() {
    const t = prompt('Quanti gettoni d’ORO regali a TUTTI? Arrivano nel salvadanaio di ognuno quando riapre il Derby.', '3'); if(t === null) return;
    const n = Math.round(+t); if(!(n >= 1 && n <= 99)) { toast('Da 1 a 99 ori', true); return; }
    derbySet({ svDono: { id: Date.now().toString(36), n, at: Date.now() } }, n + ' ori regalati a tutti');
}
function dzTab(t) { PA.dz.tab = t; PA.dz.open = ''; if(t === 'sv') dzSvLoad(); if(t === 'att') dzAttLoad(); renderPage(); }

// ── salvadanai ──
async function dzSvLoad(show) {
    PA.dz.sv = { loading: true }; if(show) renderPage();
    try { const q = await (await dzCol()).where('dk', '==', DZ_PFX + 'sv').get(); PA.dz.sv = { list: q.docs.map(d => Object.assign({ id: d.id }, d.data())) }; }
    catch(e) { PA.dz.sv = { err: e.code || e.message }; }
    if(PA.page === 'derby') renderPage();
}
async function dzCoins(id, delta, set) {
    const L = PA.dz.sv && PA.dz.sv.list, p = L && L.find(x => x.id === id); if(!p) return;
    let v = delta;
    if(set) { const t = prompt('Gettoni d’ORO nel salvadanaio di ' + dzNice(p.n) + ':', p.oro || 0); if(t === null) return; const n = Math.round(+t); if(!(n >= 0 && n <= 999)) { toast('Da 0 a 999', true); return; } v = n - (p.oro || 0); }
    if(!v) return;
    p.oro = Math.max(0, (p.oro || 0) + v); renderPage();
    try { await (await dzCol()).doc(id).set({ oro: firebase.firestore.FieldValue.increment(v), at: Date.now() }, { merge: true }); audit('Giochi: salvadanaio ' + p.n + ' ' + (v > 0 ? '+' : '') + v + ' ori'); toast(dzNice(p.n) + ': ' + p.oro + ' ori'); }
    catch(e) { toast('Non salvato: ' + (e.code || e.message), true); dzSvLoad(1); }
}

// ── accessi e partite ──
async function dzAttLoad(show) {
    const per = PA.dz.per, to = new Date(), from = new Date(); from.setDate(from.getDate() - (per - 1));
    PA.dz.att = { loading: true, per }; if(show) renderPage();
    try {
        const q = await (await dzCol()).where('dk', '>=', DZ_PFX + 'att_' + dzDay(from)).where('dk', '<=', DZ_PFX + 'att_' + dzDay(to)).get();
        PA.dz.att = { per, docs: q.docs.map(d => d.data()) };
    } catch(e) { PA.dz.att = { err: e.code || e.message }; }
    if(PA.page === 'derby') renderPage();
}
function dzPer(n) { PA.dz.per = n; dzAttLoad(1); }
function dzOpen(k) { PA.dz.open = PA.dz.open === k ? '' : k; renderPage(); }
function dzPeople(docs) {
    const P = {};
    docs.forEach(d => {
        const k = d.t + '|' + d.n, p = P[k] || (P[k] = { k, n: d.n, t: d.t, acc: 0, on: 0, ms: 0, gp: 0, sc: 0, coins: 0, oro: 0, last: 0, best: {}, days: [] });
        const ses = Object.values(d.ses || {}); p.acc += ses.length;
        ses.forEach(s => { p.on += Math.max(0, (s.e || s.a) - s.a); p.last = Math.max(p.last, s.e || s.a || 0); });
        p.ms += d.ms || 0; p.gp += d.gp || 0; p.sc += d.sc || 0; p.coins += d.coins || 0; p.oro += d.oro || 0;
        (d.ev || []).forEach(e => { if(e.k === 'fine' && e.s > (p.best[e.g] || 0)) p.best[e.g] = e.s; p.last = Math.max(p.last, e.at || 0); });
        p.days.push(d);
    });
    return Object.values(P).map(p => { p.on = Math.max(p.on, p.ms); return p; }).sort((a, b) => b.last - a.last);
}
function dzEvTxt(e) {
    const g = DZ_NM[e.g] || 'gioco';
    if(e.k === 'in') return 'Apre il Derby';
    if(e.k === 'coin') return e.o ? 'Inserisce un gettone d’<b>ORO</b>' : 'Inserisce un gettone d’argento';
    if(e.k === 'gioco') return 'Inizia <b>' + esc(g) + '</b>' + (e.o ? ' con l’oro' : '');
    if(e.k === 'fine') return '<b>' + esc(g) + '</b>: ' + dzN(e.s) + ' punti' + (e.d ? ' · ' + dzDur(e.d * 1000) : '') + (e.c === false ? ' <span class="pill">senza punti</span>' : ' <span class="pill ok">punti alla squadra</span>');
    if(e.k === 'esce') return 'Esce da <b>' + esc(g) + '</b> senza finire' + (e.d ? ' · ' + dzDur(e.d * 1000) : '');
    return esc(e.k);
}
function dzDetail(p) {
    const hm = t => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    return p.days.slice().sort((a, b) => (b.day > a.day ? 1 : -1)).map(d => {
        const dt = new Date(+d.day.slice(0, 4), +d.day.slice(4, 6) - 1, +d.day.slice(6, 8)).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
        const ses = Object.values(d.ses || {}).sort((a, b) => a.a - b.a).map(s => hm(s.a) + '–' + hm(s.e || s.a)).join(', ');
        const ev = (d.ev || []).slice().sort((a, b) => a.at - b.at).filter((e, i, A) => !(e.k === 'coin' && !e.o && A[i - 1] && A[i - 1].k === 'coin' && !A[i - 1].o && e.at - A[i - 1].at < 60000));
        return `<div class="dz-day"><b>${dt}</b><small>Collegato: ${ses || '—'}</small>${ev.map(e => `<div class="dz-ev"><span>${hm(e.at)}</span><span>${dzEvTxt(e)}</span></div>`).join('')}</div>`;
    }).join('');
}

function page_derby() {
    const D = PA.derby; if(!D || D.loading) { if(!D) derbyLoad(); return loading('Carico i giochi…'); }
    if(D.err) return empty('error', 'Non riesco a leggere: ' + esc(D.err), 'err');
    const tab = PA.dz.tab, tb = (k, ic, l) => `<button class="${tab === k ? 'on' : ''}" onclick="dzTab('${k}')">${ico(ic)}${l}</button>`;
    const head = `<div class="toolbar" style="margin-bottom:12px"><div class="seg">${tb('regole', 'tune', 'Regole')}${tb('sv', 'savings', 'Salvadanai')}${tb('att', 'query_stats', 'Accessi e partite')}</div>${DZ_PFX ? '<span class="pill warn">dati di prova</span>' : ''}</div>`;
    return head + (tab === 'sv' ? dzPageSv() : tab === 'att' ? dzPageAtt() : dzPageRules());
}
function dzPageRules() {
    const d = PA.derby.doc || {}, on = d.attivo !== false, r = d.inTurno === 'no' || d.inTurno === 'min' ? d.inTurno : 'si', min = +d.inTurnoMin > 0 ? +d.inTurnoMin : 5;
    const st = d.start && d.start.toMillis ? d.start.toMillis() : 0, end = st ? st + 15 * 864e5 : 0;
    const tot = d.tot || {}, gp = d.gp || {}, dt = ms => new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    const oroG = dzOroG(d), oroM = dzOroM(d), gi = d.giochi || {};
    const opt = (k, ic, l) => `<button class="${r === k ? 'on' : ''}" onclick="${k === 'min' ? `derbyMin(${min})` : `derbySet({inTurno:'${k}'},${jsq(k === 'si' ? 'In turno: si gioca' : 'In turno: non si gioca')})`}">${ico(ic)}${l}</button>`;
    const sw = (chk, js) => `<div class="bb-act"><label class="sw"><input type="checkbox" ${chk ? 'checked' : ''} onchange="${js}"><span></span></label></div>`;
    return note('Valgono per tutti, autisti e infermieri, appena riaprono il Derby. «In turno» si capisce dal turno scritto nell’app (anche la notte che passa la mezzanotte).')
        + card('Derby del 118', 'sports_esports', `<div class="bb-row ${on ? '' : 'off'}"><div class="bb-t"><b>Derby ${on ? 'acceso' : 'spento'}</b><small>${on ? 'Si gioca e i punti contano' : 'Si vedono solo le classifiche, i giochi non partono'}</small></div>
            ${sw(on, `derbySet({attivo:this.checked},this.checked?'Derby acceso':'Derby spento')`)}</div>`)
        + card('Giochi', 'videogame_asset', DZ_GAMES.map(([n, l]) => { const g = gi[n] !== false; return `<div class="bb-row ${g ? '' : 'off'}"><div class="bb-t"><b>${l}</b><small>${g ? 'Acceso' : 'Spento: nel menu del Derby compare barrato e non parte'}</small></div>${sw(g, `dzGame(${n},this.checked)`)}</div>`; }).join(''))
        + card('Gettoni', 'toll', `<div class="bb-row ${oroG ? '' : 'off'}"><div class="bb-t"><b>🟡 Gettoni d’ORO: ${oroG ? oroG + ' al giorno' : 'spenti'}</b><small>${oroG ? `Ogni giorno arrivano nel salvadanaio di ognuno (si accumulano, al massimo ${oroM}). Solo le partite giocate con l’ORO danno punti alla squadra.` : 'Senza oro tutte le partite contano, come prima.'}</small></div></div>
            <div class="toolbar"><label>Ori al giorno <input type="number" min="0" max="20" value="${oroG}" style="width:64px" onchange="dzOro(this.value)"></label><label>Massimo nel salvadanaio <input type="number" min="1" max="999" value="${oroM}" style="width:70px" onchange="dzOroMax(this.value)"></label></div>
            <div class="bb-row" style="margin-top:10px"><div class="bb-t"><b>⚪ Gettoni d’ARGENTO: illimitati</b><small>Servono per giocare e allenarsi: nessun punto alla squadra (il record personale resta).</small></div></div>
            <div class="bb-row"><div class="bb-t"><b>Giochi che fanno punti</b><small>Acchiappa il collega, Turni in frantumi e Mortal PS ONLINE. PSRally, Rubato il paziente, Codice Rosso e Mortal PS contro il computer sono solo per giocare.</small></div></div>
            <div class="toolbar" style="margin-top:8px"><button class="btn" onclick="dzGift()">${ico('redeem')}Regala ori a tutti</button><button class="btn ghost" onclick="dzTab('sv')">${ico('savings')}Vedi i salvadanai</button></div>
            ${d.svDono && d.svDono.n ? note(`Ultimo regalo: ${d.svDono.n} ori a tutti${d.svDono.at ? ', ' + new Date(d.svDono.at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}. Arriva a ognuno quando riapre il Derby.`) : ''}`)
        + card('Chi è in turno', 'schedule', `<div class="seg">${opt('si', 'check_circle', 'Può giocare')}${opt('no', 'block', 'Non può giocare')}${opt('min', 'timer', 'Al massimo ' + min + ' minuti')}</div>
            ${r === 'min' ? `<div class="toolbar" style="margin-top:10px"><label>Minuti per turno <input type="number" min="1" max="120" value="${min}" style="width:70px" onchange="derbyMin(this.value)"></label></div>` : ''}
            ${note(r === 'si' ? 'Nessun limite.' : r === 'no' ? 'Durante il proprio turno il gioco non parte: compare «SEI IN TURNO».' : `Durante il turno si gioca per ${min} minuti in tutto; finiti quelli la partita si chiude e si riprende a fine turno.`)}`)
        + card('Sfida in corso', 'emoji_events', `<div class="bb-row"><div class="bb-t"><b>Autisti ${dzN(tot.A)} · Infermieri ${dzN(tot.I)}</b><small>${gp.A || 0} + ${gp.I || 0} partite · ${st ? dt(st) + ' – ' + dt(end) + (Date.now() >= end ? ' (finita)' : ' (in corso)') : 'parte con la prima partita, dura 15 giorni'}</small></div></div>
            <div class="bb-row"><div class="bb-t"><b>Premio</b><small>${esc(d.premio || 'non scritto')}</small></div><div class="bb-act"><button class="btn ghost" onclick="derbyPrize()">${ico('edit')}Cambia</button></div></div>
            <div class="row-act"><button class="btn ghost" onclick="derbyLoad()">${ico('refresh')}Aggiorna</button></div>`)
        + note('La nuova sfida (punti a zero) si fa dal Derby, area admin (password 1993).');
}
function dzPageSv() {
    const S = PA.dz.sv; if(!S) { dzSvLoad(); return loading('Apro i salvadanai…'); }
    if(S.loading) return loading('Apro i salvadanai…');
    if(S.err) return empty('error', 'Non riesco a leggere: ' + esc(S.err), 'err');
    const d = PA.derby.doc || {}, oroG = dzOroG(d), today = dzDay(new Date()), tf = PA.dz.team;
    const L = S.list.filter(p => !tf || p.t === tf).sort((a, b) => String(a.n).localeCompare(String(b.n)));
    const tbtn = (k, l) => `<button class="${tf === k ? 'on' : ''}" onclick="PA.dz.team='${k}';renderPage()">${l}</button>`;
    return note(`Nel salvadanaio ci sono i gettoni d’<b>ORO</b> (quelli che danno punti alla squadra): ne arrivano ${oroG} al giorno a testa${oroG ? '' : ' (oro spento)'}. Il salvadanaio nasce quando la persona apre il Derby per la prima volta.`)
        + card('Salvadanai', 'savings', `<div class="toolbar" style="margin-bottom:8px"><div class="seg">${tbtn('', 'Tutti')}${tbtn('A', 'Autisti')}${tbtn('I', 'Infermieri')}</div><button class="btn" onclick="dzGift()">${ico('redeem')}Regala ori a tutti</button><button class="btn ghost" onclick="dzSvLoad(1)">${ico('refresh')}Aggiorna</button></div>
            ${L.length ? `<div class="tbl dz-sv"><div class="tr th"><span>Chi</span><span>Ori</span><span>Usati oggi</span><span></span></div>${L.map(p => `<div class="tr"><span><b>${esc(dzNice(p.n))}</b><small>${p.t === 'A' ? 'Autista' : 'Infermiere'}</small></span>
                <span><b class="dz-c">${p.oro || 0}</b></span><span>${p.day === today ? (p.used || 0) : 0}</span>
                <span class="dz-btns"><button class="btn sm ghost" onclick="dzCoins(${jsq(p.id)},-1)">−1</button><button class="btn sm ghost" onclick="dzCoins(${jsq(p.id)},1)">+1</button><button class="btn sm ghost" onclick="dzCoins(${jsq(p.id)},5)">+5</button><button class="btn sm ghost" onclick="dzCoins(${jsq(p.id)},0,true)">${ico('edit')}</button></span></div>`).join('')}</div>`
            : empty('savings', 'Ancora nessun salvadanaio: nasce quando qualcuno apre il Derby.')}`);
}
function dzPageAtt() {
    const A = PA.dz.att; if(!A || A.per !== PA.dz.per) { dzAttLoad(); return loading('Leggo il registro…'); }
    if(A.loading) return loading('Leggo il registro…');
    if(A.err) return empty('error', 'Non riesco a leggere: ' + esc(A.err), 'err');
    const tf = PA.dz.team, ps = dzPeople(A.docs).filter(p => !tf || p.t === tf);
    const pb = (n, l) => `<button class="${PA.dz.per === n ? 'on' : ''}" onclick="dzPer(${n})">${l}</button>`, tbtn = (k, l) => `<button class="${tf === k ? 'on' : ''}" onclick="PA.dz.team='${k}';renderPage()">${l}</button>`;
    const T = ps.reduce((t, p) => { t.acc += p.acc; t.on += p.on; t.ms += p.ms; t.gp += p.gp; t.sc += p.sc; return t; }, { acc: 0, on: 0, ms: 0, gp: 0, sc: 0 });
    const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'ora' : m < 60 ? m + ' min fa' : new Date(t).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };
    return `<div class="toolbar" style="margin-bottom:10px"><div class="seg">${pb(1, 'Oggi')}${pb(7, '7 giorni')}${pb(30, '30 giorni')}</div><div class="seg">${tbtn('', 'Tutti')}${tbtn('A', 'Autisti')}${tbtn('I', 'Infermieri')}</div><button class="btn ghost" onclick="dzAttLoad(1)">${ico('refresh')}Aggiorna</button></div>`
        + `<div class="dz-kpi"><div><b>${ps.length}</b><small>operatori</small></div><div><b>${T.acc}</b><small>accessi</small></div><div><b>${dzDur(T.on)}</b><small>sul Derby</small></div><div><b>${dzDur(T.ms)}</b><small>di gioco</small></div><div><b>${T.gp}</b><small>partite</small></div><div><b>${dzN(T.sc)}</b><small>punti</small></div></div>`
        + card('Operatori', 'groups', ps.length ? `<div class="tbl dz-att"><div class="tr th"><span>Chi</span><span>Accessi e tempo</span><span>Partite</span><span>Migliori punteggi</span></div>${ps.map(p => `<div class="tr dz-row${PA.dz.open === p.k ? ' open' : ''}" onclick="dzOpen(${jsq(p.k)})">
                <span><b>${esc(dzNice(p.n))}</b><small>${p.t === 'A' ? 'Autista' : 'Infermiere'} · ${ago(p.last)}</small></span>
                <span>${p.acc} ${p.acc === 1 ? 'accesso' : 'accessi'}<small>${dzDur(p.on)} sul Derby · ${dzDur(p.ms)} di gioco</small></span>
                <span>${p.gp} ${p.gp === 1 ? 'partita' : 'partite'}<small>${dzN(p.sc)} punti · ${p.oro} ori · ${p.coins - p.oro} argento</small></span>
                <span class="muted">${Object.entries(p.best).sort((a, b) => b[1] - a[1]).map(([g, s]) => esc(DZ_NM[g] || g) + ' ' + dzN(s)).join(' · ') || '—'}</span></div>
                ${PA.dz.open === p.k ? `<div class="dz-det">${dzDetail(p)}</div>` : ''}`).join('')}</div>`
            : empty('query_stats', PA.dz.per === 1 ? 'Oggi nessuno ha ancora aperto il Derby.' : 'Nessun accesso in questo periodo.'))
        + note('Il registro parte dal 20/12/2026: le partite di prima non ci sono. Tocca un nome per vedere cosa ha fatto, giorno per giorno. «Sul Derby» = tempo con la pagina aperta; «di gioco» = tempo dentro le partite.');
}
