// ═══ IMPOSTAZIONI DELLE APP DEI TURNI (26/12/2026, Mat) ═══════════════════════
// Gli strumenti che stavano in «Area admin» dentro le app: coordinatore, minimi per turno, caselle personalizzate,
// colori, nomi, orari, avvisi, password dell'app, regole ferie. Stesso documento delle app: <ns>settings.
// Si scrive solo in stSave: una transazione che cambia soltanto i campi toccati e lascia una riga nello storico dell'app.
'use strict';
PA.st = {};
const ST_TEAM = {
    aut: { cov: { M: 2, P: 2, N: 1 }, coord: 'MOSCA', what: 'Ambulanze minime per turno',
        ferie: { max: 2, totalMax: 2, totalCodes: ['f', 'v', 'p', 'pn', 'r', 'c', 'm', 'ng', 'nl', 'e', 'l', 's', 'a', 'k'], ferieCodes: ['f', 'v'], blockCodes: [], maxOther: 0, minDays: 3, useCoverage: true, blocked: [], perm: { max: 2, codes: ['p', 'pn', 'r', 'l', 's', 'a'], useCoverage: true } } },
    inf: { cov: { M: 3, P: 3, N: 3 }, coord: '', what: 'Infermieri minimi per turno',
        ferie: { max: 3, totalMax: 3, totalCodes: ['f', 'v', 'p', 'pn', 'r', 'c', 'm', 'ng', 'nl'], ferieCodes: ['f', 'v'], blockCodes: ['p', 'pn'], maxOther: 0, minDays: 3, useCoverage: true, blocked: [], perm: { max: 1, codes: ['p', 'pn', 'r'], useCoverage: true } } }
};
const stCopy = x => JSON.parse(JSON.stringify(x));
const stOf = k => PA.st[arKey(k)];
async function stLoad(k) {
    const key = arKey(k), S = PA.st[key] = { wait: true, d: {} };
    try { const d = await (await cfgDoc(k, 'settings')).get({ source: 'server' }); if(!d.exists) throw new Error('impostazioni non trovate'); S.data = d.data() || {}; }
    catch(e) { S.err = e.code || e.message; }
    S.wait = false; rerender();
}
// la pagina di una squadra, quando le impostazioni sono arrivate
function stPage(fn, readOnly) {
    const k = PA.team, S = stOf(k); if(!S) { stLoad(k); return loading('Leggo le impostazioni…'); }
    if(S.wait) return loading('Leggo le impostazioni…');
    if(S.err) return empty('error', 'Non riesco a leggere: ' + esc(S.err), 'err') + `<div class="toolbar"><button class="btn" onclick="stLoad('${k}')">${ico('refresh')}Riprova</button></div>`;
    return (readOnly ? '' : stWhere(k)) + fn(k, S.data, S);
}
const stWhere = k => `<p class="st-w${acLive(k) ? ' live' : ''}">${ico(acLive(k) ? 'warning' : 'info')}<span>${acLive(k) ? `Quello che salvi qui cambia subito l’app <b>ufficiale</b> degli ${TEAMS[k].name.toLowerCase()}.` : 'Sei sull’app di prova: l’ufficiale non cambia.'}</span></p>`;
// changes = [[campo o percorso, valore], …]; un valore undefined toglie il campo
async function stSave(changes, what, drafts) {
    const k = PA.team, S = stOf(k); if(!S || S.busy) return false; S.busy = true; rerender();
    try {
        const db = await fdb(T(k).fb), ref = await cfgDoc(k, 'settings'), log = await cfgDoc(k, 'log_' + acToday()), F = firebase.firestore;
        const args = changes.flatMap(([p, v]) => [new F.FieldPath(...[].concat(p)), v === undefined ? F.FieldValue.delete() : v]);
        let data; await db.runTransaction(async tx => { const d = await tx.get(ref); if(!d.exists) throw new Error('impostazioni non trovate'); data = d.data(); tx.update(ref, ...args); acLog(tx, log, 'ps' + Date.now().toString(36), what, data.activeYear || new Date().getFullYear()); });
        changes.forEach(([p, v]) => { const P = [].concat(p), last = P.pop(); let o = data; P.forEach(x => { o = o[x] = Object.assign({}, o[x]); }); if(v === undefined) delete o[last]; else o[last] = v; });
        S.data = data; if(PA.data[k]) PA.data[k].settings = data; (drafts || []).forEach(x => delete S.d[x]); if(PA.ac[arKey(k)]) PA.ac[arKey(k)].wait = null;
        audit(what, k); toast('Salvato'); S.busy = false; rerender(); return true;
    } catch(e) { console.error(e); S.busy = false; rerender(); acFail('Non salvato', e); return false; }
}
const stBtn = (js, l, dis) => `<button class="btn primary" ${dis || (stOf(PA.team) || {}).busy ? 'disabled' : ''} onclick="${js}">${ico('save')}${l || 'Salva'}</button>`;
const stDraft = (id, make) => { const D = stOf(PA.team).d; return D[id] = D[id] || make(); };
const stSwitch = (on, js, label) => `<label class="sw"><input type="checkbox" aria-label="${esc(label)}" ${on ? 'checked' : ''} onchange="${js}"><span></span></label>`;
const stOps = (k, d) => { const oc = d.operatorConfig || {}; return [...new Set((oc.baseNames || []).concat((oc.added || []).map(o => String(o && o.name || '').trim().toUpperCase())))].filter(n => n && !(oc.removed || {})[n] && !isShared(n)); };
const stShown = (d, n) => (d.nameOverrides || {})[n] || n;

// ── coordinatore e minimi per turno ──
function page_appimp() {
    return stPage((k, d) => {
        const C = ST_TEAM[k], cur = d.coordinatorName || C.coord, sel = stDraft('coord', () => ({ v: cur })), cov = stDraft('cov', () => Object.assign({}, C.cov, d.coverageMin || {}));
        const names = [...new Set([C.coord, 'COORDINATORE', cur].filter(Boolean).concat(stOps(k, d).map(n => stShown(d, n)).sort((a, b) => a.localeCompare(b, 'it'))))];
        const n = PA.data[k] && cur ? PA.data[k].subs.filter(s => nameKey(s.owner) === nameKey(cur)).length : -1;
        return card('Coordinatore', '', `<p class="muted">Le notifiche delle richieste arrivano ai telefoni di questa persona.</p><div class="ac-f"><label><span>Chi è</span><select class="sel" onchange="stOf('${k}').d.coord.v=this.value;rerender()">${cur ? '' : '<option value="">Scegli</option>'}${names.map(x => `<option value="${esc(x)}" ${x === sel.v ? 'selected' : ''}>${esc(nice(x))}</option>`).join('')}</select></label></div>
                ${n < 0 ? '' : `<p class="${n ? 'muted' : 'err-t'}">${n ? `${esc(nice(cur))} riceve le notifiche su ${plur(n, 'telefono', 'telefoni')}.` : `${esc(nice(cur))} non ha ancora acceso le notifiche sul telefono: le richieste le vede solo aprendo l’app.`}</p>`}
                <div class="row-act">${stBtn('stCoord()', 'Salva', sel.v === cur || !sel.v)}</div>`)
            + card(C.what, '', `<p class="muted">Sotto questi numeri il giorno diventa rosso nell’Area coordinatore. Li usano anche «Crea i turni» e le regole ferie.</p><div class="ac-f">${[['M', 'Mattina'], ['P', 'Pomeriggio'], ['N', 'Notte']].map(([x, l]) => `<label><span>${l}</span><input type="number" inputmode="numeric" min="0" max="15" data-f="cov${x}" value="${esc(cov[x])}" oninput="stOf('${k}').d.cov.${x}=this.value"></label>`).join('')}</div><div class="row-act">${stBtn('stCov()')}</div>`);
    });
}
async function stCoord() { const v = stOf(PA.team).d.coord.v; if(v && await ask('Cambiare coordinatore?', `Le notifiche delle richieste andranno a ${nice(v)}.`, 'Cambia')) stSave([['coordinatorName', v]], 'Impostazioni dal portale: coordinatore ' + nice(v), ['coord']); }
function stCov() { const c = stOf(PA.team).d.cov, v = {}; for(const x of ['M', 'P', 'N']) { const n = Number(c[x]); if(String(c[x]).trim() === '' || !Number.isInteger(n) || n < 0 || n > 15) { toast('Scrivi un numero da 0 a 15 per ogni turno.', true); return; } v[x] = n; } stSave([['coverageMin', v]], `Impostazioni dal portale: minimi per turno ${v.M}/${v.P}/${v.N}`, ['cov']); }

// ── caselle personalizzate ──
const ST_RES = ['M', 'P', 'N', 'S', 'SM', 'R', 'MN', 'M+N', 'MAT', 'POM', 'NOTT', 'RIP', 'SMONTO', 'MATTINA', 'POMERIGGIO', 'NOTTE', 'RIPOSO', 'STR'];
const ST_KIND = { work: 'Turno di lavoro, conta le ore', abs: 'Assenza giustificata', off: 'Solo una scritta, non conta ore' };
const stNewCode = () => ({ code: '', label: '', bg: '#7c3aed', fg: '#ffffff', kind: 'work', from: '08:00', to: '14:00' });
const stCell = c => `<span class="st-cell" style="background:${esc(c.bg || '#64748b')};color:${esc(c.fg || '#ffffff')}!important">${esc(c.label || c.code || 'Anteprima').replace(/\|/g, '<br>')}${c.kind === 'work' && c.from && c.to ? `<small>${esc(c.from)}-${esc(c.to)}</small>` : ''}</span>`;
function page_codici() {
    return stPage((k, d) => {
        const M = d.customCodes || {}, keys = Object.keys(M).sort(), c = stDraft('code', stNewCode), set = f => `oninput="stOf('${k}').d.code.${f}=this.value;rerender()"`;
        return card('Caselle che ci sono', '', keys.length ? keys.map(x => `<div class="rowi">${stCell(Object.assign({ code: x }, M[x]))}<div><b>${esc(x)}</b><small>${esc(ST_KIND[M[x].kind] || ST_KIND.off)}</small></div><button class="btn sm" onclick="stCodeEdit(${jsq(x)})">Modifica</button><button class="btn sm danger-ghost" onclick="stCodeDel(${jsq(x)})">Elimina</button></div>`).join('') : empty('dashboard_customize', 'Nessuna casella personalizzata.'))
            + card(c.old ? 'Modifica ' + esc(c.old) : 'Nuova casella', '', `<div class="ac-f" id="st-code"><label><span>Sigla</span><input data-f="cc-code" size="7" maxlength="6" autocapitalize="characters" value="${esc(c.code)}" ${c.old ? 'disabled' : ''} oninput="stOf('${k}').d.code.code=this.value.toUpperCase();rerender()"></label><label><span>Testo nella casella</span><input data-f="cc-label" maxlength="30" value="${esc(c.label)}" ${set('label')}></label>
                <label><span>Tipo</span><select class="sel" onchange="stOf('${k}').d.code.kind=this.value;rerender()">${Object.entries(ST_KIND).map(([v, l]) => `<option value="${v}" ${c.kind === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
                ${c.kind === 'work' ? `<label><span>Dalle</span><input type="time" value="${esc(c.from)}" onchange="stOf('${k}').d.code.from=this.value;rerender()"></label><label><span>Alle</span><input type="time" value="${esc(c.to)}" onchange="stOf('${k}').d.code.to=this.value;rerender()"></label>` : ''}
                <label><span>Sfondo</span><input type="color" value="${esc(c.bg)}" onchange="stOf('${k}').d.code.bg=this.value;rerender()"></label><label><span>Colore del testo</span><input type="color" value="${esc(c.fg)}" onchange="stOf('${k}').d.code.fg=this.value;rerender()"></label><div><span>Come si vede</span>${stCell(c)}</div></div>
                <div class="row-act">${stBtn('stCodeSave()', 'Salva casella')}${c.old || c.code ? `<button class="btn ghost" onclick="delete stOf('${k}').d.code;rerender()">Annulla</button>` : ''}</div>`)
            + note('La casella nuova compare nella ruota di «Modifica turni» dell’Area coordinatore. Nel testo la barra verticale | manda a capo.');
    });
}
function stCodeEdit(x) { const S = stOf(PA.team); S.d.code = Object.assign(stNewCode(), S.data.customCodes[x], { code: x, old: x }); rerender(); const e = $('#st-code'); if(e) e.scrollIntoView({ block: 'center' }); }
function stCodeSave() {
    const c = stOf(PA.team).d.code, code = c.code.trim(); if(!/^[A-Z0-9+.]{1,6}$/.test(code)) { toast('La sigla va da 1 a 6 lettere o numeri.', true); return; }
    if(ST_RES.includes(code)) { toast(`La sigla ${code} è già di un turno normale.`, true); return; } if(!c.old && (stOf(PA.team).data.customCodes || {})[code]) { toast(`La casella ${code} c’è già: usa Modifica.`, true); return; }
    if(c.kind === 'work' && (!c.from || !c.to)) { toast('Scrivi l’orario del turno.', true); return; }
    const v = { label: c.label.trim() || code, bg: c.bg, fg: c.fg, kind: c.kind }; if(c.kind === 'work') { v.from = c.from; v.to = c.to; }
    stSave([[['customCodes', code], v]], 'Casella personalizzata salvata dal portale: ' + code, ['code']);
}
async function stCodeDel(x) { if(await ask(`Eliminare la casella ${x}?`, 'Dove è già scritta nel calendario resta la sigla, ma senza colore e senza ore.', 'Elimina', true)) stSave([[['customCodes', x], undefined]], 'Casella personalizzata eliminata dal portale: ' + x, ['code']); }

// ── colori, nomi mostrati, orari ──
const ST_COL = [['--primary', 'Colore dell’app', '#1d4ed8'], ['--c-M', 'Mattina', '#c3d9fb'], ['--c-P', 'Pomeriggio', '#e3eeff'], ['--c-N', 'Notte', '#4a76c4'], ['--c-R', 'Riposo', '#ffffff'], ['--c-SM', 'Smonto', '#9dbbe8'], ['--bg-ferie', 'Ferie residue', '#f97316'], ['--bg-rec', 'Recupero', '#be185d'],
    ['--bg-cong', 'Congedo ordinario', '#facc15'], ['--bg-mal', 'Malattia', '#dc2626'], ['--bg-nl', 'Festivo non lavorato', '#cceef2'], ['--bg-perm', 'Permesso', '#22c55e'], ['--bg-ng', 'Festivo non goduto', '#009fd6'], ['--bg-stu', 'Permesso studio', '#ffffff'], ['--bg-pn', 'Permesso notte', '#166534'], ['--bg-coord', 'Coordinatore', '#ffffff']];
const ST_ORE = [['SCHEDULE', 'M', 'Mattina', '06:30 - 13:15'], ['SCHEDULE', 'P', 'Pomeriggio', '12:45 - 20:10'], ['SCHEDULE', 'N', 'Notte', '19:45 - 00:00'], ['SCHEDULE', 'SM', 'Smonto', '00:00 - 07:20'], ['SCHEDULE_DIURNI', 'm', 'Mattina diurnisti', '06:30 - 13:42'], ['SCHEDULE_DIURNI', 'p', 'Pomeriggio diurnisti', '13:15 - 20:27']];
const stHex = v => /^#[0-9a-f]{6}/i.test(v || '') ? v.slice(0, 7).toLowerCase() : '#000000';
function page_aspetto() {
    return stPage((k, d) => {
        const col = stDraft('col', () => Object.assign({}, d.colors || {})), nm = stDraft('nomi', () => Object.assign({}, d.nameOverrides || {})), so = d.scheduleOverride || {}, ore = stDraft('ore', () => Object.fromEntries(ST_ORE.map(([g, x, , v]) => [x, (so[g] || {})[x] || v])));
        return card('Colori dell’app', '', `<div class="st-cols">${ST_COL.map(([v, l, def]) => `<label><input type="color" value="${stHex(col[v] || def)}" onchange="stOf('${k}').d.col['${v}']=this.value;rerender()"><span>${l}${col[v] && stHex(col[v]) !== def ? '<small>cambiato</small>' : ''}</span></label>`).join('')}</div><div class="row-act">${stBtn('stCol()', 'Salva i colori')}<button class="btn" onclick="stColReset()">Torna ai colori di partenza</button></div>`)
            + card('Nomi mostrati', '', `<p class="muted">Come si legge ogni nome nell’app. Vuoto = resta il nome di sempre.</p><div class="ac-f st-n">${stOps(k, d).sort((a, b) => a.localeCompare(b, 'it')).map(n => `<label><span>${esc(nice(n))}</span><input data-f="nm-${esc(n)}" maxlength="30" placeholder="${esc(n)}" value="${esc(nm[n] || '')}" oninput="stOf('${k}').d.nomi[${jsq(n)}]=this.value"></label>`).join('')}</div><div class="row-act">${stBtn('stNomi()', 'Salva i nomi')}</div>`)
            + card('Orari scritti nei turni', '', `<div class="ac-f">${ST_ORE.map(([, x, l]) => `<label><span>${l}</span><input data-f="or-${x}" size="14" value="${esc(ore[x])}" oninput="stOf('${k}').d.ore['${x}']=this.value"></label>`).join('')}</div><div class="row-act">${stBtn('stOre()', 'Salva gli orari')}</div>`)
            + note('I colori cambiati valgono per tutti, anche con il tema scuro. Gli orari dei diurnisti dall’ottobre 2026 in poi sono fissati dentro l’app per data: quelli scritti qui valgono solo per i giorni prima.');
    });
}
function stCol() { const c = stOf(PA.team).d.col, old = stOf(PA.team).data.colors || {}, v = {}; ST_COL.forEach(([x, , def]) => { if(c[x] && (stHex(c[x]) !== def || old[x])) v[x] = stHex(c[x]); }); stSave([['colors', v]], 'Colori dell’app cambiati dal portale', ['col']); }
async function stColReset() { if(await ask('Tornare ai colori di partenza?', 'Chi ha già l’app aperta li vede alla prossima apertura.', 'Torna ai colori di partenza')) stSave([['colors', {}]], 'Colori dell’app riportati a quelli di partenza dal portale', ['col']); }
function stNomi() {
    const S = stOf(PA.team), ops = stOps(PA.team, S.data), now = S.data.nameOverrides || {}, ch = []; const shown = {};
    for(const n of ops) { const v = String(S.d.nomi[n] || '').trim(), w = v && v !== n ? v : '', key = nameKey(w || n); if(shown[key]) { toast(`Due persone avrebbero lo stesso nome: ${nice(w || n)}.`, true); return; } shown[key] = 1; if(w !== (now[n] || '')) ch.push([['nameOverrides', n], w || undefined]); }
    if(!ch.length) { toast('Nessun nome cambiato.'); return; } stSave(ch, 'Nomi mostrati cambiati dal portale', ['nomi']);
}
function stOre() {
    const o = stOf(PA.team).d.ore, v = { SCHEDULE: {}, SCHEDULE_DIURNI: {} };
    for(const [g, x, l] of ST_ORE) { const m = /^\s*([01]?\d|2[0-3])[:.]([0-5]\d)\s*[-–]\s*([01]?\d|2[0-4])[:.]([0-5]\d)\s*$/.exec(o[x]); if(!m) { toast(`${l}: scrivi l’orario così: 06:30 - 13:15`, true); return; } v[g][x] = `${m[1].padStart(2, '0')}:${m[2]} - ${m[3].padStart(2, '0')}:${m[4]}`; }
    v.SCHEDULE.S = v.SCHEDULE.SM; stSave([['scheduleOverride', v]], 'Orari dei turni cambiati dal portale', ['ore']);
}

// ── avvisi all'apertura e password dell'app ──
const ST_AVI = [['campaign', 'Annuncio'], ['info', 'Informazione'], ['celebration', 'Festa'], ['build', 'Lavori'], ['warning', 'Attenzione'], ['event', 'Data'], ['update', 'Aggiornamento'], ['favorite', 'Cuore']];
function page_appavvisi() {
    return stPage((k, d) => {
        const L = stDraft('avvisi', () => stCopy(Array.isArray(d.announcements) ? d.announcements : [])), g = d.appGate || {}, on = !!(g.on && g.hash), p = stDraft('gate', () => ({ v: '', show: false })), at = `stOf('${k}').d.avvisi`;
        return card('Avvisi all’apertura dell’app', '', (L.length ? L.map((a, i) => `<div class="st-av"><div class="ac-f"><label><span>Titolo</span><input data-f="av-t${i}" maxlength="80" value="${esc(a.title || '')}" oninput="${at}[${i}].title=this.value"></label><label><span>Icona</span><select class="sel" onchange="${at}[${i}].icon=this.value">${ST_AVI.map(([v, l]) => `<option value="${v}" ${a.icon === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div><label class="st-ta"><span>Testo</span><textarea data-f="av-x${i}" rows="3" oninput="${at}[${i}].text=this.value">${esc(a.text || '')}</textarea></label><div class="row-act"><label class="chkbox"><input type="checkbox" ${a.active !== false ? 'checked' : ''} onchange="${at}[${i}].active=this.checked"> Si vede nell’app</label><button class="btn sm danger-ghost" onclick="${at}.splice(${i},1);rerender()">Togli</button></div></div>`).join('') : empty('notifications_none', 'Nessun avviso.'))
                + `<div class="row-act"><button class="btn" onclick="${at}.push({id:'ann_'+Date.now(),icon:'campaign',title:'',text:'',active:true});rerender()">${ico('add')}Aggiungi un avviso</button>${stBtn('stAvvisi()', 'Salva gli avvisi')}</div>`)
            + card('Password per aprire l’app', '', `<p class="muted"><b>${on ? 'Accesa' : g.hash ? 'Spenta' : 'Nessuna password'}</b>${g.at ? `, scelta il ${when(ms(g.at))}` : ''}.${g.pw ? ` Password: <b>${p.show ? esc(g.pw) : '••••'}</b> <button class="lnk" onclick="stOf('${k}').d.gate.show=${!p.show};rerender()">${p.show ? 'nascondi' : 'mostra'}</button>` : ''}</p>
                <p class="err-t">Adesso le app non la chiedono: la schermata della password è spenta dentro il codice dal 18 novembre. Quello che scegli qui resta pronto per quando la vorrai riaccendere.</p>
                <div class="ac-f"><label><span>${g.hash ? 'Nuova password' : 'Scegli la password'}</span><input data-f="gate" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(p.v)}" oninput="stOf('${k}').d.gate.v=this.value"></label></div><div class="row-act">${stBtn('stGate()')}${g.hash ? `<button class="btn" onclick="stGateOn(${!on})">${on ? 'Spegni' : 'Riaccendi la stessa'}</button>` : ''}</div>`);
    });
}
function stAvvisi() { const L = stOf(PA.team).d.avvisi.map(a => Object.assign({}, a, { title: (a.title || '').trim(), text: (a.text || '').trim() })).filter(a => a.title || a.text); stSave([['announcements', L]], 'Avvisi all’apertura cambiati dal portale', ['avvisi']); }
async function stGate() { const S = stOf(PA.team), pw = S.d.gate.v.trim(); if(pw.length < 4) { toast('Almeno 4 caratteri.', true); return; } stSave([['appGate', { on: true, hash: await sha256('turni118|' + pw.toLowerCase()), pw, ver: ((S.data.appGate || {}).ver || 0) + 1, by: acWho(), at: new Date().toISOString() }]], 'Password per aprire l’app cambiata dal portale', ['gate']); }
function stGateOn(on) { stSave([[['appGate', 'on'], on], [['appGate', 'at'], new Date().toISOString()], [['appGate', 'by'], acWho()]], `Password per aprire l’app ${on ? 'riaccesa' : 'spenta'} dal portale`, ['gate']); }

// ── scherzo (solo app autisti: gli infermieri non ce l'hanno) ──
PA.prank = {};
async function prankLoad() { const key = arKey('aut'), P = PA.prank[key] = { wait: true }; try { const d = await (await cfgDoc('aut', 'prank')).get(); P.m = d.exists ? (d.data() || {}).modes || {} : {}; } catch(e) { P.err = e.code || e.message; } P.wait = false; if(PA.page === 'scherzo') rerender(); }
async function prankSet(n, v) {
    const P = PA.prank[arKey('aut')]; try { await (await cfgDoc('aut', 'prank')).set({ modes: { [n]: v } }, { merge: true }); P.m[n] = v; audit(`Scherzo: ${nice(n)} → ${{ off: 'spento', kid: 'giocoso', demon: 'demoniaco' }[v]}`, 'aut'); toast('Scherzo aggiornato'); } catch(e) { toast('Non salvato: ' + (e.code || e.message), true); } rerender();
}
function page_scherzo() {
    const P = PA.prank[arKey('aut')], S = stOf('aut'); if(!P) prankLoad(); if(!S) stLoad('aut'); if(!P || P.wait || !S || S.wait) return loading(); if(P.err || S.err) return empty('error', 'Non riesco a leggere: ' + esc(P.err || S.err), 'err');
    return stWhere('aut') + card('Scherzo agli autisti', '', stOps('aut', S.data).sort().map(n => `<div class="rowi st-pr"><div><b>${esc(nice(stShown(S.data, n)))}</b></div>${segBtns(P.m[n] || 'off', [['off', 'Spento'], ['kid', 'Giocoso'], ['demon', 'Demoniaco']], `prankSet(${jsq(n)},$)`)}</div>`).join('')) + note('A chi è acceso l’app mostra una scritta in alto e disegni che scoppiano a ogni tocco. Gli infermieri non hanno questo scherzo nella loro app.');
}

// ── regole ferie ──
const ST_ABS = ['f', 'v', 'p', 'pn', 'r', 'c', 'm', 'ng', 'nl', 'e', 'l', 's', 'a', 'k', 'gr'];
const stFerie = (k, d) => { const D = ST_TEAM[k].ferie, r = d.ferieRules || {}; return stCopy(Object.assign({}, D, r, { perm: Object.assign({}, D.perm, r.perm || {}), blocked: Array.isArray(r.blocked) ? r.blocked : [], totalMax: r.totalMax || D.totalMax, totalCodes: r.totalCodes || D.totalCodes })); };
// esito di un giorno, stesso conto delle app (ferieDay e permDay in js/05-regole-opzioni.js, senza sapere chi guarda)
function stFerieDay(R, cov, row, ops, iso) {
    const c = { M: 0, P: 0, N: 0 }; let fer = 0, oth = 0, tot = 0, perm = 0;
    ops.forEach(n => { const x = row[n], s = AutoMotore.subOf(x); if(MOD_SUB[s]) { if(R.totalCodes.includes(s)) tot++; if(R.ferieCodes.includes(s)) fer++; else if(R.blockCodes.includes(s)) oth++; if(R.perm.codes.includes(s)) perm++; return; }
        const v = AutoMotore.rawOf(x); if(/^(M|m|M\+N|MN)$/.test(v)) c.M++; if(/^(P|p)$/.test(v)) c.P++; if(/^(N|M\+N|MN)$/.test(v)) c.N++; });
    const bl = R.blocked.some(b => b.from && b.from <= iso && iso <= (b.to || b.from)), any = c.M + c.P + c.N > 0, low = any && ['M', 'P', 'N'].some(x => c[x] < cov[x]), tight = any && ['M', 'P', 'N'].some(x => c[x] === +cov[x]), free = Math.min(R.max - fer, R.totalMax - tot);
    return { f: bl || free <= 0 || oth > R.maxOther || (R.useCoverage && low) ? 'no' : free <= 1 ? 'last' : 'ok', p: bl || perm >= R.perm.max || tot >= R.totalMax || (R.perm.useCoverage && low) ? 'no' : (R.perm.max > 1 && perm === R.perm.max - 1) || tot === R.totalMax - 1 || (R.perm.useCoverage && tight) ? 'last' : 'ok' };
}
const stRange = b => acNice(b.from) + (b.to && b.to !== b.from ? ' – ' + acNice(b.to) : '');
function page_ferie() {
    return stPage((k, d) => {
        const R = stDraft('ferie', () => stFerie(k, d)), cov = Object.assign({}, ST_TEAM[k].cov, d.coverageMin || {}), A = acOf(k), at = `stOf('${k}').d.ferie`, dirty = JSON.stringify(R) !== JSON.stringify(stFerie(k, d));
        if(!A.wait && !A.err) acLoad(k).then(() => { if(PA.page === 'ferie') rerender(); });
        const num = (p, l, a, b) => `<label><span>${l}</span><input type="number" inputmode="numeric" min="${a}" max="${b}" value="${p.split('.').reduce((o, x) => o[x], R)}" onchange="${at}.${p}=Math.max(${a},Math.min(${b},parseInt(this.value,10)||0));rerender()"></label>`;
        const chk = (p, list) => `<div class="st-chk">${list.map(c => `<label class="chkbox"><input type="checkbox" ${p.split('.').reduce((o, x) => o[x], R).includes(c) ? 'checked' : ''} onchange="stTog('${p}','${c}',this.checked)"> ${MOD_SUB[c]}</label>`).join('')}</div>`;
        const sw = (p, l, s) => `<div class="rowi"><div><b>${l}</b><small>${s}</small></div>${stSwitch(p.split('.').reduce((o, x) => o[x], R), `${at}.${p}=this.checked;rerender()`, l)}</div>`;
        let prev = loading('Leggo i turni…');
        if(A.err) prev = empty('error', 'Non riesco a leggere i turni: ' + esc(A.err), 'err');
        else if(A.S && !A.loading) { const t = acToday(), n = { f: { ok: 0, last: 0, no: 0 }, p: { ok: 0, last: 0, no: 0 } }, ops = A.S.ops.map(o => o.id).filter(x => !isShared(x)); for(let i = 0, x = t; i <= 90; i++, x = AutoMotore.addDays(x, 1)) { const r = stFerieDay(R, cov, A.S.cells[x] || {}, ops, x); n.f[r.f]++; n.p[r.p]++; }
            const row = (l, x, m) => `<p class="sub-h">${l}</p><div class="kpis">${kpi('', x.ok, 'giorni consigliati', '', 'ok')}${kpi('', x.last, m, '', 'warn')}${kpi('', x.no, 'sconsigliati', '', 'err')}</div>`; prev = row('Ferie', n.f, 'con un solo posto') + row('Permessi e recuperi', n.p, 'al limite'); }
        return card('Quanti assenti insieme', '', `<div class="ac-f">${num('totalMax', 'Assenti in tutto', 1, 15)}${num('max', 'In ferie', 1, 15)}${num('perm.max', 'In permesso o recupero', 1, 10)}${num('minDays', 'Ferie consigliate di almeno (giorni)', 1, 31)}</div>${sw('useCoverage', 'Ferie: rispetta i minimi per turno', `Sconsiglia i giorni già sotto ${cov.M} / ${cov.P} / ${cov.N}`)}${sw('perm.useCoverage', 'Permessi: rispetta i minimi per turno', 'Sconsiglia il giorno se il turno resterebbe scoperto')}`)
            + card('Periodi bloccati', '', (R.blocked.length ? R.blocked.map((b, i) => `<div class="rowi"><div><b>${stRange(b)}</b><small>${esc(b.note || 'senza motivo')}</small></div><button class="btn sm danger-ghost" onclick="${at}.blocked.splice(${i},1);rerender()">Togli</button></div>`).join('') : '<p class="muted">Nessun periodo bloccato.</p>') + `<div class="ac-f"><label><span>Dal</span><input type="date" id="fb-a"></label><label><span>Al</span><input type="date" id="fb-b"></label><label><span>Motivo</span><input id="fb-n" maxlength="80"></label></div><div class="row-act"><button class="btn" onclick="stBlock()">${ico('add')}Aggiungi periodo</button></div>`)
            + `<details class="fold" ${stOf(k).d.more ? 'open' : ''} ontoggle="stOf('${k}').d.more=this.open"><summary>Quali assenze contano</summary><p class="sub-h">Nel totale degli assenti</p>${chk('totalCodes', ST_ABS)}<p class="sub-h">Come ferie</p>${chk('ferieCodes', ['f', 'v'])}<p class="sub-h">Come permesso di un giorno</p>${chk('perm.codes', ['p', 'pn', 'r', 'c', 'l', 's', 'a'])}<p class="sub-h">Se ci sono già, sconsigliano le ferie</p>${chk('blockCodes', ['p', 'pn', 'r', 'm', 'c', 'l', 's', 'a', 'e', 'k', 'ng', 'nl'])}<div class="ac-f">${num('maxOther', 'Quante se ne tollerano', 0, 10)}</div></details>`
            + card('I prossimi 90 giorni con queste regole', '', prev)
            + `<section class="card ac-go"><div><b>${dirty ? 'Ci sono modifiche da salvare' : 'Regole salvate'}</b><small>Cambiano i giorni verdi, gialli e rossi che vedono gli operatori.</small></div>${dirty ? `<button class="btn ghost" onclick="delete stOf('${k}').d.ferie;rerender()">Annulla</button>` : ''}${stBtn('stFerieSave()', 'Salva le regole', !dirty)}</section>`;
    });
}
function stTog(p, c, on) { const R = stOf(PA.team).d.ferie, P = p.split('.'), l = P.pop(), o = P.reduce((a, x) => a[x], R); o[l] = o[l].filter(x => x !== c).concat(on ? [c] : []); rerender(); }
function stBlock() { let a = $('#fb-a').value, b = $('#fb-b').value || a; if(!a) { toast('Scegli almeno il primo giorno.', true); return; } if(b < a) [a, b] = [b, a]; const R = stOf(PA.team).d.ferie; R.blocked.push({ from: a, to: b, note: $('#fb-n').value.trim() }); R.blocked.sort((x, y) => x.from.localeCompare(y.from)); rerender(); }
function stFerieSave() { const R = stOf(PA.team).d.ferie; if(!R.ferieCodes.length || !R.totalCodes.length || !R.perm.codes.length) { toast('In ogni elenco delle assenze serve almeno una spunta.', true); return; } stSave([['ferieRules', R]], 'Regole ferie e permessi cambiate dal portale', ['ferie']); }
