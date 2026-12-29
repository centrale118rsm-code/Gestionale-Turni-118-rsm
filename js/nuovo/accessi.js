// ═══ ACCESSI: chi entra, anomalie, cosa fanno nell'app ═══════════════════════
'use strict';

// ── ANOMALIE ────────────────────────────────────────────────────────────────
// Si ricavano da quello che le app salvano già: aperture, tocchi, telefoni collegati, account.
// Ogni voce: { id, sev: 'err'|'warn'|'info', type, k, who, t, title, text }.
const AN_TYPE = {
    bloccato: ['Account bloccato che entra', 'block'], tentativi: ['Password sbagliata', 'password'], telefoni: ['Troppi telefoni', 'devices'], sconosciuto: ['Nome non in elenco', 'person_alert'],
    insieme: ['Due dispositivi insieme', 'compare_arrows'], raffica: ['Aperture a raffica', 'bolt'], nuovo: ['Dispositivo nuovo', 'phonelink_ring'], notte: ['Di notte, non in turno', 'bedtime'],
    provvisoria: ['Password provvisoria', 'key'], linux: ['Computer Linux', 'terminal']
};
const AN_SEV = { err: ['Grave', 0], warn: ['Da guardare', 1], info: ['Per sapere', 2] };
PA.anSeen = new Set(lsGet('pa_an_seen', []));
const devKey = s => (s.device || '') + '|' + (osVersion(s.ua) || '').split(' ')[0];
const pickedName = a => { const m = /^([A-ZÀ-Ü' ]{2,})$/.exec(String(a.w || '').trim()); return m && /Chi sta entrando/.test(a.d || '') ? m[1] : ''; };

function anomalies(k) {
    const D = PA.data[k]; if(!D) return [];
    const c = PA._an && PA._an[k], sig = D.at + '|' + (PA.acct ? 1 : 0) + '|' + (ICS[k] && ICS[k].at || 0) + '|' + D.real.length; if(c && c.sig === sig) return c.list;
    const out = [], now = Date.now(), add = (type, sev, who, t, text, key) => out.push({ id: [k, type, nameKey(who), key || ymd(new Date(t))].join('|'), type, sev, k, who, t, title: AN_TYPE[type][0], text });
    const by = {}; D.real.forEach(s => { if(s.start) (by[s.who || ''] = by[s.who || ''] || []).push(s); });
    const roster = peopleOf(k);

    Object.entries(by).forEach(([n, L]) => {
        L.sort((a, b) => a.start - b.start); const lastS = L[L.length - 1], last = lastS.last || lastS.start;
        const linux = L.filter(s => /Linux/.test(s.device) || s.device === 'Linux');
        if(linux.length) { const l = linux[linux.length - 1]; add('linux', 'info', n || 'Non identificato', l.start, `${plur(linux.length, 'apertura', 'aperture')} da un computer Linux. Di solito sono le prove di Claude; se non ne sai niente, controlla cosa ha fatto.`); }
        if(!n) return;
        // solo nomi personali da qui in poi: Centrale, Guardiola e simili sono usati da tanti
        if(isShared(n)) return;
        const rn = roster.find(x => nameKey(x) === nameKey(n)), r = rn ? acctRec(k, rn) : {};
        if(roster.length && !rn) add('sconosciuto', 'warn', n, last, `È entrato con un nome che non è nell’elenco account degli ${TEAMS[k].name.toLowerCase()}: ${plur(L.length, 'apertura', 'aperture')}.`);
        const leftAt = r.left ? ms(r.left.at) || 0 : 0;
        if(r.left && last > leftAt + 6e4) add('bloccato', 'err', n, last, 'Risulta «non lavora più», ma ha aperto l’app dopo essere stato tolto.');
        else if(r.blocked) add('bloccato', now - last < 2 * 864e5 ? 'err' : 'warn', n, last, `L’account è bloccato. L’ultima apertura è di ${ago(last)}: controlla se è di prima o dopo il blocco (la data del blocco non viene salvata).`);
        if(rn && PA.acct && !r.h && !r.blocked && !r.left) add('provvisoria', 'info', n, last, 'Usa l’app ma non ha ancora scelto una password sua: vale quella provvisoria, uguale per tutti.', 'sempre');
        // due dispositivi diversi attivi insieme per almeno 10 minuti
        const ov = []; L.forEach((x, i) => L.slice(i + 1).forEach(y => { const m = (Math.min(x.last || x.start, y.last || y.start) - y.start) / 6e4; if(m >= 10 && devKey(x) !== devKey(y)) ov.push({ x, y, m }); }));
        if(ov.length) { const o = ov[ov.length - 1]; add('insieme', 'warn', n, o.y.start, `${esc(o.x.device)} e ${esc(o.y.device)} aperti insieme per ${Math.round(o.m)} min${ov.length > 1 ? `, successo ${ov.length} volte in ${PA_SESS_DAYS} giorni` : ''}. Può essere la stessa persona con telefono e computer, oppure due persone con la stessa password.`); }
        // tante aperture in un'ora
        let best = [0, 0]; L.forEach((x, i) => { let j = i; while(j < L.length && L[j].start - x.start < 36e5) j++; if(j - i > best[0]) best = [j - i, x.start]; });
        if(best[0] >= 10) add('raffica', 'warn', n, best[1], `${best[0]} aperture in un’ora, dalle ${hm(best[1])}. Di solito è l’app che si blocca e viene riaperta: guarda i suoi errori.`);
        // dispositivo mai visto prima (serve un po' di storia per dirlo)
        const seen = {}; L.forEach(s => { const d = devKey(s); if(!seen[d]) seen[d] = s; });
        Object.values(seen).forEach(s => { if(now - s.start < 3 * 864e5 && L.filter(x => x.start < s.start).length >= 3) add('nuovo', 'info', n, s.start, `Primo accesso da ${esc(s.device)}: nei giorni prima usava ${esc([...new Set(L.filter(x => x.start < s.start).map(x => x.device))].join(', '))}.`, devKey(s)); });
        // di notte fuori turno (il turno si legge dal calendario di ognuno)
        const nt = L.filter(s => { const h = new Date(s.start).getHours(); return h >= 1 && h < 5 && shiftAt(k, n, s.start) === ''; });
        if(nt.length) { const s = nt[nt.length - 1]; add('notte', 'info', n, s.start, `Ha aperto l’app alle ${hm(s.start)} senza essere in turno${nt.length > 1 ? ` (${nt.length} volte in ${PA_SESS_DAYS} giorni)` : ''}.`); }
    });
    // password sbagliate: nome scelto, «Entra» premuto e nessuno è entrato (oppure «Entra» premuto 3 volte o più)
    const tries = {};
    D.real.forEach(s => { let nm = ''; const n = { t: 0 }; (s.acts || []).forEach(a => { nm = pickedName(a) || nm; if(a.w === 'Entra' && /Chi sta entrando/.test(a.d || '')) { n.t++; n.at = a.t; } });
        if(!n.t || (s.who && n.t < 3)) return; const m = roster.find(x => nm && nm.endsWith(nameKey(x))) || nm || s.who || 'Nome non scelto', x = tries[m] = tries[m] || { n: 0, at: 0, dev: new Set(), ok: false }; x.n += n.t; x.at = Math.max(x.at, n.at || s.start); x.dev.add(s.device); if(s.who) x.ok = true; });
    Object.entries(tries).forEach(([n, x]) => add('tentativi', x.n >= 5 && !x.ok ? 'err' : 'warn', n, x.at, `${plur(x.n, 'tentativo', 'tentativi')} con «Entra» ${x.ok ? 'prima di riuscire a entrare' : 'senza riuscire a entrare'}, da ${esc([...x.dev].join(', '))}.${x.ok ? '' : ' Se ha dimenticato la password, riportala a 118.'}`));
    if(PA.acct) roster.filter(n => !ACCT_PH_FREE.includes(n)).forEach(n => { const p = acctPhones(k, n); if(p.length > ACCT_PH_MAX) add('telefoni', p.length > ACCT_PH_MAX + 1 ? 'err' : 'warn', n, p[0].at, `Entra da ${p.length} telefoni in ${ACCT_PH_DAYS} giorni: ${p.map(d => esc(d.dev)).join(', ')}.`, p.length); });
    out.sort((a, b) => AN_SEV[a.sev][1] - AN_SEV[b.sev][1] || b.t - a.t);
    PA._an = PA._an || {}; PA._an[k] = { sig, list: out }; return out;
}
const anomNew = k => anomalies(k).filter(a => a.sev !== 'info' && !PA.anSeen.has(a.id));
function anSee(id, on) { on ? PA.anSeen.add(id) : PA.anSeen.delete(id); lsSet('pa_an_seen', [...PA.anSeen].slice(-400)); rerender(); }
function anRow(a, compact) {
    const seen = PA.anSeen.has(a.id), rn = peopleOf(a.k).find(x => nameKey(x) === nameKey(a.who));
    return `<div class="an s-${a.sev}${seen ? ' seen' : ''}"><span class="an-i">${ico(AN_TYPE[a.type][1])}</span><div class="an-t"><div><b>${esc(a.title)}</b> · ${who(a.k, a.who)} ${teamTag(a.k)}</div><p>${a.text}</p><small>${when(a.t)} · ${ago(a.t)}</small></div>
        ${compact ? '' : `<div class="an-a">${a.type === 'tentativi' && rn ? `<button class="btn sm" onclick="acctResetAsk('${a.k}',${jsq(rn)})">Riporta a 118</button>` : ''}<button class="btn sm ghost" onclick="anSee(${jsq(a.id)},${!seen})">${seen ? 'Rimetti da vedere' : 'Vista'}</button></div>`}</div>`;
}
PA.anF = '';
function page_anomalie() {
    if(!ks().some(k => PA.data[k])) return loading();
    const all = ks().flatMap(anomalies).sort((a, b) => AN_SEV[a.sev][1] - AN_SEV[b.sev][1] || b.t - a.t), types = [...new Set(all.map(a => a.type))];
    if(PA.anF && !types.includes(PA.anF)) PA.anF = '';
    const list = all.filter(a => !PA.anF || a.type === PA.anF), open = list.filter(a => !PA.anSeen.has(a.id)), seen = list.filter(a => PA.anSeen.has(a.id));
    const group = s => { const l = open.filter(a => a.sev === s); return l.length ? card(AN_SEV[s][0] + ` <span class="cnt">${l.length}</span>`, '', l.map(a => anRow(a)).join('')) : ''; };
    return `<p class="lead">Accessi fuori dal normale negli ultimi ${PA_SESS_DAYS} giorni. Quando ne hai controllato uno premi <b>Vista</b>: esce dal conto nel menu, su questo dispositivo.</p>
        ${types.length > 1 ? `<div class="toolbar"><select class="sel" aria-label="Tipo" onchange="PA.anF=this.value;rerender()"><option value="">Tutti i tipi (${all.length})</option>${types.map(t => `<option value="${t}"${PA.anF === t ? ' selected' : ''}>${AN_TYPE[t][0]} (${all.filter(a => a.type === t).length})</option>`).join('')}</select></div>` : ''}
        ${open.length ? group('err') + group('warn') + group('info') : card('', '', empty('verified_user', 'Nessuna anomalia da vedere.', 'ok'))}
        ${seen.length ? `<details class="fold"><summary>Già viste (${seen.length})</summary>${seen.map(a => anRow(a)).join('')}</details>` : ''}
        ${note('Le app non salvano da dove si collega una persona (luogo o indirizzo internet), quindi un accesso da un posto strano qui non si può vedere. La password sbagliata si ricava dai tocchi su «Entra».')}`;
}

// ── CHI ENTRA ───────────────────────────────────────────────────────────────
PA.acP = 1; PA.acQ = ''; PA.acAll = false;
const sessOf = from => ks().flatMap(k => PA.data[k] ? PA.data[k].real.filter(s => s.start >= from).map(s => Object.assign({ k }, s)) : []).sort((a, b) => b.start - a.start);
function lastStep(s) { const st = stepsOf(s).filter(x => x.k !== 'app'), l = st[st.length - 1]; return l ? stepText(l) : esc(s.current || 'Ha solo aperto l’app'); }
function openChart(L, days) {
    const rows = [];
    if(days === 1) for(let h = 0; h < 24; h++) rows.push({ l: String(h), tip: 'Ore ' + h + '–' + (h + 1), aut: 0, inf: 0 });
    else for(let i = days - 1; i >= 0; i--) { const d = new Date(day0(i)); rows.push({ l: String(d.getDate()), tip: d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }), aut: 0, inf: 0, t: ymd(d) }); }
    L.forEach(s => { const d = new Date(s.start), r = days === 1 ? rows[d.getHours()] : rows.find(x => x.t === ymd(d)); if(r) r[s.k]++; });
    return teamCols(rows, 'aperture');
}
function page_accessi() {
    if(!ks().some(k => PA.data[k])) return loading();
    const from = PA.acP === 1 ? day0() : day0(PA.acP - 1), L = sessOf(from), on = sessOf(0).filter(s => s.online), q = nameKey(PA.acQ);
    const P = {}; L.forEach(s => { const key = s.k + '|' + (s.who || ''), p = P[key] = P[key] || { k: s.k, n: s.who, l: [], ms: 0 }; p.l.push(s); p.ms += Math.max(0, (s.last || s.start) - s.start); });
    const ppl = Object.values(P).filter(p => !q || nameKey(p.n || 'Non identificato').includes(q)).sort((a, b) => (b.l[0].last || 0) - (a.l[0].last || 0)), shown = PA.acAll ? ppl : ppl.slice(0, 25);
    const inn = new Set(L.map(s => s.k + nameKey(s.who))), out = ks().flatMap(k => activePeople(k).filter(n => !inn.has(k + nameKey(n))).map(n => ({ k, n })));
    const day = PA.acP === 1 ? 'oggi' : 'in ' + PA.acP + ' giorni';
    return `<div class="toolbar">${segBtns(PA.acP, [[1, 'Oggi'], [7, '7 giorni'], [14, '14 giorni']], 'PA.acP=$;rerender()')}${searchBox('ac', PA.acQ, 'Cerca un operatore', 'PA.acQ=this.value')}</div>
        <div class="kpis">${kpi('', on.length, 'dentro adesso', '', on.length ? 'ok' : '')}${kpi('', ppl.filter(p => p.n && !isShared(p.n)).length, 'operatori entrati', day)}${kpi('', L.length, 'aperture', day)}${kpi('', L.filter(s => !s.who).length, 'senza nome', 'fermi alla schermata di ingresso')}</div>
        ${on.length ? card('Dentro adesso', '', on.map(s => `<div class="rowi">${avatar(s.k, s.who || '?', true)}<div>${who(s.k, s.who)} ${teamTag(s.k)}<small>${esc(s.device)} · da ${sessDur(s)}${s.via ? ' · ' + esc(s.via) : ''}</small></div><span class="r muted">${lastStep(s)}</span></div>`).join('')) : ''}
        ${card('Chi è entrato ' + day, '', shown.length ? `<div class="tbl t-acc"><div class="tr th"><span>Operatore</span><span>Aperture</span><span>Tempo nell’app</span><span>Dispositivi</span><span>Ultima cosa fatta</span></div>${shown.map(p => { const s = p.l[0], m = Math.round(p.ms / 6e4);
            return `<div class="tr"><span>${who(p.k, p.n)} ${teamTag(p.k)}<small>${s.online ? '<b class="live-t">dentro adesso</b>' : 'ultima volta ' + ago(s.last || s.start)}</small></span><span data-l="Aperture"><b class="num">${p.l.length}</b></span><span data-l="Tempo">${m < 1 ? 'meno di 1 min' : dzDur(p.ms)}</span><span data-l="Da">${esc([...new Set(p.l.map(x => x.device))].join(', '))}</span><span class="muted wide">${lastStep(s)}${s.via ? `<small>${esc(s.via)}</small>` : ''}</span></div>`; }).join('')}</div>${ppl.length > shown.length ? `<button class="btn ghost" onclick="PA.acAll=true;rerender()">Mostra tutti (${ppl.length})</button>` : ''}` : empty('login', 'Nessuno con questi filtri.'))}
        ${out.length ? card(`Non è entrato ${day} <span class="cnt">${out.length}</span>`, '', `<div class="names">${out.map(x => who(x.k, x.n)).join('')}</div>`) : ''}
        ${card(PA.acP === 1 ? 'Aperture di oggi, ora per ora' : 'Aperture al giorno', '', openChart(L, PA.acP))}`;
}

// ── COSA FANNO NELL'APP (passo per passo) ───────────────────────────────────
function page_attivita() {
    if(!ks().some(k => PA.data[k])) return loading();
    // si guarda l'ultimo uso, non l'apertura: chi tiene l'app aperta da ore (o da ieri) sta in cima quando la usa
    const from = day0(PA.actP - 1), at = s => s.last || s.start, all = sessOf(0).filter(s => at(s) >= from).sort((a, b) => at(b) - at(a)), names = [...new Set(all.map(sessWho))].sort((a, b) => a.localeCompare(b)), q = PA.actQ.trim().toLowerCase();
    if(PA.actWho && !names.includes(PA.actWho)) PA.actWho = '';
    const list = all.filter(s => !PA.actWho || sessWho(s) === PA.actWho).filter(s => !q || [sessWho(s), s.device].concat(stepsOf(s).map(x => x.w + ' ' + (x.d || ''))).some(x => String(x || '').toLowerCase().includes(q)));
    const steps = list.flatMap(stepsOf).filter(x => !x.t || x.t >= from);
    return `<div class="toolbar">${segBtns(PA.actP, [[1, 'Oggi'], [3, '3 giorni'], [7, '7 giorni'], [14, '14 giorni']], 'PA.actP=$;rerender()')}
            <select class="sel" aria-label="Persona" onchange="PA.actWho=this.value;rerender()"><option value="">Tutte le persone</option>${names.map(n => `<option value="${esc(n)}"${n === PA.actWho ? ' selected' : ''}>${esc(nice(n))}</option>`).join('')}</select>
            ${searchBox('act', PA.actQ, 'Cerca, per esempio reperibilità', 'PA.actQ=this.value')}</div>
        <div class="grid2">${card('Pagine più guardate', '', topOf(steps, ['view']))}${card('Pulsanti più toccati', '', topOf(steps, ['tap', 'open']))}</div>
        ${card(`Passo per passo <span class="cnt">${list.length}</span>`, '', list.length ? list.slice(0, 40).map(s => withTeam(s.k, () => sessCard(s, true))).join('') + (list.length > 40 ? `<p class="muted">Queste sono le 40 più recenti. Scegli una persona per vedere le altre.</p>` : '') : empty('hourglass_empty', 'Nessuna apertura con questi filtri.'))}
        ${note('Si vedono le schermate, i pulsanti e le caselle toccate, l’entrata e l’uscita. Mai quello che una persona scrive.')}`;
}
