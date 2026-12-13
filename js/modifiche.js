// ═══ MODIFICHE AI TURNI: chi ha cambiato cosa, giorno per giorno (autisti e infermieri) ═══
// Le app scrivono ogni salvataggio in <config>/<ns>log_AAAA-MM-GG (entries: t, who, note, year, items).
// Ogni casella cambiata è { k:'cell', key:'NOME__MESE-g[@anno]', prev, next }; le reperibilità sono
// k 'rep' (titolare del giorno) e 'repc' (fascia ceduta). Qui si leggono solo (1 documento al giorno
// per squadra), e i giorni passati restano in memoria finché il portale è aperto.
// Richiesta di Mat del 13/12/2026: "che si veda bene, divise per data e ora e che cosa è stato modificato".
'use strict';

const MOD_MONTHS = ['GENNAIO', 'FEBBRAIO', 'MARZO', 'APRILE', 'MAGGIO', 'GIUGNO', 'LUGLIO', 'AGOSTO', 'SETTEMBRE', 'OTTOBRE', 'NOVEMBRE', 'DICEMBRE'];
const MOD_SUB = {
    v: 'Ferie residue', r: 'Recupero', f: 'Congedo ordinario', m: 'Malattia', p: 'Permesso', c: 'Permesso studio', pn: 'Permesso notte',
    ng: 'Festivo non goduto', nl: 'Festivo non lavorato', z: 'Sostituzione coord.', gr: 'Gravidanza', e: 'Aspettativa', l: 'Permesso lutto',
    s: 'Permesso sportivo', a: 'Permesso matrimonio', k: 'Distacco speciale', pl: 'Permesso legge', ps: 'Permesso sindacale'
};
const MOD_CODE = { M: 'Mattina', P: 'Pomeriggio', N: 'Notte', 'M+N': 'Mattina + notte', SM: 'Smonto', S: 'Smonto', R: 'Riposo', m: 'Diurno mattina', p: 'Diurno pomeriggio', r: 'Riposo', '-': 'Vuoto' };
const MOD_SLOTS = ['00–07', '07–13', '13–20', '20–24'];
const MOD_WD = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MOD_MS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

PA.mod = { days: 7, team: '', who: '', q: '', only: '', open: new Set(), cache: {}, busy: {} };

// ── lettura dei registri (solo i giorni che mancano) ──
const modCk = (k, d) => k + '|' + PA.mode[k] + '|' + d;
function modDates(n) { const out = []; for(let i = 0; i < n; i++) { const d = new Date(); d.setDate(d.getDate() - i); out.push(ymd(d)); } return out; }
async function modLoad(k) {
    const key = k + '|' + PA.mod.days + '|' + PA.mode[k]; if(PA.mod.busy[key]) return PA.mod.busy[key];
    const today = ymd(new Date());
    PA.mod.busy[key] = (async () => {
        const need = modDates(PA.mod.days).filter(d => { const c = PA.mod.cache[modCk(k, d)]; return !c || ((d === today || c.err) && Date.now() - c.at > 60000); });
        await Promise.all(need.map(async d => {
            const ref = await cfgDoc(k, 'log_' + d), x = await safe(ref.get());
            if(!x) { PA.mod.cache[modCk(k, d)] = { at: Date.now(), list: [], err: true }; return; }   // non riuscita: si riprova tra un minuto
            PA.mod.cache[modCk(k, d)] = { at: Date.now(), list: x.exists ? Object.entries((x.data() || {}).entries || {}).map(([id, e]) => Object.assign({ id, team: k }, e)) : [] };
        }));
    })().finally(() => { delete PA.mod.busy[key]; if(PA.page === 'registro') rerender(); });
    return PA.mod.busy[key];
}
function modTeams() { return PA.mod.team === 'all' ? ['aut', 'inf'] : [PA.mod.team || PA.team]; }
function modReady(k) { return modDates(PA.mod.days).every(d => PA.mod.cache[modCk(k, d)]); }
function modEntries() {
    const out = [];
    modTeams().forEach(k => modDates(PA.mod.days).forEach(d => { const c = PA.mod.cache[modCk(k, d)]; if(c) out.push(...c.list); }));
    return out.sort((a, b) => ms(b.t) - ms(a.t));
}

// ── descrizioni leggibili ──
function modVal(v) {
    if(v === null || v === undefined) return { txt: 'vuoto', code: '', abs: false, empty: true };
    if(typeof v === 'string') return { txt: v, code: '', abs: false };
    if(v.customMinutes) return { txt: 'Ore a mano ' + v.customMinutes, code: 'STR', abs: false };
    const sub = String(v.subV || '').trim().toLowerCase(), code = String(v.v || '').trim();
    if(sub && MOD_SUB[sub]) {
        const h = v.perm && Number(v.perm.h) > 0 ? ' ' + String(v.perm.h).replace('.', ',') + ' h' : '';
        return { txt: MOD_SUB[sub] + h, code: sub.toUpperCase(), abs: true, under: code && code !== '-' ? code : '' };
    }
    if(v.perm && Number(v.perm.h) > 0) return { txt: (MOD_CODE[code] || code) + ' + ' + String(v.perm.k || '').toUpperCase() + ' ' + String(v.perm.h).replace('.', ',') + ' h', code, abs: false };
    if(!code) return { txt: 'vuoto', code: '', abs: false, empty: true };
    return { txt: MOD_CODE[code] || code, code, abs: false };
}
function modDay(iso) { const d = new Date(iso + 'T12:00'); return isNaN(d) ? iso : MOD_WD[d.getDay()] + ' ' + d.getDate() + ' ' + MOD_MS[d.getMonth()] + ' ' + d.getFullYear(); }
// una casella del registro → riga leggibile
function modRow(it, e) {
    if(it.k === 'cell') {
        const key = String(it.key || ''), i = key.indexOf('__'), name = i > 0 ? key.slice(0, i) : key;
        const rest = key.slice(i + 2), at = rest.indexOf('@'), ds = at >= 0 ? rest.slice(0, at) : rest;
        const y = at >= 0 ? parseInt(rest.slice(at + 1)) : parseInt(e.year) || new Date(ms(e.t)).getFullYear();
        const j = ds.lastIndexOf('-'), mi = MOD_MONTHS.indexOf(ds.slice(0, j)), dd = parseInt(ds.slice(j + 1));
        const iso = mi >= 0 && dd ? y + '-' + String(mi + 1).padStart(2, '0') + '-' + String(dd).padStart(2, '0') : '';
        const a = modVal(it.prev), b = modVal(it.next);
        const kind = a.abs && !b.abs ? 'tolta' : b.abs && !a.abs ? 'messa' : a.abs && b.abs ? 'assenza' : 'turno';
        return { name, iso, when: iso ? modDay(iso) : ds.toLowerCase(), a, b, kind, sort: iso };
    }
    if(it.k === 'rep') {
        const a = modVal(it.prev), b = modVal(it.next);
        return { name: (typeof it.next === 'string' && it.next) || (typeof it.prev === 'string' && it.prev) || '', iso: it.key, when: modDay(it.key), what: 'Reperibilità', a, b, kind: 'rep', sort: it.key };
    }
    const key = String(it.key || ''), i = key.lastIndexOf('_'), d = key.slice(0, i), s = +key.slice(i + 1);
    const a = modVal(it.prev), b = modVal(it.next);
    return { name: (typeof it.next === 'string' && it.next) || (typeof it.prev === 'string' && it.prev) || '', iso: d, when: modDay(d), what: 'Reperibilità, fascia ' + (MOD_SLOTS[s] || s), a, b, kind: 'rep', sort: d };
}
function modSource(e) {
    const n = String(e.note || ''), its = e.items || [];
    if(/automatic/i.test(n)) return ['Automatiche', 'bolt', 'info'];
    if(/^Richiesta/i.test(n)) return ['Richiesta approvata', 'inbox', 'info'];
    if(/desiderat/i.test(n)) return ['Ferie desiderate', 'beach_access', 'warn'];
    if(/^Mi offro/i.test(n)) return ['Mi offro', 'volunteer_activism', 'info'];
    if(/Ripristino/i.test(n)) return ['Ripristino copia', 'restore', 'err'];
    if(!its.length) return ['Impostazioni', 'settings', ''];
    return ['Modifica turni', 'edit_calendar', ''];
}
const modCodeChip = v => v.empty ? '<span class="mc mc-empty">—</span>' : `<span class="mc ${v.abs ? 'mc-abs' : 'mc-' + esc(String(v.code).replace(/[^A-Za-z]/g, '') || 'x')}">${esc(v.code || '·')}</span>`;
function modRowHtml(r, grouped) {
    const tag = r.kind === 'tolta' ? pill('assenza tolta', 'err') : r.kind === 'messa' ? pill('assenza messa', 'ok') : '';
    const side = v => `<span class="mv${v.abs ? ' abs' : ''}">${modCodeChip(v)}<span>${esc(v.txt)}${v.under ? `<small> (sotto: ${esc(v.under)})</small>` : ''}</span></span>`;
    const who = grouped ? `<b>${esc(r.when)}</b>${r.what ? `<small>${esc(r.what)}</small>` : ''}` : `<b>${esc(r.name)}</b><small>${esc(r.what ? r.what + ' · ' : '')}${esc(r.when)}</small>`;
    return `<div class="mr k-${r.kind}"><div class="mr-who">${who}</div>
        <div class="mr-ch">${side(r.a)}${ico('arrow_forward', 'mr-arr')}${side(r.b)}</div>${tag ? `<div class="mr-tag">${tag}</div>` : ''}</div>`;
}
function modMatch(r, q) {
    if(!q.length) return true;
    const t = [r.name, r.when, r.what, r.a.txt, r.b.txt, r.a.code, r.b.code, r.iso].join(' ').toLowerCase();
    return q.every(w => t.includes(w));
}
function modToggle(id) { PA.mod.open.has(id) ? PA.mod.open.delete(id) : PA.mod.open.add(id); rerender(); }
function modSet(f, v) { PA.mod[f] = v; if(f === 'days' || f === 'team') PA.mod.open.clear(); rerender(); }

// ── pagina ──
function page_registro() {
    if(!PA.mod.team) PA.mod.team = PA.team;
    const teams = modTeams();
    teams.forEach(k => { if(!modReady(k) || Date.now() - ((PA.mod.cache[modCk(k, ymd(new Date()))] || {}).at || 0) > 60000) modLoad(k); });
    const ready = teams.every(modReady);
    const q = PA.mod.q.trim().toLowerCase().split(/\s+/).filter(Boolean), filtering = !!(q.length || PA.mod.who || PA.mod.only);
    const all = modEntries().map(e => ({ e, rows: (e.items || []).map(it => modRow(it, e)) }));
    const names = [...new Set([].concat(...all.map(x => x.rows.map(r => r.name).filter(Boolean))))].sort();
    const list = all.map(x => {
        let rows = x.rows;
        if(PA.mod.who) rows = rows.filter(r => r.name === PA.mod.who);
        if(PA.mod.only === 'tolta') rows = rows.filter(r => r.kind === 'tolta');
        if(PA.mod.only === 'abs') rows = rows.filter(r => r.kind !== 'turno' && r.kind !== 'rep');
        rows = rows.filter(r => modMatch(r, q));
        const noteHit = q.length && q.every(w => [x.e.note, x.e.who].join(' ').toLowerCase().includes(w));
        if(filtering && !rows.length && !(noteHit && !PA.mod.who && !PA.mod.only)) return null;
        return Object.assign({}, x, { shown: rows });
    }).filter(Boolean);

    const seg = (f, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(PA.mod[f]) === String(v) ? 'on' : ''}" onclick="modSet('${f}',${typeof v === 'number' ? v : `'${v}'`})">${l}</button>`).join('')}</div>`;
    const nCells = list.reduce((a, x) => a + x.shown.length, 0), nOut = list.reduce((a, x) => a + x.shown.filter(r => r.kind === 'tolta').length, 0);
    const people = new Set(list.map(x => String(x.e.who || '').split(' · ')[0]));
    let html = `${note('Ogni volta che qualcuno <b>salva dei cambi ai turni</b> (Modifica turni del coordinatore, richieste approvate, Automatiche, ferie desiderate importate, Mi offro) qui compare <b>quando</b>, <b>chi</b> e da quale dispositivo, e <b>ogni casella</b> com’era prima e com’è dopo. In rosso le assenze tolte. Modalità: ' + teams.map(k => `<b>${esc(T(k).label)}</b>`).join(' e ') + '.')}
        <div class="toolbar">${seg('team', [['aut', ico(TEAMS.aut.icon) + 'Autisti'], ['inf', ico(TEAMS.inf.icon) + 'Infermieri'], ['all', 'Tutte e due']])}
            ${seg('days', [[1, 'Oggi'], [7, '7 giorni'], [30, '30 giorni'], [90, '3 mesi']])}</div>
        <div class="toolbar"><select class="sel" onchange="modSet('who',this.value)"><option value="">Tutte le persone</option>${names.map(n => `<option${n === PA.mod.who ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
            ${seg('only', [['', 'Tutti i cambi'], ['abs', 'Solo assenze'], ['tolta', 'Solo assenze tolte']])}
            <div class="search">${ico('search')}<input type="search" placeholder="Cerca (es. berardi 21 feb, ferie, notte)" value="${esc(PA.mod.q)}" oninput="PA.mod.q=this.value;rerender();const i=document.querySelector('.search input');i.focus();i.setSelectionRange(i.value.length,i.value.length)"></div></div>
        <div class="kpis">${kpi('save', list.length, 'Salvataggi', ready ? '' : 'sto ancora leggendo…', 'info')}${kpi('grid_on', fmtN(nCells), 'Caselle cambiate', '', 'info')}${kpi('person', people.size, 'Chi ha salvato', '', 'info')}${kpi('event_busy', nOut, 'Assenze tolte', nOut ? 'controlla che fossero volute' : '', nOut ? 'err' : 'ok')}</div>`;
    if(!list.length) return html + (ready ? empty('history', filtering ? 'Nessun cambio con questi filtri.' : 'Nessun cambio salvato in questo periodo.', 'ok') : loading('Leggo il registro dei cambi…'));

    let lastDay = '';
    const MAX = 400; let shownEntries = 0;
    list.forEach(({ e, rows, shown }) => {
        if(shownEntries >= MAX) return; shownEntries++;
        const t = ms(e.t), day = new Date(t).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        if(day !== lastDay) { html += `<div class="mod-day">${ico('today')}<span>${esc(day.charAt(0).toUpperCase() + day.slice(1))}</span></div>`; lastDay = day; }
        const [who, ...dev] = String(e.who || 'Qualcuno').split(' · '), src = modSource(e), id = e.team + e.id;
        const open = PA.mod.open.has(id), LIM = 12, sorted = shown.slice().sort((a, b) => a.name.localeCompare(b.name) || String(a.sort).localeCompare(String(b.sort)));
        const vis = open ? sorted : sorted.slice(0, LIM);
        const pp = new Set(rows.map(r => r.name).filter(Boolean)), dd = rows.map(r => r.iso).filter(Boolean).sort();
        const out = rows.filter(r => r.kind === 'tolta').length;
        const range = dd.length ? (dd[0] === dd[dd.length - 1] ? modDay(dd[0]) : 'dal ' + modDay(dd[0]) + ' al ' + modDay(dd[dd.length - 1])) : '';
        // le righe si raggruppano per persona, così i salvataggi grandi restano leggibili
        let body = '', lastName = null;
        const grouped = sorted.length > 3;
        vis.forEach(r => { if(grouped && r.name !== lastName) { body += `<div class="mr-name">${esc(r.name || '—')}</div>`; lastName = r.name; } body += modRowHtml(r, grouped); });
        html += `<section class="card mod-e${out ? ' has-out' : ''}">
            <header class="mod-h"><time>${new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</time>
                <div class="mod-who"><b>${esc(who)}</b><small>${esc(dev.join(' · '))}${PA.mod.team === 'all' ? ' · ' + esc(TEAMS[e.team].name) : ''}</small></div>
                <span class="pill ${src[2]}">${ico(src[1])}${esc(src[0])}</span></header>
            ${e.note ? `<div class="mod-note">${esc(e.note)}</div>` : ''}
            ${rows.length ? `<div class="mod-sum">${rows.length} ${rows.length === 1 ? 'casella' : 'caselle'}${pp.size ? ' · ' + pp.size + (pp.size === 1 ? ' persona' : ' persone') : ''}${range ? ' · ' + esc(range) : ''}${out ? ` · <b class="err-t">${out} ${out === 1 ? 'assenza tolta' : 'assenze tolte'}</b>` : ''}${filtering && shown.length !== rows.length ? ` · mostrate ${shown.length} con i filtri` : ''}</div>` : ''}
            ${vis.length ? `<div class="mod-rows">${body}</div>` : ''}
            ${sorted.length > LIM ? `<button class="btn sm ghost" onclick="modToggle(${jsq(id)})">${ico(open ? 'expand_less' : 'expand_more')}${open ? 'Mostra meno' : 'Mostra tutte le ' + sorted.length + ' caselle'}</button>` : ''}
        </section>`;
    });
    if(list.length > MAX) html += `<small class="muted">Mostrati i ${MAX} salvataggi più recenti: restringi il periodo o cerca.</small>`;
    if(!ready) html += loading('Leggo i giorni più vecchi…');
    return html;
}
