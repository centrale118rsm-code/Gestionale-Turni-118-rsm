// ═══ ATTIVITÀ: cosa guardano, cosa aprono e cosa toccano nelle app (passo per passo) ═══
// Le app salvano in ogni apertura le schermate (viewHistory) e i tocchi (acts: pulsanti, menu,
// caselle del calendario, entrata/uscita). Dal 04/12/2026 anche chi c'è dietro un "Ospite" (via).
'use strict';

// passi di un'apertura in ordine di tempo
function stepsOf(s) {
    const out = [];
    (s.views || []).forEach(v => { if(v.view && v.view !== 'Avvio app') out.push({ t: v.t || 0, k: 'view', w: v.view, d: '' }); });
    (s.acts || []).forEach(a => out.push(a));
    return out.sort((a, b) => (a.t || 0) - (b.t || 0));
}
const STEP_ICO = { view: 'visibility', tap: 'touch_app', day: 'calendar_today', open: 'open_in_new', app: 'smartphone' };
function stepText(a) {
    return a.k === 'view' ? `Ha guardato <b>${esc(a.w)}</b>` : a.k === 'tap' ? `Ha toccato <b>«${esc(a.w)}»</b>` : `<b>${esc(a.w)}</b>`;
}
function stepHtml(a) {
    const hh = a.t ? new Date(a.t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '';
    const sub = [a.d, a.k === 'tap' && a.v && !/^in «/.test(a.d || '') ? 'in ' + a.v : ''].filter(Boolean).join(' · ');
    return `<li class="st-${esc(a.k)}"><time>${hh}</time>${ico(STEP_ICO[a.k] || 'touch_app')}<div>${stepText(a)}${sub ? `<small>${esc(sub)}</small>` : ''}</div></li>`;
}
// nome da mostrare: per gli Ospite anche chi c'è dietro, se l'app lo ha salvato
const sessWho = s => (s.who || 'Non identificato') + (s.via ? ' · ' + s.via : '');
PA.stOpen = new Set();
function stToggle(id) { PA.stOpen.has(id) ? PA.stOpen.delete(id) : PA.stOpen.add(id); rerender(); }
function sessDur(s) { const m = Math.max(0, Math.round(((s.last || s.start) - s.start) / 60000)); return m < 1 ? 'meno di un minuto' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
function sessCard(s, showName) {
    const st = stepsOf(s), open = PA.stOpen.has(s.id), shown = open ? st : st.slice(-8);
    const hm = t => t ? new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '—';
    const nV = st.filter(x => x.k === 'view').length, nT = st.filter(x => x.k === 'tap' || x.k === 'day' || x.k === 'open').length;
    const why = s.oldApp ? 'Vecchia app: si sanno solo le schermate, senza i tocchi.' : s.acts ? 'Ha solo aperto l’app.' : 'Versione dell’app che non registrava ancora i tocchi.';
    return `<div class="sess${s.online ? ' live' : ''}">
        <div class="sess-h">${showName ? `<span class="av${s.online ? ' on' : ''}" style="--tc:${TEAMS[PA.team].color}">${esc(initials(s.who || 'NI'))}</span>` : ''}<div>
            <b>${showName ? esc(sessWho(s)) + ' · ' : ''}${esc(dayLbl(s.start))}, ${hm(s.start)}–${s.online ? 'adesso' : hm(s.last || s.start)}</b>
            <small>${esc(s.device)} · ${sessDur(s)} · ${nV} ${nV === 1 ? 'schermata' : 'schermate'}, ${nT} ${nT === 1 ? 'tocco' : 'tocchi'}${s.app === 'prova' ? ' · app di prova' : ''}${s.oldApp ? ' · vecchia app' : ''}${s.online ? ' · <span class="live-t">online</span>' : ''}</small></div></div>
        ${st.length ? `<ul class="steps">${shown.map(stepHtml).join('')}</ul>${st.length > 8 ? `<button class="btn sm ghost" onclick="stToggle(${jsq(s.id)})">${ico(open ? 'expand_less' : 'expand_more')}${open ? 'Solo gli ultimi passi' : 'Tutti i ' + st.length + ' passi'}</button>` : ''}` : `<div class="muted st-none">${why}</div>`}
    </div>`;
}
function topOf(steps, kinds) {
    const m = {}; steps.filter(x => kinds.includes(x.k) && !/^(Chiudi|Indietro|Annulla|OK|Ok)$/.test(x.w)).forEach(x => { m[x.w] = (m[x.w] || 0) + 1; });
    const e = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = e.length ? e[0][1] : 1;
    return e.length ? `<div class="bars">${e.map(([v, n]) => `<div class="bar"><span>${esc(v)}</span><i style="width:${Math.max(6, n / mx * 100)}%"></i><b>${n}</b></div>`).join('')}</div>` : empty('hourglass_empty', 'Ancora niente');
}

// ── pagina "Attività" della squadra ──
PA.actP = 1; PA.actWho = ''; PA.actQ = '';
function page_attivita() {
    const k = PA.team, D = PA.data[k]; if(!D) return loading();
    const from = PA.actP === 1 ? new Date().setHours(0, 0, 0, 0) : Date.now() - PA.actP * 864e5;
    const all = D.real.filter(s => (s.last || s.start) >= from);
    const names = [...new Set(all.map(sessWho))].sort((a, b) => a.localeCompare(b));
    const q = PA.actQ.trim().toLowerCase();
    const list = all.filter(s => !PA.actWho || sessWho(s) === PA.actWho)
        .filter(s => !q || [sessWho(s), s.device].concat(stepsOf(s).map(x => x.w + ' ' + (x.d || ''))).some(x => String(x || '').toLowerCase().includes(q)))
        .sort((a, b) => (b.last || b.start) - (a.last || a.start));
    const steps = [].concat(...list.map(stepsOf)), on = list.filter(s => s.online).length, ppl = new Set(list.map(sessWho)).size;
    const seg = [[1, 'Oggi'], [3, '3 giorni'], [7, '7 giorni'], [14, '14 giorni']].map(([v, l]) => `<button class="${PA.actP === v ? 'on' : ''}" onclick="PA.actP=${v};rerender()">${l}</button>`).join('');
    return `${note('Per ogni apertura dell’app: <b>cosa guarda</b> (le schermate), <b>cosa apre e tocca</b> (pulsanti, menu, caselle del calendario) e <b>quando entra ed esce</b>. Non si vede mai cosa scrive nei campi di testo. Per gli <b>Ospite</b> c’è anche chi c’è dietro (autista o familiare), dalle versioni delle app del 04/12/2026.')}
        <div class="toolbar"><div class="seg">${seg}</div>
            <select class="sel" onchange="PA.actWho=this.value;rerender()"><option value="">Tutte le persone</option>${names.map(n => `<option${n === PA.actWho ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
            <div class="search">${ico('search')}<input type="search" placeholder="Cerca (es. reperibilità)" value="${esc(PA.actQ)}" oninput="PA.actQ=this.value;rerender();const i=document.querySelector('.search input');i.focus();i.setSelectionRange(i.value.length,i.value.length)"></div></div>
        <div class="kpis">${kpi(on ? 'wifi_tethering' : 'group', ppl, 'Persone', on ? on + ' online adesso' : 'nel periodo', on ? 'ok' : 'info')}${kpi('login', list.length, 'Aperture', '', 'info')}${kpi('visibility', steps.filter(x => x.k === 'view').length, 'Schermate guardate', '', 'info')}${kpi('touch_app', steps.filter(x => x.k !== 'view' && x.k !== 'app').length, 'Tocchi', 'pulsanti e caselle', 'info')}</div>
        <div class="grid2">${card('Cosa guardano di più', 'visibility', topOf(steps, ['view']))}${card('Cosa toccano di più', 'touch_app', topOf(steps, ['tap', 'open']))}</div>
        ${card('Passo per passo, dalla più recente', 'timeline', list.length ? list.slice(0, 60).map(s => sessCard(s, true)).join('') + (list.length > 60 ? `<small class="muted">Mostrate le 60 più recenti: scegli una persona per vedere le altre.</small>` : '') : empty('hourglass_empty', 'Nessuna apertura con questi filtri'))}`;
}

// ── per la scheda del dipendente ──
function personActivity(p) {
    const ss = p.sess.slice().sort((a, b) => (b.last || b.start) - (a.last || a.start));
    let behind = '';
    if(p.key === 'OSPITE' || p.key === 'NON IDENTIFICATO') {
        const by = {}; ss.forEach(s => { const v = s.via || (s.acts ? 'non si sa (nessun account)' : 'non si sa (app vecchia)'); by[v] = (by[v] || 0) + 1; });
        behind = `<div class="sub-h">Chi c’è dietro</div><div class="bars">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([v, n]) => `<div class="bar"><span>${esc(v)}</span><i style="width:${Math.max(6, n / ss.length * 100)}%"></i><b>${n}</b></div>`).join('')}</div><div class="sub-h">Ultime aperture</div>`;
    }
    return card('Cosa guarda e cosa tocca', 'travel_explore', ss.length ? behind + ss.slice(0, 10).map(s => sessCard(s, !!behind)).join('') + (ss.length > 10 ? `<button class="btn sm" onclick="PA.actWho='';PA.actP=14;PA.actQ=${jsq(p.key === 'OSPITE' ? 'Ospite' : p.name)};go('attivita')">${ico('travel_explore')}Tutte le ${ss.length} aperture</button>` : '') : empty('hourglass_empty', 'Nessuna apertura negli ultimi ' + PA_SESS_DAYS + ' giorni'));
}
