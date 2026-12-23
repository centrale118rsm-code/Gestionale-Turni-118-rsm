// ═══ GIOCHI: sfida, chi gioca e cosa fa, classifiche, salvadanai, regole ═════
// Dati, regole e azioni restano quelli di js/derby.js (stesso documento derby118/sfida).
'use strict';

const G_PAGES = ['derby', 'gaccessi', 'gclassifiche', 'gsalva', 'gregole'];
const TK = { A: 'aut', I: 'inf' };
const gRe = () => { if(G_PAGES.includes(PA.page) || PA.page === 'console' || PA.person) rerender(); };
PA.dz.per = 7; PA.gView = 'persone'; PA.gGame = 0; PA.gQ = '';
derbyLoad = async function() { PA.derby = { loading: true }; try { const s = await (await DERBY_REF()).get(); PA.derby = { doc: s.exists ? s.data() : {} }; } catch(e) { PA.derby = { err: e.code || e.message }; } gRe(); };
dzAttLoad = async function(show) {
    const per = PA.dz.per; PA.dz.att = { loading: true, per }; if(show) rerender();
    try { const q = await (await dzCol()).where('dk', '>=', DZ_PFX + 'att_' + dzDay(new Date(day0(per - 1)))).where('dk', '<=', DZ_PFX + 'att_' + dzDay(new Date())).get(); if(PA.dz.per === per) PA.dz.att = { per, docs: q.docs.map(d => d.data()) }; }
    catch(e) { PA.dz.att = { err: e.code || e.message, per }; } gRe();
};
dzPer = function(n) { PA.dz.per = n; dzAttLoad(true); };
dzOpen = function(k) { PA.dz.open = PA.dz.open === k ? '' : k; rerender(); };
dzTab = function(t) { go({ sv: 'gsalva', att: 'gaccessi', regole: 'gregole' }[t] || 'derby'); };
function gNeed() { if(!PA.derby) derbyLoad(); if(!PA.dz.att || PA.dz.att.per !== PA.dz.per) dzAttLoad(); }
const gPerTxt = () => PA.dz.per === 1 ? 'oggi' : 'negli ultimi ' + PA.dz.per + ' giorni';
const gPer = () => segBtns(PA.dz.per, [[1, 'Oggi'], [7, '7 giorni'], [15, '15 giorni'], [30, '30 giorni']], 'dzPer($)') + `<button class="btn ghost" onclick="derbyLoad();dzAttLoad(true)">Rileggi</button>${DZ_PFX ? pill('dati di prova', 'warn') : ''}`;
function gWait() { gNeed(); const D = PA.derby, A = PA.dz.att; if(!D || D.loading || !A || A.loading) return loading('Leggo i giochi…'); const e = D.err || A.err; return e ? empty('error', 'Non riesco a leggere i giochi: ' + esc(e), 'err') : ''; }

// tutto quello che è successo nel periodo, in fila
function gEvents() {
    const A = PA.dz.att, I = (ICS.aut && ICS.aut.at || 0) + '|' + (ICS.inf && ICS.inf.at || 0); if(A.ev && A.evI === I) return A.ev;
    A.evI = I; return A.ev = A.docs.flatMap(d => (d.ev || []).map(e => Object.assign({ n: d.n, tk: TK[d.t], key: d.t + '|' + d.n }, e, { sh: e.k === 'gioco' || e.k === 'fine' ? shiftAt(TK[d.t], d.n, e.at) : '' }))).sort((a, b) => b.at - a.at);
}
const gOnline = () => (PA.dz.att && PA.dz.att.docs || []).filter(d => Object.values(d.ses || {}).some(s => Date.now() - (s.e || 0) < 150000));

// ── sfida in corso ──
function page_derby() {
    const w = gWait(); if(w) return w;
    const d = PA.derby.doc, tot = d.tot || {}, gp = d.gp || {}, a = tot.A || 0, i = tot.I || 0, st = ms(d.start), end = st ? st + 15 * 864e5 : 0, left = end ? Math.max(0, Math.ceil((end - Date.now()) / 864e5)) : 0;
    const pl = Object.values(d.p || {}).filter(p => p && p.n && p.s > 0).sort((x, y) => y.s - x.s), on = gOnline(), ev = gEvents(), fin = ev.filter(e => e.k === 'fine');
    const days = []; for(let x = PA.dz.per - 1; x >= 0; x--) { const t = new Date(day0(x)); days.push({ id: dzDay(t), l: String(t.getDate()), tip: t.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }), aut: 0, inf: 0 }); }
    fin.forEach(e => { const r = days.find(x => x.id === dzDay(new Date(e.at))); if(r) r[e.tk]++; });
    const lead = a === i ? 'Pareggio' : a > i ? 'Avanti gli Autisti' : 'Avanti gli Infermieri', off = d.attivo === false;
    return `<section class="card match"><div class="m-side" style="--tc:${TEAMS.aut.color}"><small>Autisti</small><b>${dzN(a)}</b><span>${plur(gp.A || 0, 'partita', 'partite')}</span></div>
            <div class="m-mid"><strong>${off ? 'Derby spento' : lead}</strong><span>${a === i ? '' : 'di ' + dzN(Math.abs(a - i)) + ' punti'}</span><small>${end ? (Date.now() > end ? 'Sfida finita' : left === 1 ? 'Finisce domani o oggi' : 'Mancano ' + left + ' giorni') + ', fino al ' + new Date(end).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : 'Parte con la prima partita'}</small></div>
            <div class="m-side r" style="--tc:${TEAMS.inf.color}"><small>Infermieri</small><b>${dzN(i)}</b><span>${plur(gp.I || 0, 'partita', 'partite')}</span></div>
            <div class="m-bar"><i style="flex:${a || (i ? 0 : 1)};background:${TEAMS.aut.color}"></i><i style="flex:${i || (a ? 0 : 1)};background:${TEAMS.inf.color}"></i></div>
            <p>Premio: ${esc(d.premio || 'non scritto')} <button class="btn sm" onclick="derbyPrize()">Cambia</button></p></section>
        <div class="toolbar">${gPer()}</div>
        <div class="grid2">${card('Partite al giorno', '', PA.dz.per === 1 ? `<p class="big">${plur(fin.length, 'partita finita', 'partite finite')} oggi</p>` : withAll(() => teamCols(days, 'partite')))}
            ${card('Punti portati alla squadra', '', pl.length ? `<div class="rank">${pl.slice(0, 8).map((p, x) => `<div><em>${x + 1}</em>${who(TK[p.t], p.n)} ${teamTag(TK[p.t])}<span class="num">${dzN(p.s)}</span></div>`).join('')}</div>` : empty('emoji_events', 'Ancora nessun punto in questa sfida.'))}</div>
        ${card('Giochi', '', gGames(ev))}
        ${card('Nel Derby adesso', '', on.length ? on.map(x => `<div class="rowi">${avatar(TK[x.t], x.n, true)}<div>${who(TK[x.t], x.n)} ${teamTag(TK[x.t])}<small>${(() => { const e = (x.ev || []).slice().sort((m, n) => n.at - m.at)[0]; return e ? dzEvTxt(e) : ''; })()}</small></div></div>`).join('') : empty('sports_esports', 'Nessuno in questo momento.'))}`;
}
function withAll(fn) { const s = PA.scope, p = PA.page; PA.scope = 'tutti'; PA.page = 'gaccessi'; try { return fn(); } finally { PA.scope = s; PA.page = p; } }
function gGames(ev) {
    const gi = PA.derby.doc.giochi || {};
    return `<div class="tbl t-games"><div class="tr th"><span>Gioco</span><span>Partite finite</span><span>Lasciate a metà</span><span>Tempo</span><span>Giocatori</span><span>Miglior punteggio</span></div>${DZ_GAMES.map(([n, l]) => { const e = ev.filter(x => x.g === n), f = e.filter(x => x.k === 'fine'), q = e.filter(x => x.k === 'esce'), best = f.slice().sort((a, b) => b.s - a.s)[0];
        return `<div class="tr"><span><b>${l}</b>${gi[n] === false ? ' ' + pill('spento') : ''}</span><span data-l="Partite" class="num">${f.length}</span><span data-l="A metà" class="num">${q.length}</span><span data-l="Tempo">${dzDur(f.concat(q).reduce((s, x) => s + (x.d || 0) * 1000, 0))}</span><span data-l="Giocatori" class="num">${new Set(e.map(x => x.key)).size}</span><span data-l="Migliore">${best ? dzN(best.s) + ' <small>' + esc(nice(best.n)) + '</small>' : '<span class="muted">—</span>'}</span></div>`; }).join('')}</div>`;
}

// ── chi gioca e cosa fa ──
function page_gaccessi() {
    const w = gWait(); if(w) return `<div class="toolbar">${gPer()}</div>` + w;
    const show = ks(), q = nameKey(PA.gQ), ev = gEvents().filter(e => show.includes(e.tk)), sh = {}, shG = {};
    ev.forEach(e => { if(e.k === 'gioco' && e.sh) sh[e.key] = (sh[e.key] || 0) + 1; if(e.k === 'fine' || e.k === 'esce') { const x = shG[e.key] = shG[e.key] || {}; x[e.g] = (x[e.g] || 0) + 1; } });
    const ps = dzPeople(PA.dz.att.docs).filter(p => show.includes(TK[p.t])), P = ps.filter(p => !q || nameKey(p.n).includes(q)), S = f => ps.reduce((s, p) => s + p[f], 0), turn = Object.values(sh).reduce((a, b) => a + b, 0);
    const list = ev.filter(e => e.k !== 'coin' && (!PA.gGame || e.g === PA.gGame) && (!q || nameKey(e.n).includes(q)));
    const persone = P.length ? `<div class="tbl t-gp"><div class="tr th"><span>Operatore</span><span>Accessi</span><span>Tempo sul Derby</span><span>Partite</span><span>A cosa gioca</span><span>Punti</span><span>Gettoni spesi</span><span>In turno</span></div>${P.map(p => { const o = PA.dz.open === p.k, g = Object.entries(shG[p.k] || {}).sort((a, b) => b[1] - a[1]);
            return `<div class="tr go${o ? ' open' : ''}" onclick="dzOpen(${jsq(p.k)})"><span class="nm">${ico(o ? 'expand_less' : 'expand_more')}<span>${who(TK[p.t], p.n)} ${teamTag(TK[p.t])}<small>ultima volta ${ago(p.last)}</small></span></span><span data-l="Accessi" class="num">${p.acc}</span><span data-l="Tempo">${dzDur(p.on)}<small>${dzDur(p.ms)} in partita</small></span><span data-l="Partite" class="num">${p.gp}</span><span data-l="Gioca a" class="wide">${g.map(([n, c]) => esc(DZ_NM[n] || 'Gioco') + ' ' + c).join(', ') || '<span class="muted">solo guardato</span>'}</span><span data-l="Punti" class="num">${dzN(p.sc)}</span><span data-l="Gettoni spesi">${p.oro} oro<small>${Math.max(0, p.coins - p.oro)} argento</small></span><span data-l="In turno">${sh[p.k] ? pill(plur(sh[p.k], 'partita', 'partite'), 'warn') : '<span class="muted">no</span>'}</span></div>${o ? `<div class="dz-det">${dzDetail(p)}</div>` : ''}`; }).join('')}</div>` : empty('sports_esports', 'Nessuno ' + gPerTxt() + '.');
    let day = ''; const tempo = list.length ? list.slice(0, 250).map(e => { const d = new Date(e.at).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }), h = d !== day ? `<h4 class="day">${d}</h4>` : ''; day = d; return h + `<div class="ev"><time>${hm(e.at)}</time><span>${who(e.tk, e.n)} ${teamTag(e.tk)}</span><span>${dzEvTxt(e)}${e.sh && e.k === 'gioco' ? ' ' + pill('in turno: ' + e.sh.toLowerCase(), 'warn') : ''}</span></div>`; }).join('') + (list.length > 250 ? '<p class="muted">Mostrate le 250 cose più recenti.</p>' : '') : empty('sports_esports', 'Niente con questi filtri.');
    return `<div class="toolbar">${gPer()}${searchBox('g', PA.gQ, 'Cerca un operatore', 'PA.gQ=this.value')}</div>
        <div class="kpis">${kpi('', ps.length, 'operatori', gPerTxt())}${kpi('', S('acc'), 'accessi al Derby', '')}${kpi('', dzDur(S('on')), 'sul Derby', dzDur(S('ms')) + ' in partita')}${kpi('', S('gp'), 'partite finite', '')}${kpi('', turn, 'partite iniziate in turno', turn && PA.derby.doc.inTurno === 'no' ? 'la regola lo vieta' : 'dai calendari turni', turn ? 'warn' : 'ok')}</div>
        <div class="toolbar">${segBtns(PA.gView, [['persone', 'Per operatore'], ['tempo', 'In ordine di tempo']], 'PA.gView=$;rerender()')}${PA.gView === 'tempo' ? `<select class="sel" aria-label="Gioco" onchange="PA.gGame=+this.value;rerender()"><option value="0">Tutti i giochi</option>${DZ_GAMES.map(([n, l]) => `<option value="${n}"${PA.gGame === n ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}</div>
        ${card(PA.gView === 'tempo' ? 'Cosa è successo' : 'Operatori', '', PA.gView === 'tempo' ? tempo : persone)}
        ${note('Il registro parte dal 20/12/2026. Tocca una riga per vedere cosa ha fatto, giorno per giorno. «In turno» confronta l’ora della partita con il calendario dei turni di quella persona.')}`;
}

// ── classifiche e coppe ──
function page_gclassifiche() {
    const w = gWait(); if(w) return w;
    const d = PA.derby.doc, show = ks(), P = Object.values(d.p || {}).filter(p => p && p.n && show.includes(TK[p.t])), H = (d.storico || []).slice().reverse();
    const cups = { A: 0, I: 0 }; H.forEach(x => { if(!x.fin) return; const a = (x.tot || {}).A || 0, i = (x.tot || {}).I || 0; if(a !== i) cups[a > i ? 'A' : 'I']++; });
    return `<div class="grid2">${DZ_GAMES.map(([n, l]) => { const L = P.filter(p => p['b' + n] > 0).sort((a, b) => b['b' + n] - a['b' + n]).slice(0, 10);
            return card(l, '', L.length ? `<div class="rank">${L.map((p, i) => `<div><em>${i + 1}</em>${who(TK[p.t], p.n)} ${show.length > 1 ? teamTag(TK[p.t]) : ''}<span class="num" title="${p['d' + n] ? 'il ' + new Date(p['d' + n]).toLocaleDateString('it-IT') : ''}">${dzN(p['b' + n])}</span></div>`).join('')}</div>` : empty('leaderboard', 'Nessun record in questa sfida.')); }).join('')}</div>
        ${card('Sala delle coppe', '', `<div class="kpis">${kpi('', cups.A, 'coppe Autisti', '')}${kpi('', cups.I, 'coppe Infermieri', '')}</div>${H.length ? `<div class="tbl"><div class="tr th"><span>Sfida</span><span>Vince</span><span>Punteggio</span><span>Miglior giocatore</span></div>${H.map(x => { const a = (x.tot || {}).A || 0, i = (x.tot || {}).I || 0, dt = t => t ? new Date(ms(t)).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '?';
            return `<div class="tr"><span>${dt(x.start)} – ${dt(x.end)}</span><span>${!x.fin ? pill('azzerata prima della fine') : a === i ? 'Pareggio' : teamTag(a > i ? 'aut' : 'inf')}</span><span data-l="Punti">${dzN(a)} a ${dzN(i)}<small>autisti, infermieri</small></span><span>${x.mvp ? esc(nice(x.mvp.n)) + `<small>${dzN(x.mvp.s)} punti</small>` : '<span class="muted">—</span>'}</span></div>`; }).join('')}</div>` : empty('emoji_events', 'Nessuna sfida finita finora.')}`)}
        ${note('Per ogni gioco conta solo il punteggio più alto di ognuno nella sfida in corso.')}`;
}
// ── salvadanai: quanti ori ha ognuno, quanti gliene arrivano, quanti ne ha spesi ──
// Gli ori del giorno li accredita il Derby quando la persona lo apre (conti.js, svOpen): il numero salvato
// resta fermo finché non rientra. Qui si rifà lo stesso conto, così si vede quanti ne ha davvero adesso.
const gDayNum = id => Math.round(new Date(+id.slice(0, 4), +id.slice(4, 6) - 1, +id.slice(6, 8)).getTime() / 864e5);
function gWallet(o, d) {
    const per = dzOroG(d), max = dzOroM(d), today = dzDay(new Date()), saved = typeof o.oro === 'number' ? o.oro : null, gift = d.svDono;
    let oro = saved === null ? per : saved;
    if(saved !== null && o.od && o.od !== today) { const n = Math.max(0, gDayNum(today) - gDayNum(o.od)); if(n) oro = Math.max(oro, Math.min(max, oro + n * per)); }
    if(gift && gift.id && o.dono !== gift.id) oro = Math.min(999, oro + (+gift.n || 0));
    return { oro, wait: oro - (saved || 0), today: o.day === today ? o.used || 0 : 0, full: per > 0 && oro >= max };
}
// gettoni inseriti dall'inizio della sfida, dal registro del Derby
dzSvLoad = async function(show) {
    PA.dz.sv = { loading: true }; if(show) rerender();
    try {
        const start = ms(((PA.derby || {}).doc || {}).start), c = await dzCol();
        const [q, a] = await Promise.all([c.where('dk', '==', DZ_PFX + 'sv').get(), c.where('dk', '>=', DZ_PFX + 'att_' + dzDay(new Date(start || day0(14)))).where('dk', '<=', DZ_PFX + 'att_' + dzDay(new Date())).get()]);
        const sp = {}; a.docs.forEach(x => { const r = x.data(), k = r.t + '|' + r.n, s = sp[k] || (sp[k] = { oro: 0, arg: 0, days: [] }), oro = r.oro || 0, arg = Math.max(0, (r.coins || 0) - oro); s.oro += oro; s.arg += arg; s.days.push({ id: String(r.dk).slice(-8), oro, arg }); });
        PA.dz.sv = { start, sp, list: q.docs.map(x => Object.assign({ id: x.id }, x.data())) };
    } catch(e) { PA.dz.sv = { err: e.code || e.message }; } gRe();
};
const gSpent = p => PA.dz.sv.sp[p.t + '|' + p.n] || { oro: 0, arg: 0, days: [] };
// scrive il totale giusto e segna gli ori di oggi come già arrivati: altrimenti il Derby li sommerebbe di nuovo
dzCoins = async function(id, delta, set) {
    const L = PA.dz.sv && PA.dz.sv.list, p = L && L.find(x => x.id === id), d = PA.derby.doc || {}; if(!p) return;
    let to = null;
    if(set) { const t = prompt('Quanti gettoni d’ORO deve avere ' + dzNice(p.n) + '?', gWallet(p, d).oro); if(t === null) return; to = Math.round(+t); if(!t.trim() || !(to >= 0 && to <= 999)) { toast('Da 0 a 999', true); return; } }
    try {
        const c = await dzCol(), ref = c.doc(id), up = await c.firestore.runTransaction(async tx => {
            const s = await tx.get(ref), o = s.exists ? s.data() : {}, w = { oro: Math.max(0, Math.min(999, to === null ? gWallet(o, d).oro + delta : to)), od: dzDay(new Date()), at: Date.now() };
            if(d.svDono && d.svDono.id) w.dono = d.svDono.id;
            tx.set(ref, w, { merge: true }); return Object.assign({}, o, w);
        });
        Object.assign(p, up); audit('Giochi: salvadanaio ' + p.n + ' portato a ' + up.oro + ' ori'); toast(dzNice(p.n) + ': ' + plur(up.oro, 'oro', 'ori')); rerender();
    } catch(e) { toast('Non salvato: ' + (e.code || e.message), true); dzSvLoad(true); }
};
function page_gsalva() {
    const w = gWait(); if(w) return w;
    const S = PA.dz.sv; if(!S) dzSvLoad(); if(!S || S.loading) return loading('Apro i salvadanai…'); if(S.err) return empty('error', 'Non riesco a leggere: ' + esc(S.err), 'err');
    const d = PA.derby.doc, per = dzOroG(d), max = dzOroM(d), show = ks(), from = new Date(S.start || day0(14)).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
    const L = S.list.filter(p => show.includes(TK[p.t])).map(p => ({ p, w: gWallet(p, d), s: gSpent(p) })).sort((a, b) => b.w.oro - a.w.oro || String(a.p.n).localeCompare(b.p.n)), sum = f => L.reduce((t, x) => t + f(x), 0);
    const row = ({ p, w, s }) => { const k = 'sv' + p.id, o = PA.dz.open === k;
        return `<div class="tr go${o ? ' open' : ''}" onclick="dzOpen(${jsq(k)})"><span class="nm">${ico(o ? 'expand_less' : 'expand_more')}<span>${who(TK[p.t], p.n)} ${teamTag(TK[p.t])}</span></span>
            <span data-l="Ha adesso"><b class="dz-c">${w.oro}</b>${w.full ? ' ' + pill('pieno', 'warn') : ''}${w.wait > 0 ? `<small>di cui ${w.wait} appena apre il Derby</small>` : ''}</span><span data-l="Riceve al giorno" class="num">${per ? '+' + per : '0'}</span><span data-l="Spesi oggi" class="num">${w.today}</span><span data-l="Spesi nella sfida" class="num">${s.oro}</span>
            <span class="dz-btns" onclick="event.stopPropagation()"><button class="btn sm" aria-label="Togli un oro" onclick="dzCoins(${jsq(p.id)},-1)">−1</button><button class="btn sm" aria-label="Aggiungi un oro" onclick="dzCoins(${jsq(p.id)},1)">+1</button><button class="btn sm" onclick="dzCoins(${jsq(p.id)},0,true)">Cambia</button></span></div>${o ? `<div class="dz-det">${s.days.length ? s.days.slice().sort((a, b) => b.id.localeCompare(a.id)).map(x => `<div class="sv-d"><span>${new Date(+x.id.slice(0, 4), +x.id.slice(4, 6) - 1, +x.id.slice(6)).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</span><span>${x.oro} d’oro, ${x.arg} d’argento</span></div>`).join('') : '<p class="muted">In questa sfida non ha ancora usato gettoni.</p>'}</div>` : ''}`; };
    return `<div class="kpis">${kpi('', per ? '+' + per : 'spento', 'ori al giorno a testa', per ? 'si accumulano fino a ' + max : '')}${kpi('', sum(x => x.w.oro), 'ori disponibili adesso', plur(L.length, 'operatore', 'operatori'))}${kpi('', sum(x => x.w.today), 'ori spesi oggi', '')}${kpi('', sum(x => x.s.oro), 'ori spesi nella sfida', 'dal ' + from)}</div>
        ${card('Gettoni d’oro di ognuno', '', `<div class="toolbar"><button class="btn" onclick="dzGift()">Regala ori a tutti</button><button class="btn ghost" onclick="go('gregole')">Cambia gli ori al giorno</button><button class="btn ghost" onclick="derbyLoad();dzSvLoad(true)">Rileggi</button></div>
            ${L.length ? `<div class="tbl t-sv"><div class="tr th"><span>Operatore</span><span>Ha adesso</span><span>Riceve al giorno</span><span>Spesi oggi</span><span>Spesi nella sfida</span><span></span></div>${L.map(row).join('')}</div>` : empty('savings', 'Ancora nessun salvadanaio: nasce quando qualcuno apre il Derby.')}`)}
        ${note(`${per ? `Ogni operatore riceve ${plur(per, 'oro', 'ori')} al giorno. Arrivano quando apre il Derby, insieme a quelli dei giorni in cui non è entrato.` : 'Gli ori sono spenti: nessuno ne riceve.'} «Spesi» vuol dire messi nella console. L’argento è illimitato: tocca una riga per vedere oro e argento giorno per giorno. Chi non ha mai aperto il Derby non è in elenco.`)}`;
}
function page_gregole() { const w = gWait(); return w || dzPageRules(); }
