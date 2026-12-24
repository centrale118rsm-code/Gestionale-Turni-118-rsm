// ═══ OPERATORI: elenco, scheda, password e blocchi, telefoni ════════════════
'use strict';

PA.pSort = 'ultimo'; PA.ptab = 'riepilogo'; PA.fam = {}; PA.famN = 20;
function page_persone() {
    if(PA.person) return PA.data[PA.team] ? personPage(PA.team, PA.person) : loading();
    if(!ks().some(k => PA.data[k])) return loading();
    const q = nameKey(PA.pplSearch), an = {}; ks().flatMap(anomNew).forEach(a => { const x = a.k + nameKey(a.who); an[x] = (an[x] || 0) + 1; });
    let L = ks().flatMap(k => peopleList(k).filter(p => p.key !== 'NON IDENTIFICATO' && (!q || p.key.includes(q))).map(p => Object.assign(p, { k, ls: lastSeen(p), an: an[k + p.key] || 0, ph: acctPhones(k, p.name).length, rec: acctRec(k, p.name) })));
    const az = (a, b) => a.name.localeCompare(b.name, 'it');
    L.sort(PA.pSort === 'nome' ? az : PA.pSort === 'an' ? (a, b) => b.an - a.an || b.ls - a.ls : (a, b) => b.ls - a.ls || az(a, b));
    const ops = L.filter(p => !isShared(p.name)), srv = L.filter(p => isShared(p.name));
    const row = p => `<div class="tr go" onclick="go('persone',{team:'${p.k}',person:${jsq(p.name)}})"><span class="nm">${avatar(p.k, p.name, p.sess.some(s => s.online))}<span>${who(p.k, p.name)} ${teamTag(p.k)}${p.rec.left ? ' ' + pill('non lavora più') : p.rec.blocked ? ' ' + pill('bloccato', 'err') : ''}</span></span>
        <span data-l="Ultimo accesso">${p.ls ? ago(p.ls) : '<span class="muted">mai in ' + PA_SESS_DAYS + ' giorni</span>'}</span><span data-l="Aperture"><b class="num">${p.sess.length}</b></span><span data-l="Telefoni">${isShared(p.name) ? '—' : p.ph > ACCT_PH_MAX ? pill(p.ph, acctPhoneTone(p.ph)) : p.ph}</span><span data-l="Notifiche">${p.subs.length ? 'attive' : '<span class="muted">spente</span>'}</span><span data-l="Anomalie">${p.an ? pill(p.an + ' da vedere', 'warn') : '<span class="muted">nessuna</span>'}</span></div>`;
    const tbl = l => `<div class="tbl t-ppl"><div class="tr th"><span>Operatore</span><span>Ultimo accesso</span><span>Aperture</span><span>Telefoni</span><span>Notifiche</span><span>Anomalie</span></div>${l.map(row).join('')}</div>`;
    return `<div class="toolbar">${searchBox('ppl', PA.pplSearch, 'Cerca un operatore', 'PA.pplSearch=this.value')}${segBtns(PA.pSort, [['ultimo', 'Ultimo accesso'], ['nome', 'Nome'], ['an', 'Anomalie']], 'PA.pSort=$;rerender()')}</div>
        ${card(`Operatori <span class="cnt">${ops.length}</span>`, '', ops.length ? tbl(ops) : empty('person_search', 'Nessun operatore con questo nome.'))}
        ${srv.length ? card('Accessi condivisi e di servizio', '', tbl(srv)) : ''}`;
}

// ── scheda: tutto di una persona in un posto solo ──
function personPage(k, name) {
    const p = peopleList(k).find(x => x.key === nameKey(name)) || (acctNames(k).includes(name) ? { key: nameKey(name), name, sess: [], mods: [], reqs: [], subs: [] } : null); if(!p) return empty('person_off', 'Persona non trovata');
    const an = anomalies(k).filter(a => nameKey(a.who) === p.key), acc = acctRec(k, p.name), ph = acctPhones(k, p.name), on = p.sess.some(s => s.online), sh = shiftAt(k, p.name, Date.now());
    const tab = PA.ptab, tabs = [['riepilogo', 'Riepilogo'], ['account', 'Password'], ['fam', 'Familiari ' + famPhones(k, p.name).length], ['app', 'Nell’app'], ['svago', 'Giochi'], ['storia', 'Storia']];
    const body = tab === 'account' ? personAcc(k, p, acc) : tab === 'fam' ? personFam(k, p, acc) : tab === 'app' ? personApp(k, p) : tab === 'svago' ? personFun(k, p) : tab === 'storia' ? personStory(p) : personSum(k, p, an, acc, ph);
    return `<div class="pd-head">${avatar(k, p.name, on, true)}<div><h2>${esc(nice(p.name))}</h2><small>${teamTag(k)} ${on ? '<b class="live-t">dentro adesso</b>' : lastSeen(p) ? 'ultimo accesso ' + when(lastSeen(p)) : 'nessun accesso in ' + PA_SESS_DAYS + ' giorni'}${sh ? ' · in turno: ' + esc(sh.toLowerCase()) : ''}${acc.left ? ' · non lavora più' : acc.blocked ? ' · bloccato' : ''}</small></div></div>
        ${segBtns(tab, tabs, 'PA.ptab=$;rerender()')}${body}`;
}
function personSum(k, p, an, acc, ph) {
    const dv = {}; p.sess.forEach(s => { const d = dv[s.device] = dv[s.device] || { n: 0, last: 0, ua: s.ua, e: 0 }; d.n++; d.last = Math.max(d.last, s.last || s.start); d.e += (s.errors || []).length; });
    const devs = Object.entries(dv).sort((a, b) => b[1].last - a[1].last);
    return `<div class="kpis">${kpi('', p.sess.length, 'aperture', PA_SESS_DAYS + ' giorni')}${kpi('', ph.length, 'telefoni', ACCT_PH_DAYS + ' giorni', ph.length > ACCT_PH_MAX && !ACCT_PH_FREE.includes(p.name) ? 'warn' : '')}${kpi('', p.subs.length ? 'attive' : 'spente', 'notifiche', '', p.subs.length ? 'ok' : 'warn')}${kpi('', p.mods.length, 'modifiche ai turni', '7 giorni')}${kpi('', p.reqs.length, 'richieste', '')}</div>
        ${card('Anomalie di accesso', '', an.length ? an.map(a => anRow(a)).join('') : empty('verified_user', 'Nessuna anomalia.', 'ok'))}
        ${card('Da dove entra', '', devs.length ? devs.map(([d, v]) => `<div class="rowi">${ico(/Android|iOS|iPhone/i.test(d) ? 'smartphone' : 'computer')}<div><b>${esc(d)}</b><small>${esc([osVersion(v.ua), browserLabel(v.ua)].filter(Boolean).join(' · '))} · ${plur(v.n, 'apertura', 'aperture')} · ultima ${ago(v.last)}</small></div>${v.e ? pill(v.e + ' errori', 'err') : ''}</div>`).join('') : empty('devices', 'Nessun dispositivo.'))}`;
}
function personAcc(k, p, acc) {
    const out = acc.out || {}, linked = ((PA.acctDevs || {})[k + '|' + p.name] || []).filter(d => !out[d.uid]);
    return `<div class="grid2">${card('Password', '', `<p class="muted">Password: ${acc.blocked ? 'account bloccato' : acc.h ? 'scelta da ' + esc(nice(p.name)) : 'ancora quella provvisoria (118)'}${acc.fam ? ' · accesso familiare attivo' : ''}</p><div class="acts">${acctBtns(k, p.name, acc)}<button class="btn sm" onclick="releaseName('${k}',${jsq(p.name)})">Libera il nome in «Chi sei?»</button></div>`)}
            ${card('Telefoni collegati all’account', '', linked.length ? linked.map(d => `<div class="rowi">${ico('smartphone')}<div><b>${esc(d.dev)}</b><small>app ${esc(TEAMS[d.app] ? TEAMS[d.app].name.toLowerCase() : d.app || '')} · visto ${ago(d.at)}</small></div></div>`).join('') : empty('smartphone', 'Nessun telefono collegato.'))}</div>`;
}
function personApp(k, p) {
    const steps = p.sess.flatMap(stepsOf), ss = p.sess.slice().sort((a, b) => b.start - a.start);
    return `<div class="grid2">${card('Pagine più guardate', '', topOf(steps, ['view']))}${card('Pulsanti più toccati', '', topOf(steps, ['tap', 'open']))}</div>
        ${card('Passo per passo', '', ss.length ? ss.slice(0, 25).map(s => sessCard(s, false)).join('') : empty('hourglass_empty', 'Nessuna apertura in ' + PA_SESS_DAYS + ' giorni.'))}`;
}
// ── familiari: chi entra col codice familiare di questa persona ──
const famAll = (k, n) => (PA.acctDevs || {})['fam|' + k + '|' + n] || [];
const famPhones = (k, n) => famAll(k, n).filter(d => d.at && Date.now() - d.at <= ACCT_PH_DAYS * 864e5);   // stessa misura dei telefoni dell'operatore
function famOpen(k, n) { go('account', { team: k, person: n, tab: 'fam' }); }
// tutti gli accessi salvati, non solo gli ultimi 14 giorni: si leggono quando si apre la scheda
async function famLoad(k, n) {
    const id = k + '|' + n; PA.fam[id] = { loading: true }; PA.famN = 20;
    try { const C = T(k), q = await (await fdb(C.fb)).collection(C.sessions.col).where('via', '==', 'familiare di ' + n).get(); PA.fam[id] = { list: q.docs.map(d => normSession(C.sessions.kind, d.id, d.data() || {})).filter(s => !isTestSess(s)).sort((a, b) => b.start - a.start) }; }
    catch(e) { PA.fam[id] = { err: e.code || e.message }; }
    if(PA.person) rerender();
}
function personFam(k, p, acc) {
    const F = PA.fam[k + '|' + p.name], dev = famAll(k, p.name); if(!F) famLoad(k, p.name);
    if(!F || F.loading) return loading('Leggo gli accessi dei familiari…'); if(F.err) return empty('error', 'Non riesco a leggere: ' + esc(F.err), 'err');
    const L = F.list, steps = L.flatMap(stepsOf), last = L.length ? L[0] : null;
    return `<div class="kpis">${kpi('', famPhones(k, p.name).length, 'telefoni di familiari', 'usati in ' + ACCT_PH_DAYS + ' giorni')}${kpi('', L.length, 'accessi in tutto', L.length ? 'dal ' + new Date(L[L.length - 1].start).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : '')}${kpi('', last ? ago(last.last || last.start) : 'mai', 'ultimo accesso', '')}${kpi('', acc.fam ? 'attivo' : 'spento', 'codice familiare', '', acc.fam ? 'ok' : '')}</div>
        <div class="grid2">${card('Telefoni dei familiari', '', dev.length ? dev.map(d => `<div class="rowi">${ico('smartphone')}<div><b>${esc(d.dev)}</b><small>visto ${ago(d.at)}</small></div></div>`).join('') : empty('smartphone', 'Nessun telefono di familiari collegato.'))}${card('Cosa guardano di più', '', topOf(steps, ['view']))}</div>
        ${card(`Tutti gli accessi <span class="cnt">${L.length}</span>`, '', L.length ? L.slice(0, PA.famN).map(s => withTeam(k, () => sessCard(s, false))).join('') + (L.length > PA.famN ? `<button class="btn" onclick="PA.famN+=20;rerender()">Mostra altri ${Math.min(20, L.length - PA.famN)}</button>` : '') : empty('hourglass_empty', 'Nessun accesso di familiari salvato.'))}
        ${note('I familiari entrano tutti con lo stesso codice: si vede da quale telefono, non il nome di chi lo usa.')}`;
}
function personFun(k, p) {
    const W = PA.wheel[k]; if(!W) wheelLoad(k);
    const t = k === 'aut' ? 'A' : 'I'; gNeed();
    const w = W && W.draws ? wheelCount(W.draws)[p.key] : null, G = PA.dz.att && PA.dz.att.docs ? dzPeople(PA.dz.att.docs).find(x => x.t === t && nameKey(x.n) === p.key) : null;
    return card('Ruota della sfiga', '', !W || W.loading ? loading() : W.err ? empty('error', 'Non riesco a leggere: ' + esc(W.err), 'err') : w ? `<div class="kpis">${BANDS.map((b, i) => kpi('', w.b[i], 'volte ' + b.l.toLowerCase(), b.d)).join('')}${kpi('', w.tot, 'in tutto', '')}</div>` : empty('casino', 'Non è mai uscito in una fascia oraria.'))
        + card('Derby del 118, ' + gPerTxt(), '', !PA.dz.att || PA.dz.att.loading ? loading() : G ? `<div class="kpis">${kpi('', G.acc, 'accessi', '')}${kpi('', dzDur(G.on), 'sul Derby', '')}${kpi('', G.gp, 'partite', '')}${kpi('', dzN(G.sc), 'punti', '')}</div>${dzDetail(G)}` : empty('sports_esports', 'Non ha giocato ' + gPerTxt() + '.'));
}
function personStory(p) {
    const ev = [];
    p.sess.forEach(s => ev.push({ t: s.start, ic: 'login', h: `Ha aperto l’app da <b>${esc(s.device)}</b>`, s: sessDur(s) }));
    p.mods.forEach(e => { const it = e.items || []; ev.push({ t: ms(e.t), ic: 'edit_calendar', h: `Ha salvato <b>${plur(it.length, 'modifica', 'modifiche')}</b> ai turni`, s: e.note || it.slice(0, 4).map(x => String(x.key || '').replace('__', ' ').replace('@', ' ')).join(', ') }); });
    p.reqs.forEach(r => ev.push({ t: ms(r.timestamp), ic: 'inbox', h: `Ha chiesto <b>${esc(REQ_LABELS[r.type] || r.type || 'qualcosa')}</b>`, s: (r.dateFrom || '') + ' · ' + reqState(r)[0] }));
    ev.sort((a, b) => b.t - a.t);
    return card('Cronologia', '', ev.length ? `<ul class="tl">${ev.slice(0, 120).map(e => `<li><i>${ico(e.ic)}</i><time>${when(e.t)}</time><div>${e.h}</div>${e.s ? `<small>${esc(e.s)}</small>` : ''}</li>`).join('')}</ul>` : empty('hourglass_empty', 'Ancora niente.'));
}

// ── password e blocchi ──
const acctBtns = (t, n, r) => `<button class="btn sm" onclick="acctResetAsk('${t}',${jsq(n)})">Riporta a 118</button><button class="btn sm ${r.blocked ? '' : 'danger-ghost'}" onclick="acctBlockAsk('${t}',${jsq(n)},${!r.blocked})">${r.blocked ? 'Sblocca' : 'Blocca'}</button>${r.fam ? `<button class="btn sm" onclick="acctFamOffAsk('${t}',${jsq(n)})">Togli familiare</button>` : ''}`;
// chi è dell'altra squadra ma apre anche questa app (Barbieri): l'app gli crea qui il codice familiare, senza password. Non è un account
const acctGhost = (t, n) => { const R = PA.acct.roster && PA.acct.roster[t], o = acctRec(t === 'aut' ? 'inf' : 'aut', n); return Array.isArray(R) && !R.includes(n) && !acctRec(t, n).h && !acctRec(t, n).blocked && !!o.h; };
function page_account() {
    if(PA.person) return PA.data[PA.team] ? personPage(PA.team, PA.person) : loading();
    if(!PA.acct) return PA.refreshing ? loading('Carico gli account…') : empty('cloud_off', 'Non riesco a leggere l’elenco degli account.', 'err');
    const q = nameKey(PA.acctSearch), all = ks().flatMap(t => acctNames(t).filter(n => !acctGhost(t, n)).map(n => ({ t, n, r: acctRec(t, n), ph: acctPhones(t, n), fam: famPhones(t, n).length })));
    const L = all.filter(x => !q || nameKey(x.n).includes(q)); L.sort(PA.acctSort === 'tel' ? (a, b) => b.ph.length - a.ph.length || a.n.localeCompare(b.n, 'it') : (a, b) => a.n.localeCompare(b.n, 'it'));
    const st = r => r.left ? pill('Non lavora più') : r.blocked ? pill('Bloccato', 'err') : r.h ? pill('Scelta' + (r.at ? ' il ' + new Date(r.at).toLocaleDateString('it-IT') : ''), 'ok') : pill('Provvisoria (118)', 'warn');
    return `<div class="kpis">${kpi('', all.length, 'account', '')}${kpi('', all.filter(x => x.r.h).length, 'con password scelta', '', 'ok')}${kpi('', all.filter(x => !x.r.h && !x.r.blocked && !x.r.left).length, 'ancora con la 118', '', 'warn')}${kpi('', all.filter(x => x.r.blocked).length, 'bloccati', '')}${kpi('', all.filter(x => x.ph.length > ACCT_PH_MAX && !ACCT_PH_FREE.includes(x.n)).length, 'con più di ' + ACCT_PH_MAX + ' telefoni', '', 'warn')}</div>
        <div class="toolbar">${searchBox('acct', PA.acctSearch, 'Cerca un account', 'PA.acctSearch=this.value')}${segBtns(PA.acctSort, [['nome', 'Nome'], ['tel', 'Più telefoni']], 'PA.acctSort=$;rerender()')}</div>
        ${card('', '', `<div class="tbl t-acct"><div class="tr th"><span>Nome</span><span>Password</span><span>Telefoni</span><span>Familiari</span><span></span></div>${L.map(({ t, n, r, ph, fam }) => `<div class="tr"><span>${who(t, n)} ${teamTag(t)}</span><span data-l="Password">${st(r)}</span><span data-l="Telefoni">${pill(plur(ph.length, 'telefono', 'telefoni'), ACCT_PH_FREE.includes(n) ? '' : acctPhoneTone(ph.length))}<small>${ph.slice(0, 3).map(d => esc(d.dev)).join(', ')}${ph.length > 3 ? ' +' + (ph.length - 3) : ''}</small></span><span data-l="Familiari">${r.fam || fam ? `<button class="btn sm" onclick="famOpen('${t}',${jsq(n)})">${plur(fam, 'collegato', 'collegati')}${ico('chevron_right')}</button>` : '<span class="muted">codice spento</span>'}</span><span class="acts"><button class="btn sm" onclick="go('account',{team:'${t}',person:${jsq(n)},tab:'account'})">Gestisci</button></span></div>`).join('')}</div>`)}
        ${note('<b>Riporta a 118</b>: la persona rientra con la password provvisoria e ne sceglie una nuova; i telefoni già collegati restano dentro. <b>Blocca</b>: esce subito da tutti i telefoni, familiari compresi. Ogni app o browser conta come un telefono.')}`;
}
PA.telQ = '';
function page_telefoni() {
    if(!PA.acctDevs) return PA.refreshing ? loading() : empty('cloud_off', 'Non riesco a leggere i telefoni.', 'err');
    const q = nameKey(PA.telQ), all = Object.values(PA.acctDevs).flat().filter(d => ks().includes(d.team)).sort((a, b) => b.at - a.at), old = d => Date.now() - d.at > 30 * 864e5, L = all.filter(d => !q || nameKey(d.name + ' ' + d.dev).includes(q));
    return `<div class="kpis">${kpi('', all.length, 'telefoni collegati', '')}${kpi('', all.filter(d => !old(d)).length, 'usati in 30 giorni', '', 'ok')}${kpi('', all.filter(old).length, 'fermi da più di 30 giorni', '')}${kpi('', all.filter(d => d.fam).length, 'di familiari', '')}</div>
        <div class="toolbar">${searchBox('tel', PA.telQ, 'Cerca nome o telefono', 'PA.telQ=this.value')}</div>
        ${card('', '', `<div class="tbl"><div class="tr th"><span>Di chi</span><span>Telefono</span><span>Ultima volta</span><span>App</span></div>${L.slice(0, 200).map(d => `<div class="tr"><span>${d.fam ? '<b>Familiare di ' + esc(nice(d.name)) + '</b>' : who(d.team, d.name || '')} ${teamTag(d.team)}</span><span>${esc(d.dev)}</span><span>${old(d) ? pill(ago(d.at), 'warn') : ago(d.at)}</span><span class="muted">${esc(TEAMS[d.app] ? TEAMS[d.app].name : d.app || '')}</span></div>`).join('')}</div>${L.length > 200 ? '<p class="muted">Mostrati i 200 più recenti.</p>' : ''}`)}`;
}
