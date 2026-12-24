// ═══ PANORAMICA, SISTEMA e pagine dei turni ══════════════════════════════════
'use strict';

// pagine riprese da vecchio.html: con «Tutti» si vedono una squadra sotto l'altra
['nomi', 'calendari', 'copie', 'motore', 'consumi', 'notifiche'].forEach(id => { const f = window['page_' + id]; window['page_' + id] = () => multi(f); });
const modPage = page_registro;
page_registro = function() { PA.mod.team = PA.scope === 'tutti' ? 'all' : PA.scope; return `<div class="no-seg1">${modPage()}</div>`; };
modSet = function(f, v) { PA.mod[f] = v; if(f === 'days') PA.mod.open.clear(); rerender(); };

// ── panoramica ──
function teamPanel(k) {
    const cs = checksOf(k), w = worst(cs), bad = cs.filter(c => c.tone === 'err' || c.tone === 'warn'), D = PA.data[k], S = D ? D.real : [], td = S.filter(s => s.start >= day0());
    return `<section class="card tp" style="--tc:${TEAMS[k].color}"><header><h3>${TEAMS[k].name}</h3><span class="st s-${w}">${ico(TONE_ICO[w])}${w === 'ok' ? 'Tutto funziona' : w === 'wait' ? 'Controllo in corso' : plur(bad.length, 'cosa da guardare', 'cose da guardare')}</span></header>
        <div class="tp-n"><button onclick="setScope('${k}');go('accessi')"><b>${S.filter(s => s.online).length}</b>dentro adesso</button><button onclick="setScope('${k}');go('accessi')"><b>${new Set(td.map(s => s.who).filter(n => n && !isShared(n))).size}</b>operatori entrati oggi</button><button onclick="setScope('${k}');go('errori')"><b>${realProblems(k, 1).length}</b>tipi di errore oggi</button></div></section>`;
}
function page_console() {
    if(!PA.data.aut && !PA.data.inf) return loading('Controllo le due app…');
    gNeed();
    const bad = ['aut', 'inf'].flatMap(checksOf).filter(c => c.tone === 'err' || c.tone === 'warn').sort((a, b) => TONE_RANK[b.tone] - TONE_RANK[a.tone]), an = ['aut', 'inf'].flatMap(anomNew).sort((a, b) => AN_SEV[a.sev][1] - AN_SEV[b.sev][1] || b.t - a.t);
    const on = ['aut', 'inf'].flatMap(k => PA.data[k] ? PA.data[k].real.filter(s => s.online).map(s => Object.assign({ k }, s)) : []), G = PA.dz.att, D = PA.derby, ok = G && G.docs && D && D.doc, gt = ok ? gEvents().filter(e => e.at >= day0()) : [];
    return `<div class="grid2">${['aut', 'inf'].map(teamPanel).join('')}</div>
        <div class="grid2">${card(`Accessi strani <span class="cnt">${an.length}</span>`, '', an.length ? an.slice(0, 4).map(a => anRow(a, true)).join('') + `<button class="btn ghost" onclick="setScope('tutti');go('anomalie')">Vedi tutte le anomalie</button>` : empty('verified_user', 'Nessuna anomalia da vedere.', 'ok'))}
            ${card(`App e servizi <span class="cnt">${bad.length}</span>`, '', bad.length ? `<div class="chks">${bad.map(c => checkRow(Object.assign({}, c, { title: c.title + ' · ' + TEAMS[c.team].name }))).join('')}</div>` : empty('verified', 'Tutto funziona.', 'ok'))}</div>
        <div class="grid2">${card('Dentro le app adesso', '', on.length ? on.slice(0, 8).map(s => `<div class="rowi">${avatar(s.k, s.who || '?', true)}<div>${who(s.k, s.who)} ${teamTag(s.k)}<small>${lastStep(s)}</small></div></div>`).join('') : empty('login', 'Nessuno in questo momento.'))}
            ${card('Derby oggi', '', !ok ? (G && G.err ? empty('error', 'Non riesco a leggere i giochi.', 'err') : loading()) : `<div class="tp-n"><button onclick="go('gaccessi')"><b>${new Set(gt.map(e => e.key)).size}</b>operatori</button><button onclick="go('gaccessi')"><b>${gt.filter(e => e.k === 'fine').length}</b>partite</button><button onclick="go('gaccessi')"><b>${gt.filter(e => e.k === 'gioco' && e.sh).length}</b>iniziate in turno</button></div><p class="muted">Sfida: Autisti ${dzN((D.doc.tot || {}).A)}, Infermieri ${dzN((D.doc.tot || {}).I)}</p><button class="btn ghost" onclick="go('derby')">Vai alla sfida</button>`)}</div>`;
}
function page_panoramica() { return multi(k => card('', '', `<div class="chks">${checksOf(k).map(checkRow).join('')}</div>`)); }

// ── errori ──
function page_errori() {
    if(!ks().some(k => PA.data[k])) return loading();
    const all = ks().flatMap(k => errorGroups(k, PA.errDays).map(g => Object.assign({ k }, g))).sort((a, b) => b.last - a.last), real = g => g.kind !== 'rete' && g.kind !== 'info', vis = all.filter(g => PA.errShowRes || !g.resolved);
    const row = g => { const K = ERR_KIND[g.kind] || ERR_KIND.errore; return `<details class="err t-${K[1]}${g.resolved ? ' res' : ''}"><summary>${ico(K[2], 'err-ico')}<div class="err-main"><b>${esc(g.msg.length > 150 ? g.msg.slice(0, 150) + '…' : g.msg)}</b><small>${teamTag(g.k)} ${plur(g.n, 'volta', 'volte')} · ${plur(g.people.size, 'persona', 'persone')} · ultima ${ago(g.last)}${g.resolved ? ' · risolto' : ''}</small></div></summary>
        <div class="err-body"><dl class="kv"><dt>Chi</dt><dd>${esc([...g.people].map(nice).join(', '))}</dd><dt>Dispositivi</dt><dd>${esc([...g.devices].join(', ') || '—')}</dd><dt>Dove nell’app</dt><dd>${esc([...g.views].join(', ') || '—')}</dd><dt>Versioni dell’app</dt><dd>${esc([...g.vers].join(', ') || '—')}</dd><dt>Prima e ultima volta</dt><dd>${when(g.first)}, ${when(g.last)}</dd>${g.src ? `<dt>Punto del codice</dt><dd>${esc(g.src)}</dd>` : ''}</dl>${g.stack ? `<pre>${esc(g.stack)}</pre>` : ''}
        <button class="btn${g.resolved ? '' : ' primary'}" onclick="withTeam('${g.k}',()=>errResolve('${g.sig}',${!g.resolved}))">${g.resolved ? 'Riapri' : 'Segna come risolto'}</button></div></details>`; };
    const a = vis.filter(real), b = vis.filter(g => !real(g)), res = all.filter(g => g.resolved).length;
    return `<div class="toolbar">${segBtns(PA.errDays, [[1, '24 ore'], [7, '7 giorni'], [14, '14 giorni']], 'PA.errDays=$;rerender()')}${res ? `<label class="chkbox"><input type="checkbox" ${PA.errShowRes ? 'checked' : ''} onchange="PA.errShowRes=this.checked;rerender()"> Mostra i risolti (${res})</label>` : ''}</div>
        ${card(`Errori delle app <span class="cnt">${a.length}</span>`, '', a.length ? a.map(row).join('') : empty('verified', 'Nessun errore in questo periodo.', 'ok'))}
        ${b.length ? `<details class="fold"><summary>Rete e avvisi innocui (${b.length})</summary>${b.map(row).join('')}</details>` : ''}`;
}

// ── richieste ──
function page_richieste() {
    if(!ks().some(k => PA.data[k])) return loading();
    const all = ks().flatMap(k => PA.data[k] ? PA.data[k].requests.map(r => Object.assign({ k }, r)) : []).sort((a, b) => ms(b.timestamp) - ms(a.timestamp)), n = t => all.filter(r => reqState(r)[1] === t).length, L = all.filter(r => PA.reqFilter === 'all' || reqState(r)[1] === PA.reqFilter);
    return `<div class="toolbar">${segBtns(PA.reqFilter, [['warn', `Da gestire ${n('warn')}`], ['ok', `Inserite ${n('ok')}`], ['info', `Automatiche ${n('info')}`], ['all', `Tutte ${all.length}`]], 'PA.reqFilter=$;rerender()')}</div>
        ${card('', '', L.length ? `<div class="tbl"><div class="tr th"><span>Chi</span><span>Cosa</span><span>Per quando</span><span>Stato</span></div>${L.map(r => { const st = reqState(r), old = st[1] === 'warn' && Date.now() - ms(r.timestamp) > PA.limits.reqWarnD * 864e5; return `<div class="tr"><span>${who(r.k, r.name || '')} ${teamTag(r.k)}<small>inviata ${ago(ms(r.timestamp))}</small></span><span>${esc(REQ_LABELS[r.type] || r.type || '')}${r.colleague || r.with ? `<small>con ${esc(r.colleague || r.with)}</small>` : ''}</span><span>${esc(r.dateFrom || '')}${r.dateTo && r.dateTo !== r.dateFrom ? ' – ' + esc(r.dateTo) : ''}</span><span>${pill(st[0], old ? 'err' : st[1])}</span></div>`; }).join('')}</div>` : empty('inbox', 'Nessuna richiesta in questo elenco.', 'ok'))}
        ${note('Le richieste si approvano dall’Area coordinatore dell’app. Qui controlli quelle ferme da troppo tempo.')}`;
}

// ── impostazioni ──
function page_impostazioni() {
    const L = PA.limits, f = (k, l, u) => `<label class="field"><span>${l}</span><div><input type="number" min="1" value="${L[k]}" onchange="setLimit('${k}',this.value)"><em>${u}</em></div></label>`;
    return card('Quali app guardare', '', `${segBtns(modeAll(), [['ufficiale', 'App ufficiali'], ['prova', 'App di prova']], 'setModeAll($)')}<p class="muted">Vale per autisti e infermieri, solo su questo dispositivo.</p>`)
        + card('Quando un controllo diventa giallo o rosso', '', `<div class="fields">${f('motoreWarnMin', 'Motore fermo, giallo dopo', 'minuti')}${f('motoreErrMin', 'Motore fermo, rosso dopo', 'minuti')}${f('calWarnH', 'Calendari vecchi, giallo dopo', 'ore')}${f('calErrH', 'Calendari vecchi, rosso dopo', 'ore')}${f('backupWarnD', 'Nessuna copia, giallo dopo', 'giorni')}${f('backupErrD', 'Nessuna copia, rosso dopo', 'giorni')}${f('reqWarnD', 'Richiesta ferma, gialla dopo', 'giorni')}${f('readsWarn', 'Letture Firebase, giallo sopra', 'al giorno')}${f('readsErr', 'Letture Firebase, rosso sopra', 'al giorno')}</div><button class="btn" onclick="resetLimits()">Rimetti i valori iniziali</button>`)
        + card('Questo portale', '', `<p class="muted">Portale nuovo, prima versione. L’accesso è ricordato per ${PA_REMEMBER_DAYS} giorni.</p><a class="btn" href="vecchio.html">Apri il portale di prima</a> <button class="btn danger-ghost" onclick="gateLogout()">Esci dal portale</button>`);
}
