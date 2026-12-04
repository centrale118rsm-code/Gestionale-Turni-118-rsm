// ═══ PAGINE ═════════════════════════════════════════════════════════════
'use strict';

const TONE_TXT = { ok: 'Tutto ok', warn: 'Da guardare', err: 'Problema', info: 'Informazione', wait: 'In controllo' };
const TONE_ICO = { ok: 'check_circle', warn: 'warning', err: 'error', info: 'info', wait: 'hourglass_top' };
function checkRow(c) {
    const click = c.page ? `onclick="go('${c.page}',{team:'${c.team}'})"` : c.detail && /^https?:/.test(c.detail) ? `onclick="window.open('${esc(c.detail)}','_blank')"` : '';
    return `<button class="chk t-${c.tone}" ${click}><span class="chk-ico">${ico(c.icon)}</span><span class="chk-main"><b>${esc(c.title)}</b><small>${esc(c.summary)}</small></span><span class="chk-st">${ico(TONE_ICO[c.tone])}<em>${TONE_TXT[c.tone]}</em></span>${c.page ? ico('chevron_right', 'chev') : ''}</button>`;
}
function teamHero(k, link) {
    const cs = checksOf(k), w = worst(cs), bad = cs.filter(c => c.tone === 'err' || c.tone === 'warn'), D = PA.data[k];
    const on = D ? D.real.filter(s => s.online).length : 0;
    const t0 = new Date(); t0.setHours(0, 0, 0, 0); const today = D ? D.real.filter(s => s.start >= t0.getTime()).length : 0;
    return `<div class="hero t-${w}" style="--tc:${TEAMS[k].color}" ${link ? `onclick="setTeam('${k}')" role="button"` : ''}>
        <div class="hero-top"><span class="hero-team">${ico(TEAMS[k].icon)}${TEAMS[k].name}</span><span class="mode-chip ${PA.mode[k]}">${PA.mode[k] === 'prova' ? 'Prova' : 'Ufficiale'}</span></div>
        <div class="hero-st">${ico(TONE_ICO[w])}<b>${w === 'ok' ? 'Tutto funziona' : w === 'wait' ? 'Controllo in corso…' : bad.length + (bad.length === 1 ? ' cosa da guardare' : ' cose da guardare')}</b></div>
        <div class="hero-kpi"><span><b>${on}</b> online</span><span><b>${today}</b> aperture oggi</span>${k === 'inf' ? `<span><b>${realProblems(k, 1).length}</b> errori oggi</span>` : ''}</div></div>`;
}

// ── Console ──
function page_console() {
    if(!PA.data.aut && !PA.data.inf) return loading('Controllo le due app…');
    const bad = ['aut', 'inf'].flatMap(checksOf).filter(c => c.tone === 'err' || c.tone === 'warn').sort((a, b) => TONE_RANK[b.tone] - TONE_RANK[a.tone]);
    return `<div class="grid2">${['aut', 'inf'].map(k => teamHero(k, true)).join('')}</div>
        ${card('Cose da guardare', 'flag', bad.length ? `<div class="chks">${bad.map(c => checkRow(Object.assign({}, c, { title: TEAMS[c.team].name + ' · ' + c.title }))).join('')}</div>` : empty('verified', 'Niente da guardare: è tutto verde.', 'ok'))}
        <p class="foot-note">Tocca Autisti o Infermieri per vedere tutti i controlli. I dati si aggiornano da soli ogni 5 minuti.</p>`;
}
function page_allarmi() { return page_console(); }
function page_panoramica() {
    const k = PA.team;
    return teamHero(k) + card('Controlli', 'fact_check', `<div class="chks">${checksOf(k).map(checkRow).join('')}</div>`) + (T(k).toCheck ? note('Stai guardando l’app <b>ufficiale</b>: alcuni indirizzi dei dati vanno ancora verificati al passaggio.') : '');
}
function page_altro() {
    const k = PA.team, cs = checksOf(k);
    return `<div class="tiles">${MORE_TEAM.map(([id, ic, l, d]) => { const c = cs.find(x => x.page === id); const t = c && (c.tone === 'err' || c.tone === 'warn') ? c.tone : '';
        return `<button class="tile ${t}" onclick="go('${id}')">${ico(ic)}<b>${l}</b><small>${d}</small>${t ? `<em class="dot ${t}"></em>` : ''}</button>`; }).join('')}</div>`;
}

// ── Errori ──
PA.errDays = 1; PA.errShowRes = false;
function page_errori() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading();
    if(T(k).sessions.kind === 'autUff') return empty('construction', 'L’app autisti non registra ancora gli errori dei telefoni. Arriva con l’aggiornamento della prova autisti (fase 3 del piano).', 'info');
    const all = errorGroups(k, PA.errDays), list = all.filter(g => PA.errShowRes || !g.resolved);
    const seg = `<div class="seg">${[[1, '24 ore'], [7, '7 giorni'], [14, '14 giorni']].map(([v, l]) => `<button class="${PA.errDays === v ? 'on' : ''}" onclick="PA.errDays=${v};rerender()">${l}</button>`).join('')}</div>`;
    return `<div class="toolbar">${seg}<label class="chkbox"><input type="checkbox" ${PA.errShowRes ? 'checked' : ''} onchange="PA.errShowRes=this.checked;rerender()"> Mostra i risolti (${all.filter(g => g.resolved).length})</label></div>
        ${list.length ? list.map(g => { const K = ERR_KIND[g.kind] || ERR_KIND.errore;
            return `<details class="err t-${K[1]}${g.resolved ? ' res' : ''}"><summary>${ico(K[2], 'err-ico')}<div class="err-main"><div><span class="tag ${K[1]}">${K[0]}</span><b>${esc(g.msg.length > 150 ? g.msg.slice(0, 150) + '…' : g.msg)}</b></div><small>${g.n} ${g.n === 1 ? 'volta' : 'volte'} · ${g.people.size} ${g.people.size === 1 ? 'persona' : 'persone'} · ultima ${ago(g.last)}${g.resolved ? ' · risolto' : ''}</small></div><span class="err-n">${g.n}</span></summary>
            <div class="err-body"><dl class="kv"><dt>Chi</dt><dd>${esc([...g.people].join(', '))}</dd><dt>Dispositivi</dt><dd>${esc([...g.devices].join(', ') || '—')}</dd><dt>Dove nell’app</dt><dd>${esc([...g.views].join(', ') || '—')}</dd><dt>Versioni dell’app</dt><dd>${esc([...g.vers].join(', ') || '—')}</dd><dt>Prima / ultima</dt><dd>${when(g.first)} · ${when(g.last)}</dd>${g.src ? `<dt>Punto del codice</dt><dd>${esc(g.src)}</dd>` : ''}</dl>${g.stack ? `<pre>${esc(g.stack)}</pre>` : ''}
            <div class="row-act">${g.resolved ? `<button class="btn" onclick="errResolve('${g.sig}',false)">${ico('undo')}Riapri</button>` : `<button class="btn primary" onclick="errResolve('${g.sig}',true)">${ico('done')}Segna come risolto</button>`}</div></div></details>`; }).join('') : empty('verified', all.length ? 'Nessun problema da mostrare con questi filtri.' : 'Nessun errore registrato in questo periodo.', 'ok')}`;
}
async function errResolve(sig, on) {
    const k = PA.team;
    try { const ref = await cfgDoc(k, 'settings'); await ref.update(new firebase.firestore.FieldPath('adminErrorsResolved', sig), on ? Date.now() : firebase.firestore.FieldValue.delete());
        if(on) PA.data[k].errResolved[sig] = Date.now(); else delete PA.data[k].errResolved[sig]; audit((on ? 'Errore segnato come risolto: ' : 'Errore riaperto: ') + sig, k); rerender(); toast(on ? 'Segnato come risolto' : 'Riaperto');
    } catch(e) { toast('Non salvato: ' + (e.code || e.message), true); }
}

// ── Dipendenti ──
PA.pplSearch = '';
function peopleList(k) {
    const D = PA.data[k], P = {};
    const get = n => { const key = nameKey(n); if(!key) return null; return P[key] = P[key] || { key, name: n, sess: [], mods: [], reqs: [], subs: [] }; };
    peopleOf(k).forEach(get);
    if(!D) return Object.values(P);
    D.real.forEach(s => get(s.who || 'Non identificato').sess.push(s));
    D.logs.forEach(d => d.entries.forEach(e => { const w = String(e.who || '').split(' · ')[0].trim(); const p = w && get(w); if(p) p.mods.push(e); }));
    D.requests.forEach(r => { const p = r.name && get(r.name); if(p) p.reqs.push(r); });
    D.subs.forEach(s => { const p = s.owner && get(s.owner); if(p) p.subs.push(s); });
    return Object.values(P);
}
const lastSeen = p => Math.max(0, ...p.sess.map(s => s.last || s.start));
function page_persone() {
    const k = PA.team; if(!PA.data[k]) return loading();
    if(PA.person) return personDetail(k, PA.person);
    const q = nameKey(PA.pplSearch), all = peopleList(k);
    const list = all.filter(p => !q || p.key.includes(q)).sort((a, b) => lastSeen(b) - lastSeen(a) || a.name.localeCompare(b.name));
    const never = all.filter(p => !p.sess.length && p.key !== 'NON IDENTIFICATO');
    return `${T(k).sessions.note ? note(esc(T(k).sessions.note)) : ''}
        ${never.length ? `<div class="banner info">${ico('person_off')}<div><b>${never.length} ${never.length === 1 ? 'persona non ha' : 'persone non hanno'} aperto l’app in ${PA_SESS_DAYS} giorni</b><small>${esc(never.map(p => p.name).join(', '))}</small></div></div>` : ''}
        <div class="toolbar"><div class="search">${ico('search')}<input type="search" placeholder="Cerca un dipendente" value="${esc(PA.pplSearch)}" oninput="PA.pplSearch=this.value;rerender();const i=document.querySelector('.search input');i.focus();i.setSelectionRange(i.value.length,i.value.length)"></div></div>
        <div class="people">${list.map(p => { const on = p.sess.some(s => s.online), ls = lastSeen(p), dv = [...new Set(p.sess.map(s => s.device))];
            return `<button class="person" onclick="go('persone',{person:${jsq(p.name)}})"><span class="av${on ? ' on' : ''}" style="--tc:${TEAMS[k].color}">${esc(initials(p.name))}</span><div><b>${esc(p.name)}</b><small>${ls ? 'ultimo accesso ' + ago(ls) : 'nessun accesso'}</small>
                <div class="chips">${on ? `<span class="chip ok">${ico('wifi_tethering')}online</span>` : ''}<span class="chip">${ico('login')}${p.sess.length}</span>${dv.length ? `<span class="chip${dv.length > 2 ? ' warn' : ''}">${ico('devices')}${esc(dv.slice(0, 2).join(', '))}${dv.length > 2 ? ' +' + (dv.length - 2) : ''}</span>` : ''}<span class="chip ${p.subs.length ? 'ok' : ''}">${ico(p.subs.length ? 'notifications_active' : 'notifications_off')}</span>${p.mods.length ? `<span class="chip warn">${ico('edit')}${p.mods.length}</span>` : ''}</div></div></button>`; }).join('')}</div>`;
}
function personDetail(k, name) {
    const p = peopleList(k).find(x => x.key === nameKey(name)); if(!p) return empty('person_off', 'Persona non trovata');
    const views = {}; p.sess.forEach(s => s.views.forEach(v => { if(v.view !== 'Avvio app') views[v.view] = (views[v.view] || 0) + 1; }));
    const topViews = Object.entries(views).sort((a, b) => b[1] - a[1]);
    const maxV = topViews.length ? topViews[0][1] : 1;
    const dv = {}; p.sess.forEach(s => { const d = dv[s.device] = dv[s.device] || { n: 0, last: 0, ua: s.ua, vers: new Set(), errs: 0 }; d.n++; d.last = Math.max(d.last, s.last || s.start); if(s.ver) d.vers.add(s.ver); d.errs += (s.errors || []).length; if(s.ua) d.ua = s.ua; });
    const ev = [];
    p.sess.forEach(s => { const min = Math.max(0, Math.round(((s.last || s.start) - s.start) / 60000)); ev.push({ t: s.start, ic: 'login', h: `Ha aperto l’app da <b>${esc(s.device)}</b>`, s: (s.online ? 'online adesso · ' : '') + (min ? 'attivo ' + (min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + (min % 60) + ' min') : 'pochi secondi') + (s.views.length ? ' · ha guardato: ' + s.views.map(v => v.view).filter(v => v !== 'Avvio app').slice(-6).join(', ') : '') + ((s.errors || []).length ? ' · ' + s.errors.length + ' errori' : '') }); });
    p.mods.forEach(e => { const it = e.items || []; ev.push({ t: ms(e.t), ic: 'edit', h: `Ha salvato <b>${it.length} ${it.length === 1 ? 'modifica' : 'modifiche'}</b>`, s: e.note || it.slice(0, 4).map(x => String(x.key || '').replace('__', ' ').replace('@', ' ')).join(', ') }); });
    p.reqs.forEach(r => ev.push({ t: ms(r.timestamp), ic: 'inbox', h: `Ha chiesto <b>${esc(REQ_LABELS[r.type] || r.type || 'una richiesta')}</b>`, s: (r.dateFrom || '') + ' · ' + reqState(r)[0] }));
    ev.sort((a, b) => b.t - a.t);
    const acc = acctRec(k, p.name), phones = (PA.acctDevs && PA.acctDevs[k + '|' + p.name]) || [];
    return `<div class="pd-head"><button class="btn sm ghost" onclick="go('persone')">${ico('arrow_back')}Tutti</button><span class="av big${p.sess.some(s => s.online) ? ' on' : ''}" style="--tc:${TEAMS[k].color}">${esc(initials(p.name))}</span><div><h2>${esc(p.name)}</h2><small>${lastSeen(p) ? 'ultimo accesso ' + when(lastSeen(p)) : 'nessun accesso negli ultimi ' + PA_SESS_DAYS + ' giorni'}</small></div></div>
        <div class="kpis">${kpi('login', p.sess.length, 'Aperture', PA_SESS_DAYS + ' giorni', 'info')}${kpi('devices', Object.keys(dv).length, 'Dispositivi', '', Object.keys(dv).length > 2 ? 'warn' : 'info')}${kpi(p.subs.length ? 'notifications_active' : 'notifications_off', p.subs.length ? 'sì' : 'no', 'Notifiche', p.subs.length + ' telefoni', p.subs.length ? 'ok' : 'muted')}${kpi('edit', p.mods.length, 'Modifiche', '7 giorni', p.mods.length ? 'warn' : 'muted')}${kpi('inbox', p.reqs.length, 'Richieste', '', 'info')}${kpi('key', acc.blocked ? 'bloccato' : acc.h ? 'scelta' : 'provvisoria', 'Password', '', acc.blocked ? 'err' : acc.h ? 'ok' : 'warn')}</div>
        <div class="grid2">
            ${card('Cosa guarda di più', 'visibility', topViews.length ? `<div class="bars">${topViews.slice(0, 10).map(([v, n]) => `<div class="bar"><span>${esc(v)}</span><i style="width:${Math.max(6, n / maxV * 100)}%"></i><b>${n}</b></div>`).join('')}</div>` : empty('visibility_off', 'Nessuna pagina registrata'))}
            ${card('Dispositivi', 'devices', Object.keys(dv).length ? `<div class="rows">${Object.entries(dv).sort((a, b) => b[1].last - a[1].last).map(([d, v]) => `<div class="rowi">${ico(/iphone|android|sm-|pixel|redmi/i.test(d + v.ua) ? 'smartphone' : /ipad|tablet/i.test(d) ? 'tablet' : 'computer')}<div><b>${esc(d)}</b><small>${esc([osVersion(v.ua), browserLabel(v.ua)].filter(Boolean).join(' · '))} · ${v.n} aperture · ultima ${ago(v.last)}${v.vers.size ? ' · versione ' + esc([...v.vers].join(', ')) : ''}</small></div>${v.errs ? pill(v.errs + ' errori', 'err') : ''}</div>`).join('')}</div>` : empty('devices', 'Nessun dispositivo'))
              + (phones.length ? `<div class="sub-h">Telefoni collegati all’account</div><div class="rows">${phones.map(d => `<div class="rowi">${ico('smartphone')}<div><b>${esc(d.dev)}</b><small>app ${esc(d.app || '')} · visto ${ago(d.at)}</small></div></div>`).join('')}</div>` : '')}
        </div>
        ${card('Assistenza', 'support_agent', `<div class="act-grid">
            <button class="btn" onclick="acctResetAsk('${k}',${jsq(p.name)})">${ico('lock_reset')}Riporta password a 118</button>
            <button class="btn ${acc.blocked ? '' : 'danger-ghost'}" onclick="acctBlockAsk('${k}',${jsq(p.name)},${!acc.blocked})">${ico(acc.blocked ? 'lock_open' : 'block')}${acc.blocked ? 'Sblocca account' : 'Blocca account'}</button>
            <button class="btn" onclick="releaseName('${k}',${jsq(p.name)})">${ico('how_to_reg')}Libera il nome in “Chi sei?”</button>
            ${acc.fam ? `<button class="btn" onclick="acctFamOffAsk('${k}',${jsq(p.name)})">${ico('link_off')}Togli accesso familiare</button>` : ''}</div>`)}
        ${personActivity(p)}
        ${card('Cronologia', 'timeline', ev.length ? `<ul class="tl">${ev.slice(0, 100).map(e => `<li><i>${ico(e.ic)}</i><time>${when(e.t)}</time><div>${e.h}</div>${e.s ? `<small>${esc(e.s)}</small>` : ''}</li>`).join('')}</ul>` : empty('hourglass_empty', 'Nessuna attività registrata'))}`;
}

// ── Accessi in tempo reale ──
function page_accessi() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading();
    const list = D.real.slice().sort((a, b) => (b.last || b.start) - (a.last || a.start)).slice(0, 120);
    const on = list.filter(s => s.online);
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const views = {}; D.real.forEach(s => s.views.forEach(v => { if(v.view !== 'Avvio app') views[v.view] = (views[v.view] || 0) + 1; }));
    const top = Object.entries(views).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = top.length ? top[0][1] : 1;
    return `${T(k).sessions.note ? note(esc(T(k).sessions.note)) : ''}<div class="kpis">${kpi('wifi_tethering', on.length, 'Online adesso', '', on.length ? 'ok' : 'muted')}${kpi('today', D.real.filter(s => s.start >= t0.getTime()).length, 'Aperture oggi', '', 'info')}${kpi('date_range', D.real.length, 'Aperture', PA_SESS_DAYS + ' giorni', 'info')}${kpi('group', new Set(D.real.map(s => s.who).filter(Boolean)).size, 'Persone diverse', PA_SESS_DAYS + ' giorni', 'info')}</div>
        <div class="grid2">${card('Funzioni più usate', 'leaderboard', top.length ? `<div class="bars">${top.map(([v, n]) => `<div class="bar"><span>${esc(v)}</span><i style="width:${Math.max(6, n / mx * 100)}%"></i><b>${n}</b></div>`).join('')}</div>` : empty('leaderboard', 'Nessun dato'))}
        ${card('Dispositivi', 'devices_other', (() => { const d = {}; D.real.forEach(s => { const o = (osVersion(s.ua) || s.device).split(' ')[0]; d[o] = (d[o] || 0) + 1; }); const e = Object.entries(d).sort((a, b) => b[1] - a[1]), m = e.length ? e[0][1] : 1; return e.length ? `<div class="bars">${e.map(([v, n]) => `<div class="bar"><span>${esc(v)}</span><i style="width:${Math.max(6, n / m * 100)}%"></i><b>${n}</b></div>`).join('')}</div>` : empty('devices', 'Nessun dato'); })())}</div>
        ${card('Ultime aperture', 'history', `<div class="tbl"><div class="tr th"><span>Chi</span><span>Dispositivo</span><span>Quando</span><span>Cosa guarda</span></div>${list.map(s => `<div class="tr${s.online ? ' live' : ''}"><span><b>${esc(s.who || 'Non identificato')}</b>${s.via ? `<small>${esc(s.via)}</small>` : ''}</span><span>${esc(s.device)}<small>${esc([osVersion(s.ua), browserLabel(s.ua)].filter(Boolean).join(' · '))}</small></span><span>${s.online ? pill('online', 'ok') : ago(s.last || s.start)}</span><span class="muted">${(() => { const st = stepsOf(s), l = st[st.length - 1]; return l ? stepText(l) : esc(s.current || ''); })()}</span></div>`).join('')}</div>`, `<button class="btn sm ghost" onclick="go('attivita')">${ico('travel_explore')}Passo per passo</button>`)}`;
}

// ── Notifiche ──
function page_notifiche() {
    const k = PA.team, D = PA.data[k], g = PA.gh[k]; if(!D) return loading();
    const by = {}; D.subs.forEach(s => { const o = s.owner || '(senza nome)'; (by[o] = by[o] || []).push(s); });
    const ppl = peopleOf(k), owners = new Set(Object.keys(by).map(nameKey)), without = ppl.filter(n => !owners.has(nameKey(n)));
    const sent = g && g.state && g.state.sent ? Object.entries(g.state.sent).sort((a, b) => b[1] - a[1]) : [];
    const day = Date.now() - 864e5, sent24 = sent.filter(x => x[1] > day).length;
    const KIND = { rep: 'Reperibilità', req: 'Richiesta', chg: 'Cambio turno', note: 'Nota', coord: 'Coordinatore' };
    return `<div class="kpis">${kpi('phonelink_ring', D.subs.length, 'Telefoni iscritti', '', D.subs.length ? 'ok' : 'err')}${kpi('group', Object.keys(by).length, 'Persone iscritte', ppl.length ? 'su ' + ppl.length : '', 'info')}${kpi('notifications_off', without.length, 'Senza notifiche', '', without.length ? 'warn' : 'ok')}${kpi('send', sent24, 'Mandate in 24 ore', sent.length + ' nello storico', 'info')}</div>
        ${!D.subs.length ? `<div class="banner err">${ico('notifications_off')}<div><b>Nessun telefono è iscritto alle notifiche</b><small>Il motore prepara le notifiche ma non c’è nessuno a cui mandarle. Ognuno le attiva dall’app: ☰ › Notifiche.</small></div></div>` : ''}
        <div class="grid2">${card('Chi le riceve', 'notifications_active', Object.keys(by).length ? `<div class="rows">${Object.entries(by).sort((a, b) => a[0].localeCompare(b[0])).map(([o, l]) => `<div class="rowi">${ico('person')}<div><b>${esc(o)}</b><small>${l.map(s => esc(deviceLabel(s.ua) + (s.createdAt ? ' dal ' + dayLbl(ms(s.createdAt)) : ''))).join(' · ')}</small></div>${pill(l.length + (l.length === 1 ? ' telefono' : ' telefoni'), 'ok')}</div>`).join('')}</div>` : empty('notifications_off', 'Nessuno'))}
        ${card('Senza notifiche', 'notifications_off', without.length ? `<div class="chips wrap">${without.map(n => `<span class="chip">${esc(n)}</span>`).join('')}</div>` : empty('verified', 'Tutti hanno le notifiche attive', 'ok'))}</div>
        ${card('Ultime notifiche preparate dal motore', 'send', sent.length ? `<div class="tbl"><div class="tr th"><span>Quando</span><span>Tipo</span><span>Per chi</span><span>Giorno</span></div>${sent.slice(0, 40).map(([key, t]) => { const p = key.split('|'); return `<div class="tr"><span>${when(t)}</span><span>${esc(KIND[p[0]] || p[0])}</span><span><b>${esc(p[2] || '')}</b></span><span class="muted">${esc(p[1] || '')}</span></div>`; }).join('')}</div>` : empty('send', 'Nessuna notifica nello storico'))}
        ${note('La <b>notifica di prova</b> a una persona e la pulizia delle iscrizioni scadute arrivano con il prossimo aggiornamento del motore: il portale non può mandare notifiche da solo, le manda il motore su GitHub.')}`;
}

// ── Calendari ──
function page_calendari() {
    const k = PA.team, C = T(k), g = PA.gh[k], I = ICS[k]; if(!g) return loading();
    const files = g.calFiles || [];
    const base = PAGES + C.calRepo.split('/')[1] + '/cal/';
    return `<div class="kpis">${kpi('event', files.length, 'Calendari', '', 'info')}${kpi('update', g.calC && g.calC.at ? ago(g.calC.at) : '—', 'Ultimo aggiornamento', g.calC ? g.calC.msg : '', g.calC && Date.now() - g.calC.at < PA.limits.calWarnH * 36e5 ? 'ok' : 'warn')}${kpi('source', C.calRepo.split('/')[1], 'Dove stanno', 'li scrive il motore', 'muted')}</div>
        ${C.calRepo !== C.repo ? note('Questa app usa i calendari dell’app <b>' + esc(C.calRepo.split('/')[1]) + '</b>: li aggiorna il motore di quella app.') : ''}
        ${card('Calendario di ogni persona', 'calendar_month', !I || I.pending ? loading('Leggo i calendari…') : `<div class="tbl"><div class="tr th"><span>Calendario</span><span>Stato</span><span>Prossimi turni</span><span></span></div>${files.map(f => { const x = I.files[f] || {}, inR = calInRoster(k, f); const tone = !x.ok ? 'err' : !x.fut ? (inR ? 'err' : 'muted') : 'ok';
            return `<div class="tr"><span><b>${esc((x.name || f).replace(/^Turni /, ''))}</b><small>${esc(f)}</small></span><span>${pill(!x.ok ? 'file rotto' : !x.fut ? (inR ? 'nessun turno futuro' : 'vuoto: non è nei turni') : x.fut + ' turni fino al ' + x.last.split('-').reverse().join('/'), tone)}</span><span class="muted">${(x.next || []).map(e => esc(e.d.slice(8) + '/' + e.d.slice(5, 7) + ' ' + e.s)).join(' · ')}</span><span><button class="btn sm ghost" onclick="navigator.clipboard.writeText('${esc(base + f)}').then(()=>toast('Link copiato'))">${ico('content_copy')}Link</button></span></div>`; }).join('')}</div>`)}
        ${note('Google Calendar rilegge questi file da solo, di solito ogni 8-24 ore: se un turno è giusto qui ma non sul telefono, è Google che non ha ancora riletto. Il link si dà alla persona per aggiungere il calendario.')}`;
}

// ── Motore ──
function page_motore() {
    const k = PA.team, C = T(k), M = motoreInfo(k), g = PA.gh[k]; if(!g) return loading();
    const link = `https://github.com/${C.motoreRepo}/actions/workflows/motore.yml`;
    if(!M) return empty('cloud_off', g.ghLimit ? 'GitHub ha chiesto una pausa (troppe domande dalla stessa rete). Riprova tra qualche minuto.' : 'GitHub non risponde.', 'warn');
    const ok = M.runs.filter(r => r.conclusion === 'success').length, ko = M.runs.filter(r => r.conclusion === 'failure').length;
    return `<div class="kpis">${kpi(M.running ? 'sync' : 'schedule', M.running ? 'in corso' : ago(M.last), 'Ultimo giro', '', M.failed24.length ? 'err' : 'ok')}${kpi('check_circle', ok, 'Giri riusciti', 'ultimi ' + M.runs.length, 'ok')}${kpi('cancel', ko, 'Giri falliti', 'ultimi ' + M.runs.length, ko ? 'err' : 'muted')}${kpi('bedtime', Math.round(M.offH) + ' ore', 'Spento nelle ultime 24', 'GitHub lo fa partire in ritardo', M.offH > 6 ? 'warn' : 'muted')}</div>
        ${M.problem ? `<div class="banner err">${ico('error')}<div><b>Il motore segnala un problema</b><small>${esc(M.problem)}</small></div></div>` : ''}
        <div class="toolbar"><a class="btn primary" href="${link}" target="_blank" rel="noopener">${ico('play_arrow')}Fai ripartire il motore</a><a class="btn" href="https://github.com/${C.motoreRepo}/actions" target="_blank" rel="noopener">${ico('open_in_new')}Apri su GitHub</a></div>
        ${note('Su GitHub premi <b>Run workflow</b> › <b>Run workflow</b> (serve essere entrati con il tuo account GitHub). Ogni giro resta acceso quasi 6 ore e lavora ogni 15 minuti; tra un giro e l’altro GitHub a volte lascia passare ore: in quel tempo calendari e notifiche aspettano.')}
        ${card('Ultimi giri', 'list', `<div class="tbl"><div class="tr th"><span>Iniziato</span><span>Esito</span><span>Durata</span><span>Come</span></div>${M.runs.map(r => { const st = r.status !== 'completed' ? ['in corso', 'info'] : r.conclusion === 'success' ? ['riuscito', 'ok'] : r.conclusion === 'cancelled' ? ['annullato', 'muted'] : ['fallito', 'err']; const d = Math.round(((r.status === 'completed' ? ms(r.updated_at) : Date.now()) - ms(r.run_started_at || r.created_at)) / 60000);
            return `<a class="tr" href="${esc(r.html_url)}" target="_blank" rel="noopener"><span>${when(ms(r.run_started_at || r.created_at))}</span><span>${pill(st[0], st[1])}</span><span>${d < 60 ? d + ' min' : Math.floor(d / 60) + ' h ' + d % 60 + ' min'}</span><span class="muted">${r.event === 'schedule' ? 'programmato' : r.event === 'workflow_dispatch' ? 'a mano' : esc(r.event)}</span></a>`; }).join('')}</div>`)}`;
}

// ── Richieste ──
PA.reqFilter = 'warn';
function page_richieste() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading();
    const list = D.requests.filter(r => PA.reqFilter === 'all' || reqState(r)[1] === PA.reqFilter);
    const n = t => D.requests.filter(r => reqState(r)[1] === t).length;
    return `<div class="toolbar"><div class="seg">${[['warn', 'Da gestire (' + n('warn') + ')'], ['ok', 'Inserite (' + n('ok') + ')'], ['info', 'Automatiche (' + n('info') + ')'], ['all', 'Tutte (' + D.requests.length + ')']].map(([v, l]) => `<button class="${PA.reqFilter === v ? 'on' : ''}" onclick="PA.reqFilter='${v}';rerender()">${l}</button>`).join('')}</div></div>
        ${list.length ? card('', '', `<div class="tbl"><div class="tr th"><span>Chi</span><span>Cosa</span><span>Quando</span><span>Stato</span></div>${list.map(r => { const st = reqState(r), old = st[1] === 'warn' && Date.now() - ms(r.timestamp) > PA.limits.reqWarnD * 864e5;
            return `<div class="tr"><span><b>${esc(r.name || '—')}</b><small>inviata ${ago(ms(r.timestamp))}</small></span><span>${esc(REQ_LABELS[r.type] || r.type || '')}${r.colleague || r.with ? `<small>con ${esc(r.colleague || r.with)}</small>` : ''}</span><span>${esc(r.dateFrom || '')}${r.dateTo && r.dateTo !== r.dateFrom ? ' → ' + esc(r.dateTo) : ''}</span><span>${pill(st[0], old ? 'err' : st[1])}</span></div>`; }).join('')}</div>`) : empty('inbox', 'Nessuna richiesta in questo elenco', 'ok')}
        ${note('Le richieste si approvano dall’Area coordinatore dell’app: qui le controlli e vedi quelle ferme da troppo tempo.')}`;
}

// ── Registro modifiche ──
function page_registro() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading();
    const days = D.logs.filter(d => d.entries.length);
    return days.length ? days.map(d => card(dayLbl(new Date(d.date + 'T12:00').getTime()), 'today', `<ul class="tl">${d.entries.sort((a, b) => ms(b.t) - ms(a.t)).map(e => { const it = e.items || []; return `<li><i>${ico('edit')}</i><time>${new Date(ms(e.t)).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</time><div><b>${esc(String(e.who || 'Qualcuno'))}</b> ha salvato ${it.length} ${it.length === 1 ? 'modifica' : 'modifiche'}</div><small>${esc(e.note || it.slice(0, 6).map(x => String(x.key || '').replace('__', ' ').replace('@', ' ') + (x.to !== undefined ? ' → ' + x.to : '')).join(', '))}</small></li>`; }).join('')}</ul>`)).join('') : empty('history', 'Nessuna modifica ai turni negli ultimi 7 giorni');
}

// ── Copie ──
function page_copie() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading();
    const l = D.snaps.slice().sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
    return `<div class="kpis">${kpi('backup', l.length, 'Copie salvate', '', 'info')}${kpi('schedule', l[0] ? ago(ms(l[0].createdAt)) : '—', 'Ultima copia', '', l[0] && Date.now() - ms(l[0].createdAt) < PA.limits.backupWarnD * 864e5 ? 'ok' : 'warn')}</div>
        ${card('Elenco', 'list', l.length ? `<div class="tbl"><div class="tr th"><span>Copia</span><span>Tipo</span><span>Quando</span><span>Dimensione</span></div>${l.map(s => `<div class="tr"><span><b>${esc(s.label || s.id.replace(/^snap_/, ''))}</b></span><span>${esc(s.kind || '')}</span><span>${when(ms(s.createdAt))}</span><span class="muted">${s.size ? fmtN(s.size) + ' celle' : ''}</span></div>`).join('')}</div>` : empty('backup', 'Nessuna copia'))}
        ${note('Il ripristino si fa ancora dall’Area coordinatore dell’app (Dati e backup), che mostra cosa cambia prima di ripristinare.')}`;
}

// ── Consumi ──
function page_consumi() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading();
    const days = D.consumi && D.consumi.days ? Object.keys(D.consumi.days).sort().slice(-14) : [];
    const mx = Math.max(1, ...days.map(d => (D.consumi.days[d].tot || {}).r || 0));
    return `${note('Numeri contati dalle app stesse (lettura e scrittura dei documenti). Il conto completo di Google si vede nella console di Firebase.')}
        ${card('Letture al giorno (ultimi 14)', 'bar_chart', days.length ? `<div class="vbars">${days.map(d => { const t = D.consumi.days[d].tot || {}; const r = t.r || 0; return `<div class="vb" title="${fmtN(r)} letture, ${fmtN(t.w || 0)} scritture"><b>${r >= 1000 ? Math.round(r / 100) / 10 + 'k' : r}</b><i style="height:${Math.max(3, r / mx * 100)}%" class="${r > PA.limits.readsErr ? 'err' : r > PA.limits.readsWarn ? 'warn' : ''}"></i><span>${d.slice(8)}/${d.slice(5, 7)}</span></div>`; }).join('')}</div>` : empty('data_usage', 'Il contatore non ha ancora dati'))}
        <div class="toolbar"><a class="btn" href="https://console.firebase.google.com/project/${FB_PROJECTS[T(k).fb].projectId}/usage" target="_blank" rel="noopener">${ico('open_in_new')}Apri la console Firebase</a></div>`;
}

// ── Nomi occupati ──
function page_nomi() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading();
    const cut = Date.now() - 5 * 864e5, by = {};
    D.identities.forEach(c => { if(!c.name || c.at < cut) return; const rel = ms(D.releases[c.name]); if(rel && c.at <= rel) return; (by[c.name] = by[c.name] || []).push(c); });
    const rows = Object.entries(by).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    return `${note('Quando qualcuno sceglie un nome, quel nome resta occupato per 5 giorni sugli altri telefoni. Se un collega trova il suo nome già preso, premi <b>Libera</b>. Con gli account personali delle prove questa schermata serve di rado.')}
        ${card('Nomi occupati adesso', 'how_to_reg', rows.length ? `<div class="tbl"><div class="tr th"><span>Nome</span><span>Telefoni</span><span>Ultimo uso</span><span></span></div>${rows.map(([n, l]) => `<div class="tr"><span><b>${esc(n)}</b></span><span>${pill(l.length + (l.length === 1 ? ' telefono' : ' telefoni'), l.length > 1 ? 'warn' : 'info')}</span><span>${ago(Math.max(...l.map(c => c.at)))}</span><span><button class="btn sm primary" onclick="releaseName('${k}',${jsq(n)})">${ico('lock_open')}Libera</button></span></div>`).join('')}</div>` : empty('verified', 'Nessun nome occupato', 'ok'))}`;
}
async function releaseName(k, nm) {
    if(!(await ask('Liberare il nome ' + nm + '?', 'Tornerà disponibile nella schermata “Chi sei?” per tutti i telefoni da adesso.', 'Libera'))) return;
    try { const ref = await cfgDoc(k, 'settings'); const now = Date.now(); await ref.update(new firebase.firestore.FieldPath('identityReleases', nm), now); PA.data[k].releases[nm] = now; audit('Nome liberato: ' + nm, k); toast(nm + ' è di nuovo libero'); rerender(); }
    catch(e) { toast('Non riuscito: ' + (e.code || e.message), true); }
}
