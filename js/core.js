// ═══ BASE: utilità, Firebase, GitHub, accesso, navigazione ═══════════════
'use strict';

const $ = s => document.querySelector(s);
const esc = s => (s === undefined || s === null ? '' : String(s)).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsq = s => esc(JSON.stringify(String(s)));   // stringa sicura dentro onclick="..."
const ms = v => { if(!v) return 0; if(typeof v === 'number') return v; if(typeof v === 'string') { const t = Date.parse(v); return isNaN(t) ? 0 : t; } if(v.toMillis) return v.toMillis(); if(v.seconds) return v.seconds * 1000; return 0; };
function ago(t) {
    if(!t) return '—';
    const d = Date.now() - t, m = Math.round(d / 60000);
    if(m < 1) return 'adesso'; if(m < 60) return m + ' min fa';
    const h = Math.round(m / 60); if(h < 24) return h + (h === 1 ? ' ora fa' : ' ore fa');
    const g = Math.round(h / 24); return g + (g === 1 ? ' giorno fa' : ' giorni fa');
}
const when = t => t ? new Date(t).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const dayLbl = t => t ? new Date(t).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }) : '—';
const fmtN = n => Math.round(n || 0).toLocaleString('it-IT');
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const nameKey = n => String(n || '').toUpperCase().replace(/[^A-Z0-9À-Ü]+/g, ' ').trim();
const initials = n => String(n || '?').split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
const ico = (n, cls) => `<span class="mi${cls ? ' ' + cls : ''}">${n}</span>`;
async function sha256(txt) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch(e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} }
function deviceLabel(ua) {
    ua = String(ua || '');
    if(/iPhone/.test(ua)) return 'iPhone'; if(/iPad/.test(ua)) return 'iPad';
    if(/Android/.test(ua)) { const m = ua.match(/Android [\d.]+; ([^;)]+)/); return m ? m[1].replace(/ Build.*/, '').trim() : 'Android'; }
    if(/Windows/.test(ua)) return 'PC Windows'; if(/Macintosh/.test(ua)) return 'Mac'; if(/Linux/.test(ua)) return 'Linux';
    return 'Dispositivo';
}
function browserLabel(ua) {
    ua = String(ua || '');
    if(/EdgA?\//.test(ua)) return 'Edge'; if(/SamsungBrowser/.test(ua)) return 'Samsung Internet'; if(/CriOS|Chrome\//.test(ua)) return 'Chrome';
    if(/FxiOS|Firefox\//.test(ua)) return 'Firefox'; if(/Safari\//.test(ua)) return 'Safari'; return '';
}
function osVersion(ua) {
    ua = String(ua || '');
    let m = ua.match(/OS (\d+)[_.](\d+)/); if(/iPhone|iPad/.test(ua) && m) return 'iOS ' + m[1] + '.' + m[2];
    m = ua.match(/Android ([\d.]+)/); if(m) return 'Android ' + m[1];
    m = ua.match(/Windows NT ([\d.]+)/); if(m) return 'Windows ' + ({ '10.0': '10/11', '6.3': '8.1', '6.1': '7' }[m[1]] || m[1]);
    return '';
}

// ── squadra e modalità (prova / ufficiale) ──
const PA = { mode: lsGet('pa_mode', { aut: 'prova', inf: 'prova' }), limits: Object.assign({}, PA_DEFAULT_LIMITS, lsGet('pa_limits', {})), team: lsGet('pa_team', 'aut'), page: 'console', person: null, data: {}, gh: {}, loading: {} };
const T = k => TEAMS[k][PA.mode[k] || 'prova'];

// ── Firebase: un collegamento per progetto, accesso anonimo come le app ──
const FB = {};
function fb(k) {
    if(FB[k]) return FB[k];
    const app = firebase.initializeApp(FB_PROJECTS[k], 'pa_' + k);
    const db = app.firestore(), auth = app.auth();
    const ready = auth.signInAnonymously().then(() => true).catch(e => { console.warn('Firebase ' + k, e && e.code); return false; });
    return FB[k] = { app, db, auth, ready };
}
async function fdb(k) { const x = fb(k); await x.ready; return x.db; }
const cfgDoc = async (team, name) => (await fdb(T(team).fb)).collection(T(team).cfgCol).doc(T(team).ns + name);
const safe = p => p.catch(e => { console.warn('Lettura non riuscita:', e && (e.code || e.message)); return null; });

// ── GitHub: risposte tenute 5 minuti (GitHub risponde solo 60 volte l'ora senza accesso) ──
async function ghGet(path, maxAgeMin = 5) {
    const key = 'gh|' + path, c = (() => { try { return JSON.parse(sessionStorage.getItem(key) || 'null'); } catch(e) { return null; } })();
    if(c && Date.now() - c.at < maxAgeMin * 60000) return c.v;
    try {
        const r = await Promise.race([fetch('https://api.github.com/' + path, { headers: { Accept: 'application/vnd.github+json' } }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 9000))]);
        if(r.status === 403 || r.status === 429) return c ? c.v : { _limit: true };
        const v = r.ok ? await r.json() : null;
        try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), v })); } catch(e) {}
        return v;
    } catch(e) { return c ? c.v : null; }
}
async function rawGet(repo, file, asText) {
    try {
        const r = await Promise.race([fetch(`https://raw.githubusercontent.com/${repo}/main/${file}?t=${Date.now()}`), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 9000))]);
        if(!r.ok) return null; return asText ? await r.text() : await r.json();
    } catch(e) { return null; }
}
async function lastCommit(repo, path) {
    const j = await ghGet(`repos/${repo}/commits?per_page=1${path ? '&path=' + encodeURIComponent(path) : ''}`);
    if(!j || j._limit) return j && j._limit ? { limit: true } : null;
    const c = j[0]; return c ? { at: ms(c.commit.committer.date), msg: c.commit.message.split('\n')[0], by: (c.commit.author || {}).name || '' } : null;
}

// ── registro delle azioni fatte dal portale ──
async function audit(what, team) {
    try {
        const db = await fdb(PA_STORE.fb), id = Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        await db.collection(PA_STORE.col).doc(PA_STORE.log).set({ e: { [id]: { t: Date.now(), what, team: team || '', mode: team ? PA.mode[team] : '', dev: deviceLabel(navigator.userAgent) } } }, { merge: true });
    } catch(e) { console.warn('Registro portale:', e && e.code); }
}

// ── avvisi a comparsa e conferme ──
function toast(msg, bad) {
    const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.innerHTML = ico(bad ? 'error' : 'check_circle') + '<span>' + esc(msg) + '</span>';
    $('#toasts').appendChild(t); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700);
}
function ask(title, text, okLabel, danger) {
    return new Promise(res => {
        const m = $('#modal'); m.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="modal-act"><button class="btn" data-v="0">Annulla</button><button class="btn ${danger ? 'danger' : 'primary'}" data-v="1">${esc(okLabel || 'Conferma')}</button></div></div>`;
        m.classList.add('open');
        m.onclick = e => { const b = e.target.closest('[data-v]'); if(!b && e.target !== m) return; m.classList.remove('open'); m.onclick = null; res(!!(b && b.dataset.v === '1')); };
    });
}

// ── accesso con password ──
function gateOk() { const g = lsGet('pa_gate', null); return g && g.h === PA_PW_H && g.exp > Date.now(); }
async function gateTry(e) {
    if(e) e.preventDefault();
    const inp = $('#gate-pw'), v = String(inp.value || '').trim().toLowerCase();
    if(await sha256('portale118|' + v) === PA_PW_H) { lsSet('pa_gate', { h: PA_PW_H, exp: Date.now() + PA_REMEMBER_DAYS * 864e5 }); document.documentElement.classList.remove('locked'); boot(); }
    else { inp.value = ''; const c = $('.gate-card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); $('#gate-err').textContent = 'Password sbagliata'; }
    return false;
}
function gateLogout() { lsSet('pa_gate', null); location.reload(); }

// ── navigazione ──
const NAV = [
    { sec: '', items: [['console', 'monitor_heart', 'Console']] },
    { sec: 'Squadra', team: true, items: [['panoramica', 'fact_check', 'Stato'], ['persone', 'groups', 'Dipendenti'], ['attivita', 'travel_explore', 'Attività'], ['registro', 'history', 'Modifiche ai turni'], ['errori', 'bug_report', 'Errori'], ['notifiche', 'notifications', 'Notifiche'], ['calendari', 'event', 'Calendari'], ['altro', 'apps', 'Altro']] },
    { sec: 'Generale', items: [['derby', 'sports_esports', 'Giochi'], ['account', 'manage_accounts', 'Account e password'], ['impostazioni', 'settings', 'Impostazioni']] }
];
// pagine raggiungibili da "Altro" (squadra) e da Account / Impostazioni
const MORE_TEAM = [['bibbia', 'menu_book', 'Bibbia e automatiche', 'Necessità oro/argento/bronzo e richieste automatiche'], ['derby', 'sports_esports', 'Giochi', 'Derby del 118: giochi, gettoni, salvadanai, accessi e punteggi'], ['accessi', 'insights', 'Accessi in tempo reale', 'Chi è online e cosa guarda'], ['motore', 'smart_toy', 'Motore', 'Il servizio che manda notifiche e aggiorna i calendari'], ['richieste', 'inbox', 'Richieste', 'Cambi, ferie e permessi dal portale'], ['copie', 'backup', 'Copie di sicurezza', 'Le copie dei turni'], ['consumi', 'data_usage', 'Consumi Firebase', 'Letture e scritture al giorno'], ['nomi', 'how_to_reg', 'Nomi occupati', 'Libera un nome in “Chi sei?”']];
const MORE_OTHER = [['telefoni', 'devices', 'Telefoni collegati'], ['diario', 'receipt_long', 'Registro del portale'], ['allarmi', 'notifications_active', 'Cose da guardare']];
const PAGE_TITLES = {};
NAV.forEach(s => s.items.forEach(i => PAGE_TITLES[i[0]] = i[2]));
MORE_TEAM.concat(MORE_OTHER).forEach(i => PAGE_TITLES[i[0]] = i[2]);
PAGE_TITLES.panoramica = 'Stato';
const TEAM_PAGES = new Set(NAV.find(s => s.team).items.map(i => i[0]).concat(MORE_TEAM.map(i => i[0])));
const navOn = id => PA.page === id || (id === 'altro' && MORE_TEAM.some(m => m[0] === PA.page)) || (id === 'account' && PA.page === 'telefoni') || (id === 'impostazioni' && PA.page === 'diario');

function renderNav() {
    const nav = $('#nav');
    nav.innerHTML = NAV.map(s => `<div class="nav-sec">${s.team ? `<div class="nav-h">Squadra</div><div class="team-sw">${Object.keys(TEAMS).map(k => `<button class="${PA.team === k ? 'on' : ''}" onclick="setTeam('${k}')" style="--tc:${TEAMS[k].color}">${ico(TEAMS[k].icon)}${TEAMS[k].name}<em class="mode-dot ${PA.mode[k]}">${PA.mode[k] === 'prova' ? 'P' : 'U'}</em></button>`).join('')}</div>` : s.sec ? `<div class="nav-h">${s.sec}</div>` : ''}
        ${s.items.map(([id, ic, l]) => `<button class="nav-i${navOn(id) ? ' on' : ''}" onclick="go('${id}')">${ico(ic)}<span>${l}</span><em class="nb" id="nb-${id}"></em></button>`).join('')}</div>`).join('');
    // barra in basso sul telefono
    const bb = $('#bottom'); if(bb) {
        const it = [['console', 'monitor_heart', 'Console', () => PA.page === 'console'], ['aut', TEAMS.aut.icon, 'Autisti', () => TEAM_PAGES.has(PA.page) && PA.team === 'aut'], ['inf', TEAMS.inf.icon, 'Infermieri', () => TEAM_PAGES.has(PA.page) && PA.team === 'inf'], ['account', 'manage_accounts', 'Account', () => PA.page === 'account' || PA.page === 'telefoni'], ['menu', 'menu', 'Menu', () => false]];
        bb.innerHTML = it.map(([id, ic, l, on]) => `<button class="${on() ? 'on' : ''}" onclick="${id === 'menu' ? "document.body.classList.add('nav-open')" : TEAMS[id] ? `setTeam('${id}')` : `go('${id}')`}">${ico(ic)}<span>${l}</span>${id === 'console' ? '<em class="nb" id="nb-bottom"></em>' : ''}</button>`).join('');
    }
    updateBadges();
}
function setTeam(k) { PA.team = k; lsSet('pa_team', k); PA.person = null; if(!TEAM_PAGES.has(PA.page)) PA.page = 'panoramica'; document.body.classList.remove('nav-open'); renderNav(); renderPage(); window.scrollTo(0, 0); }
function go(id, opt) {
    PA.page = id; PA.person = opt && opt.person || null; if(opt && opt.team) { PA.team = opt.team; lsSet('pa_team', opt.team); }
    document.body.classList.remove('nav-open'); renderNav(); renderPage(); const m = $('#main'); if(m) m.scrollTop = 0; window.scrollTo(0, 0);
    try { history.replaceState(null, '', '#' + id + (TEAM_PAGES.has(id) ? '/' + PA.team : '')); } catch(e) {}
}
function renderPage() {
    const id = PA.page, isTeam = TEAM_PAGES.has(id);
    $('#page-title').textContent = (PA.person ? PA.person : PAGE_TITLES[id] || '');
    $('#page-sub').innerHTML = isTeam ? `<span class="team-chip" style="--tc:${TEAMS[PA.team].color}">${ico(TEAMS[PA.team].icon)}${TEAMS[PA.team].name}</span><span class="mode-chip ${PA.mode[PA.team]}">${T(PA.team).label}</span>` : '';
    const fn = window['page_' + id]; const box = $('#content');
    try { box.innerHTML = fn ? fn() : ''; } catch(e) { console.error(e); box.innerHTML = empty('error', 'Questa pagina ha avuto un problema: ' + esc(e.message), 'err'); }
}
function rerender() { renderPage(); updateBadges(); }

// pezzi di pagina
const empty = (ic, txt, tone) => `<div class="empty ${tone || ''}">${ico(ic)}<div>${txt}</div></div>`;
const loading = txt => `<div class="empty">${ico('progress_activity', 'spin')}<div>${txt || 'Carico i dati…'}</div></div>`;
const pill = (txt, tone) => `<span class="pill ${tone || ''}">${esc(txt)}</span>`;
const kpi = (ic, val, lbl, sub, tone) => `<div class="kpi ${tone || ''}">${ico(ic)}<div><b>${val}</b><span>${esc(lbl)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>`;
const note = html => `<div class="note">${ico('info')}<div>${html}</div></div>`;
const card = (title, ic, body, extra) => `<section class="card">${title ? `<header>${ic ? ico(ic) : ''}<h3>${title}</h3>${extra || ''}</header>` : ''}${body}</section>`;
