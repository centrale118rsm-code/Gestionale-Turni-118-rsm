// ═══ PAGINE COMUNI: account, telefoni, registro del portale, impostazioni ═══
'use strict';

PA.acctTeam = 'aut'; PA.acctSearch = ''; PA.acctSort = 'nome';
function page_account() {
    if(!PA.acct) return PA.refreshing ? loading('Carico gli account…') : empty('cloud_off', 'Non riesco a leggere l’elenco degli account.', 'err');
    const sum = ['aut', 'inf'].map(t => { const nm = acctNames(t); return { t, n: nm.length, set: nm.filter(n => acctRec(t, n).h).length, blk: nm.filter(n => acctRec(t, n).blocked).length, fam: nm.filter(n => acctRec(t, n).fam).length, ph: nm.reduce((x, n) => x + ((PA.acctDevs || {})[t + '|' + n] || []).length, 0) }; });
    const t = PA.acctTeam, q = nameKey(PA.acctSearch), names = acctNames(t).filter(n => !q || nameKey(n).includes(q));
    if(PA.acctSort === 'tel') names.sort((a, b) => acctPhones(t, b).length - acctPhones(t, a).length || a.localeCompare(b, 'it'));
    // persone con più di 2 telefoni (tutte e due le squadre)
    const many = ['aut', 'inf'].flatMap(k => acctNames(k).filter(n => !ACCT_PH_FREE.includes(n)).map(n => ({ k, n, l: acctPhones(k, n) })).filter(x => x.l.length > ACCT_PH_MAX)).sort((a, b) => b.l.length - a.l.length);
    const manyHtml = card('Chi entra da più di ' + ACCT_PH_MAX + ' telefoni', 'phonelink_lock', many.length ? `<div class="rows">${many.map(x => `<div class="rowi">${ico(TEAMS[x.k].icon)}<div><b>${esc(x.n)}</b><small>${esc(TEAMS[x.k].name)} · ${x.l.map(d => esc(d.dev) + (TEAMS[d.app] ? ' (app ' + esc(TEAMS[d.app].name.toLowerCase()) + ')' : '') + ' ' + ago(d.at)).join(' · ')}</small></div>${pill(x.l.length + ' telefoni', acctPhoneTone(x.l.length))}<button class="btn sm ghost" onclick="go('persone',{team:'${x.k}',person:${jsq(x.n)}})">${ico('person')}</button></div>`).join('')}</div>` : empty('verified_user', 'Nessuno: tutti entrano da al massimo ' + ACCT_PH_MAX + ' telefoni negli ultimi ' + ACCT_PH_DAYS + ' giorni'));
    return `${manyHtml}<div class="grid2">${sum.map(x => `<div class="sumcard" style="--tc:${TEAMS[x.t].color}">${ico(TEAMS[x.t].icon)}<div><b>${TEAMS[x.t].name}</b><small>${x.set}/${x.n} con password scelta · ${x.n - x.set} provvisorie${x.blk ? ' · ' + x.blk + ' bloccati' : ''} · ${x.ph} telefoni · ${x.fam} familiari</small></div></div>`).join('')}</div>
        <div class="toolbar"><button class="btn" onclick="go('telefoni')">${ico('devices')}Telefoni collegati</button><div class="seg">${['aut', 'inf'].map(k => `<button class="${t === k ? 'on' : ''}" onclick="PA.acctTeam='${k}';rerender()">${ico(TEAMS[k].icon)}${TEAMS[k].name}</button>`).join('')}</div>
            <div class="seg"><button class="${PA.acctSort === 'nome' ? 'on' : ''}" onclick="PA.acctSort='nome';rerender()">${ico('sort_by_alpha')}Nome</button><button class="${PA.acctSort === 'tel' ? 'on' : ''}" onclick="PA.acctSort='tel';rerender()">${ico('devices')}Più telefoni</button></div>
            <div class="search">${ico('search')}<input type="search" placeholder="Cerca" value="${esc(PA.acctSearch)}" oninput="PA.acctSearch=this.value;rerender();const i=document.querySelector('.search input');i.focus();i.setSelectionRange(i.value.length,i.value.length)"></div></div>
        ${card('', '', `<div class="tbl acct"><div class="tr th"><span>Nome</span><span>Password</span><span>Telefoni</span><span>Azioni</span></div>${names.map(n => { const r = acctRec(t, n), dl = (PA.acctDevs || {})[t + '|' + n] || [], fl = (PA.acctDevs || {})['fam|' + t + '|' + n] || [];
            const st = r.blocked ? pill('Bloccato', 'err') : r.h ? pill('Scelta' + (r.at ? ' il ' + new Date(r.at).toLocaleDateString('it-IT') : ''), 'ok') : pill('Provvisoria (118)', 'muted');
            return `<div class="tr"><span><b>${esc(n)}</b>${r.first ? `<small>${esc(r.first)}</small>` : ''}</span><span>${st}${r.fam ? ' ' + pill('familiare', 'info') : ''}</span>
                <span>${(() => { const ph = acctPhones(t, n); return pill(ph.length + (ph.length === 1 ? ' telefono' : ' telefoni'), ACCT_PH_FREE.includes(n) ? 'muted' : acctPhoneTone(ph.length)); })()}${dl.length ? `<small>${dl.slice(0, 3).map(d => esc(d.dev) + ' · ' + ago(d.at)).join('<br>')}${dl.length > 3 ? '<br>+' + (dl.length - 3) : ''}</small>` : ''}${fl.length ? `<small>familiari: ${fl.length}</small>` : ''}</span>
                <span class="acts"><button class="btn sm" title="Riporta la password a 118" onclick="acctResetAsk('${t}',${jsq(n)})">${ico('lock_reset')}118</button><button class="btn sm ${r.blocked ? '' : 'danger-ghost'}" onclick="acctBlockAsk('${t}',${jsq(n)},${!r.blocked})">${ico(r.blocked ? 'lock_open' : 'block')}${r.blocked ? 'Sblocca' : 'Blocca'}</button>${r.fam ? `<button class="btn sm" onclick="acctFamOffAsk('${t}',${jsq(n)})">${ico('link_off')}Fam.</button>` : ''}<button class="btn sm ghost" title="Scheda" onclick="go('persone',{team:'${t}',person:${jsq(n)}})">${ico('person')}</button></span></div>`; }).join('')}</div>`)}
        ${note('<b>Telefoni</b>: quanti dispositivi sono entrati con quel nome e la sua password negli ultimi ' + ACCT_PH_DAYS + ' giorni (i familiari, col codice numerico, sono a parte). Verde fino a ' + ACCT_PH_MAX + ', arancione 3, rosso 4 o più. Attenzione: ogni app o browser conta come un telefono, quindi la prova e l’ufficiale sullo stesso telefono fanno 2.')}
        ${note('<b>Riporta a 118</b>: la persona rientra con la password provvisoria 118 e ne sceglie una nuova; i telefoni già collegati restano collegati. <b>Blocca</b>: esce subito da tutti i telefoni (anche i familiari) finché non sblocchi. Le password scelte non le vede nessuno: l’app tiene solo un’impronta.')}`;
}
async function acctResetAsk(t, n) { if(await ask('Riporta a 118', `${n} entrerà con la password provvisoria 118 e poi ne sceglierà una nuova. I telefoni già collegati restano collegati.`, 'Riporta a 118')) acctSave(t, n, { h: null, at: null, by: null, resetAt: new Date().toISOString() }, n + ': password riportata a 118'); }
async function acctBlockAsk(t, n, on) { if(!on || await ask('Blocca ' + n, `${n} (e i suoi familiari) escono subito da tutti i telefoni e non potrà entrare finché non lo sblocchi.`, 'Blocca', true)) acctSave(t, n, { blocked: on ? true : null }, on ? n + ' bloccato' : n + ' sbloccato'); }
async function acctFamOffAsk(t, n) { if(await ask('Togli accesso familiare', `Il codice familiare di ${n} smette di funzionare e i familiari escono subito.`, 'Togli', true)) acctSave(t, n, { fam: null }, n + ': accesso familiare tolto'); }

function page_telefoni() {
    if(!PA.acctDevs) return PA.refreshing ? loading() : empty('cloud_off', 'Non riesco a leggere i telefoni.', 'err');
    const all = Object.values(PA.acctDevs).flat().sort((a, b) => b.at - a.at);
    const old = all.filter(d => Date.now() - d.at > 30 * 864e5);
    const byApp = {}; all.forEach(d => byApp[d.app || '?'] = (byApp[d.app || '?'] || 0) + 1);
    return `<div class="kpis">${kpi('devices', all.length, 'Telefoni collegati', '', 'info')}${kpi('family_restroom', all.filter(d => d.fam).length, 'Di familiari', '', 'info')}${kpi('history_toggle_off', old.length, 'Non visti da 30 giorni', '', old.length ? 'warn' : 'ok')}${Object.entries(byApp).map(([a, n]) => kpi(a === 'aut' ? 'local_shipping' : a === 'inf' ? 'medical_services' : 'apps', n, 'Dall’app ' + (TEAMS[a] ? TEAMS[a].name.toLowerCase() : a), '', 'muted')).join('')}</div>
        ${card('Tutti i telefoni', 'smartphone', `<div class="tbl"><div class="tr th"><span>Di chi</span><span>Telefono</span><span>Ultima volta</span><span>App</span></div>${all.map(d => `<div class="tr"><span><b>${esc(d.fam ? 'Familiare di ' + (d.name || '') : d.name || '')}</b><small>${esc(TEAMS[d.team] ? TEAMS[d.team].name : d.team || '')}</small></span><span>${esc(d.dev)}</span><span>${Date.now() - d.at > 30 * 864e5 ? pill(ago(d.at), 'warn') : ago(d.at)}</span><span class="muted">${esc(TEAMS[d.app] ? TEAMS[d.app].name : d.app || '')}</span></div>`).join('')}</div>`)}
        ${note('Le azioni sul singolo telefono (aggiorna l’app, esci dall’account, messaggio) arrivano quando le app registreranno il loro stato (fase 3 del piano).')}`;
}

PA.diario = null;
async function loadDiario() { try { const db = await fdb(PA_STORE.fb); const d = await db.collection(PA_STORE.col).doc(PA_STORE.log).get(); PA.diario = d.exists ? Object.values((d.data() || {}).e || {}).sort((a, b) => b.t - a.t) : []; } catch(e) { PA.diario = []; } rerender(); }
function page_diario() {
    if(!PA.diario) { loadDiario(); return loading(); }
    return PA.diario.length ? card('Azioni fatte dal portale', 'receipt_long', `<ul class="tl">${PA.diario.slice(0, 200).map(e => `<li><i>${ico('task_alt')}</i><time>${when(e.t)}</time><div>${esc(e.what)}</div><small>${esc([e.team && TEAMS[e.team] ? TEAMS[e.team].name : '', e.mode, e.dev].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>`) : empty('receipt_long', 'Nessuna azione registrata finora');
}

function page_impostazioni() {
    const L = PA.limits, f = (k, lbl, unit) => `<label class="field"><span>${lbl}</span><div><input type="number" min="1" value="${L[k]}" onchange="setLimit('${k}',this.value)"><em>${unit}</em></div></label>`;
    return card('App da controllare', 'swap_horiz', `<div class="mode-grid">${Object.keys(TEAMS).map(k => `<div class="mode-box" style="--tc:${TEAMS[k].color}"><b>${ico(TEAMS[k].icon)}${TEAMS[k].name}</b><div class="seg">${['prova', 'ufficiale'].map(m => `<button class="${PA.mode[k] === m ? 'on' : ''}" onclick="setMode('${k}','${m}')">${m === 'prova' ? 'Prova' : 'Ufficiale'}</button>`).join('')}</div><small>${esc(T(k).app)}</small></div>`).join('')}</div>
            ${note('Il giorno del passaggio alle app ufficiali basta scegliere <b>Ufficiale</b> qui. La scelta vale su questo dispositivo.')}`)
        + card('Soglie dei controlli', 'tune', `<div class="fields">${f('motoreWarnMin', 'Motore fermo: giallo dopo', 'minuti')}${f('motoreErrMin', 'Motore fermo: rosso dopo', 'minuti')}${f('calWarnH', 'Calendari non aggiornati: giallo dopo', 'ore')}${f('calErrH', 'Calendari non aggiornati: rosso dopo', 'ore')}${f('backupWarnD', 'Nessuna copia: giallo dopo', 'giorni')}${f('backupErrD', 'Nessuna copia: rosso dopo', 'giorni')}${f('reqWarnD', 'Richiesta ferma: gialla dopo', 'giorni')}${f('readsWarn', 'Letture Firebase al giorno: giallo sopra', '')}${f('readsErr', 'Letture Firebase al giorno: rosso sopra', '')}</div><div class="row-act"><button class="btn ghost" onclick="resetLimits()">${ico('restart_alt')}Valori iniziali</button></div>`)
        + card('Registro del portale', 'receipt_long', `<p class="muted" style="margin:0 0 10px">Tutto quello che è stato fatto da qui: password, blocchi, nomi liberati.</p><button class="btn" onclick="go('diario')">${ico('receipt_long')}Apri il registro</button>`)
        + card('Installa sul telefono', 'install_mobile', installHelp())
        + card('Portale', 'info', `<dl class="kv"><dt>Versione</dt><dd>${PA_VERSION}</dd><dt>Accesso ricordato</dt><dd>${PA_REMEMBER_DAYS} giorni su questo dispositivo</dd></dl><div class="row-act"><button class="btn danger-ghost" onclick="gateLogout()">${ico('logout')}Esci dal portale</button></div>`);
}
function setMode(k, m) { PA.mode[k] = m; lsSet('pa_mode', PA.mode); audit('App controllata: ' + TEAMS[k].name + ' → ' + m, k); PA.data[k] = null; PA.gh[k] = null; ICS[k] = null; renderNav(); rerender(); refreshAll(true); }
function setLimit(k, v) { const n = parseInt(v, 10); if(n > 0) { PA.limits[k] = n; lsSet('pa_limits', PA.limits); updateBadges(); toast('Soglia salvata'); } }
function resetLimits() { PA.limits = Object.assign({}, PA_DEFAULT_LIMITS); lsSet('pa_limits', {}); rerender(); toast('Soglie riportate ai valori iniziali'); }

// ── installazione sul telefono ──
let paInstallEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); paInstallEvt = e; if(PA.page === 'impostazioni') rerender(); });
async function paInstall() { if(!paInstallEvt) return; paInstallEvt.prompt(); try { await paInstallEvt.userChoice; } catch(e) {} paInstallEvt = null; rerender(); }
function installHelp() {
    if(window.matchMedia && matchMedia('(display-mode: standalone)').matches) return empty('check_circle', 'Il portale è già installato su questo dispositivo.', 'ok');
    if(paInstallEvt) return `<button class="btn primary" onclick="paInstall()">${ico('download')}Installa il portale</button>`;
    return `<ul class="steps"><li><b>iPhone (Safari)</b>: tocca ${ico('ios_share')} Condividi › <b>Aggiungi alla schermata Home</b>.</li><li><b>Android (Chrome)</b>: menu ⋮ › <b>Installa app</b> (o “Aggiungi a schermata Home”).</li></ul>`;
}

// ── avvio ──
function boot() {
    if(PA.booted) return; PA.booted = true;
    const h = (location.hash || '').slice(1).split('/');
    if(h[0] && PAGE_TITLES[h[0]]) PA.page = h[0]; if(h[1] && TEAMS[h[1]]) PA.team = h[1];
    renderNav(); renderPage(); refreshAll(true);
    if('serviceWorker' in navigator) {
        // versione nuova pubblicata: chi torna sul portale lasciato aperto sul telefono la vede da solo, senza chiuderlo
        const had = !!navigator.serviceWorker.controller; let fresh = false;
        const swap = () => { const a = document.activeElement, m = $('#modal'); if(fresh && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) && !(m && m.innerHTML)) { fresh = false; location.reload(); } };
        navigator.serviceWorker.addEventListener('controllerchange', () => { if(had) { fresh = true; swap(); } });
        navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') { swap(); r.update().catch(() => {}); } })).catch(e => console.warn('sw:', e && e.message));
    }
    // aggiornamento automatico leggero ogni 30 minuti, solo con il portale in primo piano
    // (prima: completo ogni 5 minuti = migliaia di letture Firebase all'ora con il portale lasciato aperto)
    const autoRefresh = () => { if(document.visibilityState === 'visible' && !PA.refreshing && Date.now() - (PA.lastRefresh || 0) >= PA_AUTO_REFRESH_MIN * 60000) refreshAll(true, true); };
    setInterval(autoRefresh, 60000);
    document.addEventListener('visibilitychange', autoRefresh);
}
document.addEventListener('DOMContentLoaded', () => { if(gateOk()) { document.documentElement.classList.remove('locked'); boot(); } else setTimeout(() => { const i = $('#gate-pw'); if(i) i.focus(); }, 50); });
