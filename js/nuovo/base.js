// ═══ PORTALE NUOVO (index.html, 23/12/2026) · menu, squadra, ricerca ══════════
// Usa gli stessi file di vecchio.html per i dati e le azioni (config, core, data, checks, bibbia,
// modifiche, derby) e qui ne sostituisce menu, intestazione e pagine: le funzioni con lo stesso
// nome scritte dopo vincono su quelle di prima.
'use strict';

// colori delle squadre: non usano rosso, giallo e verde, che qui vogliono dire solo problema / attenzione / ok
TEAMS.aut.color = '#2a63d4'; TEAMS.inf.color = '#c2417f';
// il portale nuovo parte dalle app UFFICIALI e ricorda la sua scelta a parte
PA.mode = lsGet('pa_mode_nuovo', { aut: 'ufficiale', inf: 'ufficiale' });
PA.scope = lsGet('pa_scope', 'tutti');                       // 'tutti' | 'aut' | 'inf'

// ── menu: sette sezioni, ognuna con la sua pagina di ingresso (h-…) che elenca le voci divise per gruppo ──
// voce: [pagina, nome, icona, cosa ci trovi, s]. s: 'A' = si può vedere Tutti, 'O' = una squadra alla volta, '' = non dipende dalla squadra
const MENU = [
    { id: 'home', ic: 'home', l: 'Inizio', d: '', g: [['', [['console', 'Inizio', 'home', '', '']]]] },
    { id: 'accessi', ic: 'login', l: 'Accessi', d: 'Chi entra nelle app e se c’è qualcosa di strano', g: [['', [
        ['accessi', 'Chi è entrato', 'login', 'Chi è dentro adesso, chi è entrato e chi no', 'A'],
        ['anomalie', 'Accessi strani', 'gpp_maybe', 'Troppi telefoni, password sbagliate, notti fuori turno', 'A'],
        ['attivita', 'Cosa fanno nell’app', 'touch_app', 'Pagine aperte e pulsanti toccati, passo per passo', 'A']]]] },
    { id: 'operatori', ic: 'groups', l: 'Persone', d: 'Schede, password, telefoni e familiari', g: [['', [
        ['persone', 'Schede operatori', 'badge', 'Tutto di una persona in un posto solo', 'A'],
        ['account', 'Password e familiari', 'key', 'Riporta a 118, blocca, familiari collegati', 'A'],
        ['telefoni', 'Telefoni collegati', 'smartphone', 'Tutti i telefoni che entrano nelle app', 'A'],
        ['limite', 'Limite e chi non lavora più', 'phonelink_lock', 'Quanti dispositivi a persona e chi non deve più entrare', ''],
        ['nomi', 'Nomi occupati', 'person_off', 'Libera un nome rimasto preso su un altro telefono', 'A']]]] },
    { id: 'turni', ic: 'calendar_month', l: 'Turni', d: 'Richieste, ferie e chi ha modificato cosa', g: [['', [
        ['richieste', 'Richieste', 'inbox', 'Ferie, permessi e cambi chiesti dagli operatori', 'A'],
        ['registro', 'Modifiche ai turni', 'history', 'Chi ha cambiato quale turno, e quando', 'A'],
        ['autoreq', 'Richieste automatiche', 'bolt', 'Quali richieste entrano da sole nei turni', 'O'],
        ['ferie', 'Regole ferie', 'beach_access', 'Quanti assenti insieme e periodi bloccati', 'O'],
        ['desiderate', 'Ferie desiderate', 'event_available', 'Chi le ha scritte e quanti giorni ha chiesto', 'O'],
        ['insieme', 'Chi lavora con chi', 'diversity_3', 'Quanti turni fa ognuno con ogni collega', 'O']]]] },
    { id: 'auto', ic: 'auto_fix_high', l: 'Turni automatici', sh: 'Crea turni', d: 'Crea i turni in automatico e decidi le regole', g: [['', [
        ['crea', 'Crea i turni', 'auto_fix_high', 'Fai una prova, guardala, poi mettila nei turni', 'O'],
        ['regole', 'Regole e importanza', 'format_list_numbered', 'Quale regola vince quando due si scontrano', 'O'],
        ['verifica', 'Controlla i turni scritti', 'fact_check', 'Se i turni di adesso rispettano le regole', 'O'],
        ['creazioni', 'Creazioni fatte', 'history', 'Cosa è stato messo nei turni da qui, e come annullarlo', 'O']]]] },
    { id: 'giochi', ic: 'sports_esports', l: 'Giochi', d: 'Derby del 118 e ruota della sfiga', g: [['Derby del 118', [
        ['derby', 'Sfida in corso', 'emoji_events', 'Punteggio autisti contro infermieri e premio', ''],
        ['gaccessi', 'Chi gioca', 'groups', 'Accessi, tempo, partite e giochi di ognuno', 'A'],
        ['gsalva', 'Gettoni', 'savings', 'Quanti ori ha ognuno, quanti ne riceve e ne spende', 'A'],
        ['gclassifiche', 'Classifiche e coppe', 'leaderboard', 'I record di ogni gioco e le sfide finite', 'A'],
        ['gregole', 'Regole del Derby', 'tune', 'Accendi o spegni i giochi, gettoni al giorno', '']]], ['Notti', [
        ['ruota', 'Ruota della sfiga', 'casino', 'Quante volte prima, di mezzo e ultima fascia', 'A']]], ['App autisti', [
        ['scherzo', 'Scherzo', 'celebration', 'Scritte e disegni a sorpresa nell’app di una persona', '']]]] },
    { id: 'sistema', ic: 'monitor_heart', l: 'Sistema', d: 'Se le app funzionano, errori e impostazioni', g: [['Le app funzionano?', [
        ['panoramica', 'Controlli', 'fact_check', 'Tutto quello che deve funzionare, in un elenco', 'A'],
        ['errori', 'Errori sui telefoni', 'bug_report', 'Cosa si è rotto, a chi e quando', 'A']]], ['Servizi', [
        ['notifiche', 'Notifiche', 'notifications', 'Chi le riceve e chi no', 'A'],
        ['calendari', 'Calendari Google', 'event', 'I calendari dei turni di ognuno', 'A'],
        ['copie', 'Copie di sicurezza', 'cloud_done', 'Fai, scarica o ripristina una copia dei turni', 'O'],
        ['motore', 'Motore', 'smart_toy', 'Il programma che manda notifiche e calendari', 'A'],
        ['consumi', 'Consumi Firebase', 'monitoring', 'Letture al giorno', 'A']]], ['Come sono fatte le app dei turni', [
        ['appimp', 'Coordinatore e minimi', 'supervisor_account', 'Chi riceve le richieste e quanti servono per turno', 'O'],
        ['codici', 'Caselle personalizzate', 'dashboard_customize', 'Nuove sigle da mettere nel calendario', 'O'],
        ['aspetto', 'Colori, nomi e orari', 'palette', 'Come si vedono i turni nell’app', 'O'],
        ['appavvisi', 'Avvisi e password dell’app', 'campaign', 'Messaggi che compaiono all’apertura', 'O']]], ['Questo portale', [
        ['diario', 'Cosa è stato fatto da qui', 'receipt_long', 'Le azioni fatte dal portale', ''],
        ['impostazioni', 'Impostazioni', 'settings', 'App ufficiali o di prova, avvisi, uscita', '']]]] }
];
const MPAGE = {};
MENU.forEach(c => {
    c.p = c.g.flatMap(([, l]) => l); c.go = c.p.length > 1 ? 'h-' + c.id : c.p[0][0];
    if(c.p.length > 1) { MPAGE[c.go] = { id: c.go, l: c.l, s: '', cat: c, hub: true }; PAGE_TITLES[c.go] = c.l; window['page_' + c.go] = () => hubPage(c); }
    c.p.forEach(([id, l, ic, d, s]) => { MPAGE[id] = { id, l, ic, d, s, cat: c }; PAGE_TITLES[id] = l; });
});
const curPage = () => MPAGE[PA.page] || MPAGE.console;

// squadre da mostrare nella pagina aperta
function ks() { const s = curPage().s; return s === 'O' ? [PA.team] : PA.scope === 'tutti' ? ['aut', 'inf'] : [PA.scope]; }
function withTeam(k, fn) { const p = PA.team; PA.team = k; try { return fn(k); } finally { PA.team = p; } }
const teamTag = k => `<span class="tt" style="--tc:${TEAMS[k].color}">${esc(TEAMS[k].name)}</span>`;
const teamHead = k => `<h2 class="team-h" style="--tc:${TEAMS[k].color}">${esc(TEAMS[k].name)}</h2>`;
const multi = fn => ks().map(k => (ks().length > 1 ? teamHead(k) : '') + withTeam(k, fn)).join('');
function setScope(v) { PA.scope = v; lsSet('pa_scope', v); if(TEAMS[v]) { PA.team = v; lsSet('pa_team', v); } PA.person = null; renderNav(); renderPage(); }
function setTeam(k) { setScope(k); go('panoramica'); }
function setModeAll(m) { ['aut', 'inf'].forEach(k => { PA.mode[k] = m; PA.data[k] = null; PA.gh[k] = null; ICS[k] = null; PA.wheel[k] = null; }); lsSet('pa_mode_nuovo', PA.mode); audit('Portale nuovo: app controllate → ' + m); renderNav(); renderPage(); refreshAll(true); }
const modeAll = () => PA.mode.aut === PA.mode.inf ? PA.mode.aut : 'mista';

// ── menu: a sinistra sul PC, in basso sul telefono. Le stesse sette sezioni ──
function renderNav() {
    const cur = curPage();
    $('#nav').innerHTML = MENU.map(c => { const on = c === cur.cat, one = c.p.length === 1;
        return `<div class="ncat${on ? ' on' : ''}"><button class="ncat-b" ${one ? '' : `aria-expanded="${on}"`} onclick="go('${c.go}')">${ico(c.ic)}<span>${c.l}</span><em class="nb" data-nb="${c.id}"></em></button>
            ${on && !one ? `<div class="nsub">${c.p.map(([id, l]) => `<button class="nsub-b${id === cur.id ? ' on' : ''}" ${id === cur.id ? 'aria-current="page"' : ''} onclick="go('${id}')"><span>${l}</span><em class="nb" data-nb="p-${id}"></em></button>`).join('')}</div>` : ''}</div>`; }).join('');
    $('#bottom').innerHTML = MENU.map(c => `<button class="${c === cur.cat ? 'on' : ''}" ${c === cur.cat ? 'aria-current="true"' : ''} onclick="go('${c.go}')">${ico(c.ic)}<span>${c.sh || c.l}</span><em class="nb" data-nb="${c.id}"></em></button>`).join('');
    updateBadges();
}
const hubRow = (id, ic, l, d, nb) => `<button class="hub-r" onclick="go('${id}')"><span class="hub-i">${ico(ic)}</span><span class="hub-t"><b>${l}</b><small>${d}</small></span><em class="nb" data-nb="${nb}"></em>${ico('chevron_right')}</button>`;
function hubPage(c) { return c.g.map(([t, l]) => `${t ? `<h2 class="hub-h">${t}</h2>` : ''}<section class="card hub">${l.map(([id, n, ic, d]) => hubRow(id, ic, n, d, 'p-' + id)).join('')}</section>`).join(''); }

// numeri nel menu: Accessi = accessi strani da vedere, le altre = controlli gialli e rossi
function updateBadges() {
    const n = {}, put = (id, c, err) => { if(!c) return; const x = n[id] = n[id] || { c: 0, err: false }; x.c += c; x.err = x.err || err; };
    ['aut', 'inf'].forEach(k => {
        if(!PA.data[k]) return;
        const an = anomNew(k); put('p-anomalie', an.length, an.some(a => a.sev === 'err')); put('accessi', an.length, an.some(a => a.sev === 'err'));
        checksOf(k).filter(c => c.tone === 'err' || c.tone === 'warn').forEach(c => { const pg = MPAGE[c.page] ? c.page : 'panoramica', cat = MPAGE[pg].cat.id, e = c.tone === 'err';
            put('p-' + pg, 1, e); put(cat, 1, e); });
    });
    document.querySelectorAll('[data-nb]').forEach(b => { const x = n[b.dataset.nb]; b.textContent = x ? x.c : ''; b.className = 'nb' + (x ? x.err ? ' err' : ' warn' : ''); });
}

// ── pagina ──
// ogni passaggio resta nella cronologia: il tasto Indietro del telefono torna alla pagina di prima invece di chiudere il portale
const navState = () => ({ id: PA.page, person: PA.person, team: PA.team, ptab: PA.ptab });
const navUrl = () => '#' + PA.page + (MPAGE[PA.page].s ? '/' + PA.team : '');
function go(id, opt) {
    if(!MPAGE[id]) id = 'console';
    const person = opt && opt.person || null, same = id === PA.page && person === PA.person;
    if(!same) try { history.replaceState(Object.assign(navState(), { y: window.scrollY }), ''); } catch(e) {}
    PA.page = id; PA.person = person;
    if(opt && opt.team) { PA.team = opt.team; lsSet('pa_team', opt.team); if(!person && PA.scope !== 'tutti') { PA.scope = opt.team; lsSet('pa_scope', opt.team); } }
    PA.ptab = opt && opt.tab || 'riepilogo'; findClose(); renderNav(); renderPage(); if(!same) window.scrollTo(0, 0);
    try { history[same ? 'replaceState' : 'pushState'](navState(), '', navUrl()); } catch(e) {}
}
window.addEventListener('popstate', e => {
    const s = e.state; if(!s || !MPAGE[s.id]) return;
    PA.page = s.id; PA.person = s.person; PA.team = s.team; PA.ptab = s.ptab || 'riepilogo'; findClose(); renderNav(); renderPage(); window.scrollTo(0, s.y || 0);
});
// freccia in alto: dalla scheda all'elenco, dalla pagina alla sua sezione
function goUp() { const P = curPage(); go(PA.person ? P.id : P.cat.go); }
// le spiegazioni lunghe stanno chiuse in fondo, così in cima ci sono subito i dati
function foldNotes(box) {
    const l = [...box.querySelectorAll('.note, .lead')].filter(n => n.textContent.trim().length > 80); if(!l.length) return;
    const d = document.createElement('details'), seen = new Set(); d.className = 'fold how'; d.open = PA.how === PA.page; d.innerHTML = '<summary>Come funziona questa pagina</summary>';
    d.addEventListener('toggle', () => { PA.how = d.open ? PA.page : ''; });
    l.forEach(n => { const t = n.textContent.trim(); if(seen.has(t)) n.remove(); else { seen.add(t); d.appendChild(n); } }); box.appendChild(d);
}
function renderPage() {
    const P = curPage(), id = P.id, box = $('#content');
    // scrivere in un campo di ricerca non deve far perdere il cursore quando la pagina si ridisegna
    const a = document.activeElement, keep = a && a.dataset && a.dataset.f ? { f: a.dataset.f, s: a.selectionStart, e: a.selectionEnd } : null;
    const up = PA.person ? P.l : P.cat.p.length > 1 && !P.hub ? P.cat.l : '';
    $('#page-cat').innerHTML = up ? `<button onclick="goUp()" aria-label="Torna a ${esc(up)}">${ico('arrow_back')}${esc(up)}</button>` : '';
    $('#page-title').textContent = PA.person ? 'Scheda operatore' : P.l;
    const seg = P.s === 'O' ? [['aut', TEAMS.aut.name], ['inf', TEAMS.inf.name]] : P.s ? [['tutti', 'Tutti'], ['aut', TEAMS.aut.name], ['inf', TEAMS.inf.name]] : [];
    const on = P.s === 'O' ? PA.team : PA.scope, m = modeAll();
    $('#page-sub').innerHTML = (seg.length && !PA.person ? `<div class="seg" role="group" aria-label="Squadra">${seg.map(([v, l]) => `<button class="${on === v ? 'on' : ''}" aria-pressed="${on === v}" onclick="setScope('${v}')">${l}</button>`).join('')}</div>` : '')
        + (m === 'ufficiale' ? '' : `<button class="mode ${m}" onclick="go('impostazioni')" title="Si cambia in Impostazioni">${m === 'prova' ? 'App di prova' : 'App miste'}</button>`);
    const fn = window['page_' + id];
    try { box.innerHTML = fn ? fn() : ''; } catch(e) { console.error(e); box.innerHTML = empty('error', 'Questa pagina ha avuto un problema: ' + esc(e.message), 'err'); }
    if(keep) { const i = box.querySelector(`[data-f="${keep.f}"]`); if(i) { i.focus(); try { i.setSelectionRange(keep.s, keep.e); } catch(e) {} } }
    foldNotes(box);
    updateBadges();
}
function rerender() { renderPage(); }

// ── pezzi di pagina ──
const nice = n => String(n || '').toLowerCase().replace(/(^|[\s'’.])\S/g, c => c.toUpperCase());
const hm = t => t ? new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '—';
const plur = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const day0 = (back = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); return d.getTime(); };
const segBtns = (cur, opts, js) => `<div class="seg">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}" onclick="${js.replace('$', typeof v === 'number' ? v : `'${v}'`)}">${l}</button>`).join('')}</div>`;
const searchBox = (f, val, ph, js) => `<label class="search">${ico('search')}<input type="search" data-f="${f}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" value="${esc(val)}" oninput="${js};rerender()"></label>`;
const avatar = (k, n, on, big) => `<span class="av${on ? ' on' : ''}${big ? ' big' : ''}" style="--tc:${TEAMS[k].color}">${esc(initials(n))}</span>`;
// nome che porta alla scheda (solo per chi è davvero un operatore)
const who = (k, n) => peopleOf(k).some(x => nameKey(x) === nameKey(n)) ? `<button class="lnk" onclick="event.stopPropagation();go('persone',{team:'${k}',person:${jsq(n)}})">${esc(nice(n))}</button>` : `<b>${esc(nice(n || 'Non identificato'))}</b>`;
const legend = items => `<div class="lg">${items.map(([c, l]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join('')}</div>`;
// colonne impilate per squadra: rows = [{ l, aut, inf, tip }]
function teamCols(rows, unit) {
    const show = ks(), tot = r => show.reduce((s, k) => s + (r[k] || 0), 0), mx = Math.max(1, ...rows.map(tot)), top = rows.reduce((b, r) => tot(r) > tot(b) ? r : b, rows[0]);
    return `<div class="cols" style="--n:${rows.length}">${rows.map((r, i) => `<div class="col" tabindex="0" data-tip="${esc(r.tip || r.l)}: ${show.map(k => (r[k] || 0) + ' ' + TEAMS[k].name.toLowerCase()).join(', ')}">
        <b>${r === top && tot(r) ? tot(r) : ''}</b><div class="stk" style="height:${tot(r) / mx * 100}%">${show.filter(k => r[k]).map(k => `<i style="flex:${r[k]};background:${TEAMS[k].color}"></i>`).join('')}</div><span>${rows.length > 14 && i % 3 ? '' : esc(r.l)}</span></div>`).join('')}</div>${show.length > 1 ? legend(show.map(k => [TEAMS[k].color, TEAMS[k].name])) : ''}<span class="sr">${esc(unit)}</span>`;
}
// suggerimento al passaggio del mouse o al tocco
['mouseover', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const t = e.target.closest && e.target.closest('[data-tip]'), b = $('#tip'); if(!b) return; if(!t) { b.className = ''; return; }
    b.textContent = t.dataset.tip; b.className = 'on'; const r = t.getBoundingClientRect(), w = b.offsetWidth; b.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; b.style.top = Math.max(8, r.top - b.offsetHeight - 6) + 'px'; }));
document.addEventListener('scroll', () => { const b = $('#tip'); if(b) b.className = ''; }, true);

// ── cerca operatore o pagina (Ctrl+K) ──
let findI = 0;
function findOpen() { const f = $('#finder'); f.innerHTML = `<div class="find-in" role="dialog" aria-modal="true" aria-label="Cerca"><label>${ico('search')}<input id="find-q" type="search" placeholder="Scrivi un cognome o una pagina" autocomplete="off" oninput="findI=0;findDraw()" onkeydown="findKey(event)"></label><div id="find-r"></div></div>`; f.classList.add('open'); findI = 0; findDraw(); $('#find-q').focus(); }
function findClose() { const f = $('#finder'); if(f) f.classList.remove('open'); }
function findList() {
    const q = nameKey($('#find-q').value), has = s => nameKey(s).includes(q);
    const ppl = ['aut', 'inf'].flatMap(k => peopleOf(k).filter(n => q && has(n)).map(n => ({ k, n }))).slice(0, 8);
    const pg = Object.values(MPAGE).filter(p => !p.hub && (!q || has(p.l) || has(p.d || '') || has(p.cat.l))).slice(0, q ? 8 : 30);
    return ppl.map(x => ({ js: `go('persone',{team:'${x.k}',person:${jsq(x.n)}})`, h: avatar(x.k, x.n) + `<b>${esc(nice(x.n))}</b><small>${TEAMS[x.k].name}</small>` })).concat(pg.map(p => ({ js: `go('${p.id}')`, h: ico(p.ic) + `<b>${p.l}</b><small>${p.cat.l}</small>` })));
}
function findDraw() { const l = findList(); $('#find-r').innerHTML = l.length ? l.map((x, i) => `<button class="${i === findI ? 'on' : ''}" onclick="${x.js}">${x.h}</button>`).join('') : '<p>Niente con questo nome.</p>'; const o = $('#find-r .on'); if(o) o.scrollIntoView({ block: 'nearest' }); }
function findKey(e) { const n = findList().length; if(e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); findI = (findI + (e.key === 'ArrowDown' ? 1 : n - 1)) % Math.max(1, n); findDraw(); } else if(e.key === 'Enter') { e.preventDefault(); const b = $('#find-r .on'); if(b) b.click(); } }
document.addEventListener('keydown', e => { if(document.documentElement.classList.contains('locked')) return; if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); findOpen(); } if(e.key === 'Escape') { findClose(); } });

// ── dati: le aperture della prova non si mescolano con quelle dell'app ufficiale (gli infermieri le salvano insieme) ──
const loadTeamBase = loadTeam;
loadTeam = async function(k, light) {
    const r = await loadTeamBase(k, light), D = PA.data[k], not = PA.mode[k] === 'prova' ? 'ufficiale' : 'prova';
    if(D && D.real) D.real = D.real.filter(s => s.app !== not);
    return r;
};
// calendari: come loadIcs, ma tiene anche i turni passati (per sapere chi era in turno a una certa ora)
loadIcs = async function(k) {
    const C = T(k), g = PA.gh[k]; if(!g || !g.calFiles) return;
    const today = ymd(new Date()), I = ICS[k] = { pending: true, files: {} };
    const at = s => { const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : 0; };
    await Promise.all(g.calFiles.map(async f => {
        const txt = await rawGet(C.calRepo, 'cal/' + f, true);
        if(txt === null) { I.files[f] = { ok: false }; return; }
        const evs = (txt.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || []).map(b => { const st = (/DTSTART[^:\r\n]*:(\S+)/.exec(b) || [])[1] || '', en = (/DTEND[^:\r\n]*:(\S+)/.exec(b) || [])[1] || '', s = (/SUMMARY:([^\r\n]*)/.exec(b) || [])[1] || ''; return { d: st.slice(0, 4) + '-' + st.slice(4, 6) + '-' + st.slice(6, 8), s, a: at(st), b: at(en) }; });
        const fut = evs.filter(e => e.d >= today);
        I.files[f] = { ok: /BEGIN:VCALENDAR/.test(txt) && /END:VCALENDAR/.test(txt), name: (txt.match(/X-WR-CALNAME:([^\r\n]*)/) || [])[1] || f, n: evs.length, fut: fut.length, last: fut.length ? fut[fut.length - 1].d : '', next: fut.slice(0, 3), evs };
    }));
    I.pending = false; I.at = Date.now();
};
// turno in corso di una persona a una certa ora: 'Notte', 'Mattina'… · '' = non in turno · null = non si sa
function shiftAt(k, name, t) {
    const I = ICS[k]; if(!I || I.pending) return null;
    const key = nameKey(name), f = Object.keys(I.files).find(x => nameKey(x.replace(/\.ics$/, '').replace(/-/g, ' ')) === key), x = f && I.files[f];
    if(!x || !x.evs || !x.evs.length || ymd(new Date(t)) < x.evs.reduce((m, e) => e.d < m ? e.d : m, '9999')) return null;
    const e = x.evs.find(e => e.a && e.b && t >= e.a && t < e.b && !/reperib/i.test(e.s)); return e ? e.s.replace(/ \(.*/, '') : '';
}
// chi non lavora più o è un accesso di servizio non conta fra gli operatori
const isShared = n => /^(CENTRALE|GUARDIOLA|PRONTO SOCCORSO|COORDINATORE|TESTER?|OSPITE)\b/.test(nameKey(n)) || !n;
const activePeople = k => peopleOf(k).filter(n => !isShared(n) && !acctRec(k, n).left);
