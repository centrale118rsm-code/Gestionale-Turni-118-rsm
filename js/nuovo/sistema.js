// ═══ INIZIO, SISTEMA e pagine dei turni ══════════════════════════════════
'use strict';

// pagine riprese da vecchio.html: con «Tutti» si vedono una squadra sotto l'altra
['nomi', 'calendari', 'copie', 'motore', 'consumi', 'notifiche'].forEach(id => { const f = window['page_' + id]; window['page_' + id] = () => multi(f); });
const modPage = page_registro;
page_registro = function() { PA.mod.team = PA.scope === 'tutti' ? 'all' : PA.scope; return `<div class="no-seg1">${modPage()}</div>`; };
modSet = function(f, v) { PA.mod[f] = v; if(f === 'days') PA.mod.open.clear(); rerender(); };

// ── inizio: cosa controllare, chi c'è adesso, le sezioni ──
function page_console() {
    if(!PA.data.aut && !PA.data.inf) return loading('Controllo le due app…');
    gNeed();
    const T2 = ['aut', 'inf'], bad = T2.flatMap(checksOf).filter(c => c.tone === 'err' || c.tone === 'warn').sort((a, b) => TONE_RANK[b.tone] - TONE_RANK[a.tone]), an = T2.flatMap(anomNew).sort((a, b) => AN_SEV[a.sev][1] - AN_SEV[b.sev][1] || b.t - a.t), wait = T2.some(k => !PA.data[k]);
    const inn = k => PA.data[k] ? PA.data[k].real.filter(s => s.online).length : 0, G = PA.dz.att, n = bad.length + (an.length ? 1 : 0), red = bad.some(c => c.tone === 'err') || an.some(a => a.sev === 'err');
    const now = (k, l, v, c) => `<button onclick="${c}"><b>${v}</b><span${k ? ` class="tt" style="--tc:${TEAMS[k].color}"` : ''}>${l}</span></button>`;
    return `<section class="card todo ${n ? red ? 'err' : 'warn' : 'ok'}"><header>${ico(n ? 'error' : 'check_circle')}<h3>${n ? 'Da controllare' : wait ? 'Controllo in corso' : 'Tutto a posto'}</h3></header>
            ${an.length ? `<button class="chk t-${an[0].sev === 'err' ? 'err' : 'warn'}" onclick="setScope('tutti');go('anomalie')"><span class="chk-ico">${ico('gpp_maybe')}</span><span class="chk-main"><b>${plur(an.length, 'accesso strano', 'accessi strani')}</b><small>${esc(an[0].title)}: ${esc(nice(an[0].who || 'senza nome'))}${an.length > 1 ? ' e altri' : ''}</small></span>${ico('chevron_right', 'chev')}</button>` : ''}
            ${bad.map(c => checkRow(Object.assign({}, c, { title: c.title + ' · ' + TEAMS[c.team].name }))).join('')}
            ${n ? '' : '<p class="muted">Nessun accesso strano e le app funzionano.</p>'}</section>
        <section class="card now"><header><h3>Dentro adesso</h3></header><div class="tp-n">${T2.map(k => now(k, TEAMS[k].name, inn(k), `setScope('${k}');go('accessi')`)).join('')}${now('', 'nel Derby', G && G.docs ? gOnline().length : '…', "go('gaccessi')")}</div></section>
        <h2 class="hub-h">Sezioni</h2><section class="card hub">${MENU.filter(c => c.d).map(c => hubRow(c.go, c.ic, c.l, c.d, c.id)).join('')}</section>`;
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
const reqDate = d => /^\d{4}-\d\d-\d\d$/.test(d || '') ? new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : esc(d || '');
function page_richieste() {
    if(!ks().some(k => PA.data[k])) return loading();
    const all = ks().flatMap(k => PA.data[k] ? PA.data[k].requests.map(r => Object.assign({ k }, r)) : []).sort((a, b) => ms(b.timestamp) - ms(a.timestamp)), n = t => all.filter(r => reqState(r)[1] === t).length, L = all.filter(r => PA.reqFilter === 'all' || reqState(r)[1] === PA.reqFilter);
    return `<div class="toolbar">${segBtns(PA.reqFilter, [['warn', `Da gestire ${n('warn')}`], ['ok', `Inserite ${n('ok')}`], ['info', `Automatiche ${n('info')}`], ['all', `Tutte ${all.length}`]], 'PA.reqFilter=$;rerender()')}</div>
        ${card('', '', L.length ? `<div class="tbl"><div class="tr th"><span>Chi</span><span>Cosa</span><span>Per quando</span><span>Stato</span></div>${L.map(r => { const st = reqState(r), old = st[1] === 'warn' && Date.now() - ms(r.timestamp) > PA.limits.reqWarnD * 864e5; return `<div class="tr"><span>${who(r.k, r.name || '')} ${teamTag(r.k)}<small>inviata ${ago(ms(r.timestamp))}</small></span><span>${esc(REQ_LABELS[r.type] || r.type || '')}${r.swapWith || r.colleague || r.with ? `<small>con ${esc(nice(r.swapWith || r.colleague || r.with))}</small>` : ''}</span><span>${reqDate(r.dateFrom)}${r.dateTo && r.dateTo !== r.dateFrom ? ' – ' + reqDate(r.dateTo) : ''}</span><span>${pill(st[0], old ? 'err' : st[1])}</span></div>`; }).join('')}</div>` : empty('inbox', 'Nessuna richiesta in questo elenco.', 'ok'))}
        ${note('Le richieste si approvano dall’Area coordinatore dell’app. Qui controlli quelle ferme da troppo tempo. «Da gestire» vuol dire che nei turni non c’è ancora: il portale guarda le caselle vere, non solo il segno sulla richiesta.')}`;
}

// ── impostazioni ──
function page_impostazioni() {
    const L = PA.limits, f = (k, l, u) => `<label class="field"><span>${l}</span><div><input type="number" min="1" value="${L[k]}" onchange="setLimit('${k}',this.value)"><em>${u}</em></div></label>`;
    return card('Quali app guardare', '', `${segBtns(modeAll(), [['ufficiale', 'App ufficiali'], ['prova', 'App di prova']], 'setModeAll($)')}<p class="muted">Vale per autisti e infermieri, solo su questo dispositivo.</p>`)
        + card('Quando un controllo diventa giallo o rosso', '', `<div class="fields">${f('motoreWarnMin', 'Motore fermo, giallo dopo', 'minuti')}${f('motoreErrMin', 'Motore fermo, rosso dopo', 'minuti')}${f('calWarnH', 'Calendari vecchi, giallo dopo', 'ore')}${f('calErrH', 'Calendari vecchi, rosso dopo', 'ore')}${f('backupWarnD', 'Nessuna copia, giallo dopo', 'giorni')}${f('backupErrD', 'Nessuna copia, rosso dopo', 'giorni')}${f('reqWarnD', 'Richiesta ferma, gialla dopo', 'giorni')}${f('readsWarn', 'Letture Firebase, giallo sopra', 'al giorno')}${f('readsErr', 'Letture Firebase, rosso sopra', 'al giorno')}</div><button class="btn" onclick="resetLimits()">Rimetti i valori iniziali</button>`)
        + card('Questo portale', '', `<p class="muted">L’accesso è ricordato per ${PA_REMEMBER_DAYS} giorni.</p><a class="btn" href="vecchio.html">Apri il portale di prima</a> <button class="btn danger-ghost" onclick="gateLogout()">Esci dal portale</button>`);
}
