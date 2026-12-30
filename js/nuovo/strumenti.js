// ═══ ALTRI STRUMENTI ARRIVATI DALLE APP DEI TURNI (26/12/2026, Mat) ═════════════
// Cambi e cessioni automatici, limite dei dispositivi, chi non lavora più, ferie desiderate, chi lavora con chi.
'use strict';

// ── cambi e cessioni: come auToggle delle app. Prima si fissano come «già passate» quelle che adesso sono nei turni,
// così accendere o spegnere vale solo per le richieste nuove. Tutto in una transazione ──
const AU_SINCE = { cambio_turno: '2026-12-03T20:40:00.000Z', cambio_riposo: '2026-12-03T20:40:00.000Z' };
const auPortal = id => !!id && id.length >= 15 && !/^(excel|mi-offro|coord)/.test(id);
function auFreeze(t, cfg, done, seen, now) {
    const x = (cfg.tipi || {})[t], set = x && typeof x.on === 'boolean', on = set ? x.on : !!AU_DEF_ON[t], since = (x && x.since) || (!set && AU_SINCE[t]) || '', out = {};
    if(on) seen.forEach(([id, at]) => { const ts = typeof at === 'string' ? at : ms(at) ? new Date(ms(at)).toISOString() : ''; if(auPortal(id) && !done[id] && (!since || !ts || ts >= since)) out[id] = { how: 'auto', frozen: true, at: now, by: 'prima delle Automatiche', type: t, what: AU_LBL[t][0], name: '', period: '' }; });
    return out;
}
const auSetAbs = auSet;
auSet = async function(t, on) {
    if(AU_LBL[t][1] !== 'rep') return auSetAbs(t, on);
    const k = PA.team, key = bbKey(), now = new Date().toISOString();
    if(!(await ask(`${AU_LBL[t][0]}: ${on ? 'passa da sola?' : 'la inserisce il coordinatore?'}`, `Vale per le richieste che arrivano da adesso. Quelle già nei turni restano come sono.${acLive(k) ? ' Cambia l’app ufficiale.' : ''}`, on ? 'Accendi' : 'Spegni'))) { rerender(); return; }
    try {
        const db = await fdb(T(k).fb), ref = await cfgDoc(k, 'automazioni'), dref = await cfgDoc(k, 'automazioni_fatte'); let seen = [];
        if(t === 'copertura_reperibilita') { if(k === 'aut') (await db.collection('reperibilita_overrides').get({ source: 'server' })).forEach(d => { const x = d.data() || {}; if(x.date && x.slotIndex !== undefined && x.slotIndex !== null) seen.push([x.requestId, x.updatedAt]); });
            else { const d = await (await cpRepDoc(k)).get({ source: 'server' }); seen = Object.values((d.exists && d.data().cessioni) || {}).filter(x => x && x.date).map(x => [x.requestId, x.updatedAt]); } }
        else if(k === 'aut') (await db.collection('turno_overrides').get({ source: 'server' })).forEach(d => { const x = d.data() || {}; if(x.date && x.driverA && (x.kind || 'cambio_turno') === t) seen.push([x.requestId, x.updatedAt]); });
        const by = 'Portale Admin'; let n = 0;
        await db.runTransaction(async tx => { const [a, b] = await Promise.all([tx.get(ref), tx.get(dref)]), fr = auFreeze(t, a.exists ? a.data() : {}, (b.exists && b.data().r) || {}, seen, now); n = Object.keys(fr).length; if(n) tx.set(dref, { r: fr }, { merge: true }); tx.set(ref, { tipi: { [t]: { on: !!on, since: now, by } }, updatedAt: now }, { merge: true }); });
        const D = PA.bb[key]; if(D && !D.err) { D.au = Object.assign({}, D.au); D.au.tipi = Object.assign({}, D.au.tipi, { [t]: { on: !!on, since: now, by } }); }
        audit(`${AU_LBL[t][0]}: ${on ? 'passa da sola' : 'la inserisce il coordinatore'}${n ? ` (${n} già nei turni lasciate)` : ''}`, k); toast(on ? 'Da ora passa da sola.' : 'Da ora la inserisce il coordinatore.');
    } catch(e) { acFail('Non salvato', e); }
    rerender();
};

// ── limite dei dispositivi e chi non lavora più ──
const devCfg = () => { const c = (PA.acct && PA.acct.devLimit) || {}; return { on: c.on !== false, max: Math.max(1, Math.min(9, parseInt(c.max, 10) || 2)), self: c.self !== false }; };
async function devSet(p) {
    const c = Object.assign(devCfg(), p);
    try { await (await fdb(ACCT.fb)).collection(ACCT.col).doc(ACCT.doc).update(new firebase.firestore.FieldPath(ACCT.field, 'devLimit'), c); PA.acct.devLimit = c; audit(`Limite dispositivi: ${c.on ? 'al massimo ' + c.max : 'spento'}${c.on ? c.self ? ', scollega da solo' : ', scollega solo il portale' : ''}`); toast('Salvato'); }
    catch(e) { toast('Non salvato: ' + (e.code || e.message), true); } rerender();
}
async function devKick(t, n, id, dev) {
    if(!(await ask('Scollegare questo dispositivo?', `${dev} esce dall’account di ${nice(n)} alla prossima apertura. Per rientrare da lì servirà la sua password. Funziona nelle app di prova: le ufficiali non hanno ancora questo controllo.`, 'Scollega', true))) return;
    const at = new Date().toISOString(); try { await (await fdb(ACCT.fb)).collection(ACCT.col).doc(ACCT.doc).update(new firebase.firestore.FieldPath(ACCT.field, t, n, 'out', id), at); const r = Object.assign({}, acctRec(t, n)); r.out = Object.assign({}, r.out, { [id]: at }); (PA.acct[t] = PA.acct[t] || {})[n] = r; audit(`${n}: scollegato ${dev}`, t); toast('Dispositivo scollegato'); } catch(e) { toast('Non salvato: ' + (e.code || e.message), true); } rerender();
}
// «blocked» lo capiscono tutte le app, «left» (sparisce dall'elenco dei nomi) per ora solo le prove
async function leftSet(t, n, on) {
    if(on ? await ask(`${nice(n)} non lavora più?`, 'Esce subito da tutti i telefoni, familiari compresi, e non può più entrare. I turni passati restano. Puoi riattivarlo quando vuoi.', 'Togli dall’accesso', true) : await ask(`Riattivare ${nice(n)}?`, 'Può di nuovo entrare con la sua password.', 'Riattiva')) acctSave(t, n, on ? { left: { at: new Date().toISOString(), by: 'Portale Admin' }, blocked: true } : { left: null, blocked: null }, on ? n + ': non lavora più, tolto dall’accesso' : n + ' riattivato');
}
const leftBtn = (t, n, r) => ACCT_PH_FREE.includes(n) ? '' : r.left ? `<button class="btn sm" onclick="leftSet('${t}',${jsq(n)},false)">Riattiva</button>` : `<button class="btn sm danger-ghost" onclick="leftSet('${t}',${jsq(n)},true)">Non lavora più</button>`;
// come acctDevsOf delle app: il limite vale per ogni app (e per ogni indirizzo: prova e ufficiale), dispositivi usati negli ultimi 60 giorni
const DEV_DAYS = 60;
function devOver(t, n, max) {
    const out = acctRec(t, n).out || {}, l = ((PA.acctDevs || {})[t + '|' + n] || []).filter(d => !out[d.uid] && d.at && Date.now() - d.at <= DEV_DAYS * 864e5), c = {}, id = d => d.app + '|' + d.site;
    l.forEach(d => (c[id(d)] = c[id(d)] || new Set()).add(devKind(d))); return l.filter(d => c[id(d)].size > max);
}
function page_limite() {
    if(!PA.acct) return PA.refreshing ? loading() : empty('cloud_off', 'Non riesco a leggere gli account.', 'err');
    const c = devCfg(), over = [], left = []; ['aut', 'inf'].forEach(t => acctNames(t).forEach(n => { const r = acctRec(t, n); if(r.left) left.push({ t, n, r }); else if(!ACCT_PH_FREE.includes(n)) { const l = devOver(t, n, c.max); if(l.length) over.push({ t, n, l }); } }));
    return card('Limite dei dispositivi', '', `<div class="rowi"><div><b>${c.on ? `Al massimo ${plur(c.max, 'dispositivo', 'dispositivi')} a persona` : 'Nessun limite'}</b><small>Non vale per gli accessi condivisi, il coordinatore e i familiari.</small></div>${stSwitch(c.on, 'devSet({on:this.checked})', 'Limite dei dispositivi')}</div>${c.on ? `<div class="rowi st-pr"><div><b>Quanti</b></div>${segBtns(c.max, [[1, '1'], [2, '2'], [3, '3'], [4, '4']], 'devSet({max:$})')}</div>
            <div class="rowi"><div><b>Chi lo supera scollega da solo uno dei suoi</b><small>${c.self ? 'Se cambia telefono fa tutto da sé.' : 'Non entra finché non ne scolleghi uno tu.'}</small></div>${stSwitch(c.self, 'devSet({self:this.checked})', 'Scollega da solo')}</div>` : ''}<p class="err-t">Per ora il limite lo rispettano solo le app di prova, che contano ogni accesso: anche una reinstallazione.</p>`)
        + card(`Con più di ${plur(c.max, 'dispositivo', 'dispositivi')} nella stessa app <span class="cnt">${over.length}</span>`, '', over.length ? over.map(x => `<div class="day">${who(x.t, x.n)} ${teamTag(x.t)}</div>` + devRows(x.t, x.n, x.l)).join('') : empty('verified_user', 'Nessuno.', 'ok'))
        + card(`Non lavorano più <span class="cnt">${left.length}</span>`, '', left.length ? left.map(x => `<div class="rowi"><div><b>${esc(nice(x.n))}</b> ${teamTag(x.t)}<small>${x.r.left.at ? 'dal ' + when(ms(x.r.left.at)) : ''}</small></div><button class="btn sm" onclick="leftSet('${x.t}',${jsq(x.n)},false)">Riattiva</button></div>`).join('') : '<p class="muted">Nessuno. Si toglie una persona dalla sua scheda, in Password.</p>')
        + note(`Contano i dispositivi usati negli ultimi ${DEV_DAYS} giorni, in ogni app per conto suo. Più accessi dello stesso tipo (per esempio iPhone) contano come uno solo.`);
}
const devRow = (t, n, d) => `<div class="rowi">${ico('smartphone')}<div><b>${esc(d.dev)}</b><small>app ${esc(TEAMS[d.app] ? TEAMS[d.app].name.toLowerCase() : d.app || '')} ${/PROVA/i.test(d.site || '') ? 'di prova ' : ''}· visto ${ago(d.at)}</small></div><button class="btn sm danger-ghost" onclick="devKick('${t}',${jsq(n)},${jsq(d.uid)},${jsq(d.dev)})">Scollega</button></div>`;

// un telefono per riga; gli altri accessi dello stesso tipo (app reinstallata, altro browser, altra app) chiusi sotto
const devRows = (t, n, l) => devGroups(l).map(g => devRow(t, n, g) + (g.all.length > 1 ? `<details class="fold"><summary>${plur(g.all.length - 1, 'altro accesso', 'altri accessi')} da ${esc(devKind(g))}</summary>${g.all.slice(1).map(d => devRow(t, n, d)).join('')}</details>` : '')).join('');

// ── ferie desiderate: chi ha scritto e quanto (sola lettura) ──
PA.des = {}; PA.desY = new Date().getFullYear() + (new Date().getMonth() >= 8 ? 1 : 0);
async function desLoad(k, y) {
    const id = arKey(k) + y, D = PA.des[id] = { wait: true };
    try { const inf = k === 'inf', pre = T(k).ns + (inf ? '' : 'des_') + y + '_', FP = firebase.firestore.FieldPath.documentId(), q = await (await fdb(T(k).fb)).collection(inf ? 'infermieri26_desiderate' : 'admin_config').where(FP, '>=', pre).where(FP, '<', pre + '\uf8ff').get(); D.l = q.docs.map(d => d.data() || {}).filter(x => x.name && +x.year === y); }
    catch(e) { D.err = e.code || e.message; } D.wait = false; if(PA.page === 'desiderate') rerender();
}
// come desCount delle app: ogni quinto giorno di fila è riposo, i festivi non scalano le ferie
function desCount(days, y) {
    let run = 0; const c = { f: 0, s: 0, p: 0 }; for(let x = y + '-01-01'; x.slice(0, 4) === String(y); x = AutoMotore.addDays(x, 1)) { const v = days[x.slice(5)]; if(v === 'F' || v === 'S') { run++; if(run % 5 && !AutoMotore.isHol(x)) c[v.toLowerCase()]++; } else if(v === 'P') c.p++; else run = 0; } return c;
}
function page_desiderate() {
    return stPage((k, d) => {
        const y = PA.desY, D = PA.des[arKey(k) + y], ys = [new Date().getFullYear(), new Date().getFullYear() + 1]; if(!D) desLoad(k, y);
        const bar = `<div class="toolbar">${segBtns(y, ys.map(x => [x, String(x)]), 'PA.desY=$;rerender()')}</div>`; if(!D || D.wait) return bar + loading(); if(D.err) return bar + empty('error', 'Non riesco a leggere: ' + esc(D.err), 'err');
        const al = (d.operatorConfig || {}).allow || {}, lim = (n, x, def) => { const v = (al[n] || {})[x]; return v !== undefined && v !== null && v !== '' && +v >= 0 && +v <= 99 ? +v : def; };
        const L = stOps(k, d).map(n => { const x = D.l.find(z => nameKey(z.name) === nameKey(n) || nameKey(z.name) === nameKey(stShown(d, n))) || {}; return Object.assign({ n, co: lim(n, 'co', 31), sp: lim(n, 'sp', 6), ok: Object.keys(x.ok || {}).length, notes: Object.keys(x.notes || {}).length }, desCount(x.days || {}, y)); }).sort((a, b) => b.f - a.f || a.n.localeCompare(b.n, 'it'));
        const w = L.filter(x => x.f || x.s || x.p), over = L.filter(x => x.f > x.co || x.p > x.sp);
        return bar.replace('</div></div>', `</div><a class="btn" href="${T(k).app}" target="_blank" rel="noopener">${ico('open_in_new')}Apri l’app</a></div>`) + `<div class="kpis">${kpi('', w.length + ' su ' + L.length, 'hanno scritto')}${kpi('', L.reduce((a, x) => a + x.f, 0), 'giorni di ferie chiesti')}${kpi('', L.reduce((a, x) => a + x.ok, 0), 'giorni già nei turni')}${kpi('', over.length, 'oltre quanto spetta', '', over.length ? 'warn' : 'ok')}</div>`
            + card('', '', `<div class="tbl"><div class="tr th"><span>Nome</span><span>Ferie</span><span>Permessi</span><span>Altro</span></div>${L.map(x => `<div class="tr"><span>${who(k, x.n)}</span><span data-l="Ferie">${x.f > x.co ? pill(x.f + ' su ' + x.co, 'warn') : x.f + ' su ' + x.co}</span><span data-l="Permessi">${x.p > x.sp ? pill(x.p + ' su ' + x.sp, 'warn') : x.p + ' su ' + x.sp}</span><span data-l="Altro" class="muted">${[x.s && plur(x.s, 'residua', 'residue'), x.ok && x.ok + ' già nei turni', x.notes && plur(x.notes, 'nota', 'note')].filter(Boolean).join(', ') || '—'}</span></div>`).join('')}</div>`)
            + note('Si legge soltanto. I giorni si scrivono nell’app, in Ferie desiderate. Ogni quinto giorno di ferie di fila è un riposo e i festivi non scalano le ferie, come nell’app.');
    }, true);
}

// ── chi lavora con chi: dai turni scritti ──
PA.pw = { per: 'oggi', kind: 'turnisti', who: '' };
const PW_B = { M: 'M', m: 'M', P: 'P', p: 'P', N: 'N', 'M+N': 'MN', MN: 'MN' };
function pwCount(S, a, b) {
    const ops = S.ops.map(o => o.id).filter(n => !isShared(n)), cnt = {}, tot = {}, notti = {}; let days = 0; ops.forEach(n => { cnt[n] = {}; tot[n] = notti[n] = 0; });
    for(let d = a; d <= b; d = AutoMotore.addDays(d, 1)) { days++; const G = { M: [], P: [], N: [] }, row = S.cells[d] || {}; ops.forEach(n => { const c = row[n]; if(!c || MOD_SUB[AutoMotore.subOf(c)]) return; const t = PW_B[AutoMotore.rawOf(c)]; if(!t) return; tot[n]++; if(t.includes('N')) notti[n]++; [...t].forEach(x => G[x].push(n)); });
        Object.values(G).forEach(g => g.forEach((x, i) => g.slice(i + 1).forEach(y => { cnt[x][y] = (cnt[x][y] || 0) + 1; cnt[y][x] = (cnt[y][x] || 0) + 1; }))); }
    return { days, cnt, tot, list: ops.filter(n => tot[n]).map(n => ({ n, turn: notti[n] > 0 })) };
}
function page_insieme() {
    const k = PA.team, A = acOf(k), W = PA.pw; if(!A.wait && !A.err) acLoad(k).then(() => { if(PA.page === 'insieme') rerender(); });
    if(A.err) return empty('error', 'Non riesco a leggere i turni: ' + esc(A.err), 'err'); if(!A.S || A.loading) return loading('Leggo i turni…');
    const y = acToday().slice(0, 4), m = /^\d\d$/.test(W.per) ? W.per : '', a = m ? `${y}-${m}-01` : y + '-01-01', b = m ? ymd(new Date(+y, +m, 0)) : W.per === 'anno' ? y + '-12-31' : acToday();
    const P = pwCount(A.S, a, b), show = P.list.filter(x => W.kind === 'tutti' || x.turn), nm = n => esc(acName(A.S, n)), f1 = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
    const bar = `<div class="toolbar">${segBtns(W.per, [['oggi', 'Fino a oggi'], ['anno', 'Anno intero']], 'PA.pw.per=$;rerender()')}<select class="sel" aria-label="Un mese" onchange="PA.pw.per=this.value;rerender()"><option value="" disabled ${m ? '' : 'selected'}>Un mese</option>${MOD_MONTHS.map((x, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}" ${m === v ? 'selected' : ''}>${nice(x)}</option>`; }).join('')}</select>${segBtns(W.kind, [['turnisti', 'Solo turnisti'], ['tutti', 'Anche diurnisti']], 'PA.pw.kind=$;rerender()')}</div>`;
    if(show.length < 2) return bar + empty('groups', 'In questo periodo non ci sono abbastanza turni da confrontare.');
    const s = show.find(x => x.n === W.who) || show[0], R = x => { const l = P.list.filter(z => z.n !== x.n && (W.kind === 'tutti' || z.turn === x.turn)).map(z => [z.n, P.cnt[x.n][z.n] || 0]); return { l, avg: l.length ? l.reduce((t, z) => t + z[1], 0) / l.length : 0 }; }, cl = (n, v) => v > 0 && n / v >= 1.3 ? 'hi' : v > 0 && n / v <= .7 ? 'lo' : '';
    const r = R(s), mx = Math.max(1, ...r.l.map(x => x[1]));
    return bar + card('', '', `<div class="ac-f"><label><span>Persona</span><select class="sel" onchange="PA.pw.who=this.value;rerender()">${show.map(x => `<option value="${esc(x.n)}" ${x === s ? 'selected' : ''}>${nm(x.n)}</option>`).join('')}</select></label></div><p style="margin:14px 0 10px">${plur(P.tot[s.n], 'turno lavorato', 'turni lavorati')}, in media <b>${f1(r.avg)}</b> con ogni collega.</p>
            <div class="bars st-pw">${r.l.sort((x, z) => z[1] - x[1] || x[0].localeCompare(z[0], 'it')).map(([n, v]) => `<div class="bar ${cl(v, r.avg)}"><span>${nm(n)}</span><i style="width:${v / mx * 100}%"></i><b>${v}</b></div>`).join('')}</div>${legend([['#c2570c', 'spesso, oltre il 30% sopra la media'], ['#2a63d4', 'poco, oltre il 30% sotto']])}`)
        + `<details class="fold" ${W.all ? 'open' : ''} ontoggle="PA.pw.all=this.open"><summary>Tabella di tutti</summary><div class="ac-sc"><table class="ac-p st-t"><thead><tr><th></th>${show.map(x => `<th>${nm(x.n)}</th>`).join('')}<th>Media</th></tr></thead><tbody>${show.map(x => { const q = R(x); return `<tr><th>${nm(x.n)}</th>${show.map(z => z === x ? '<td></td>' : `<td class="${W.kind === 'tutti' || z.turn === x.turn ? cl(P.cnt[x.n][z.n] || 0, q.avg) : ''}">${P.cnt[x.n][z.n] || 0}</td>`).join('')}<td>${f1(q.avg)}</td></tr>`; }).join('')}</tbody></table></div></details>`
        + note(`${P.days} giorni considerati, dai turni scritti nel calendario: stessa mattina, stesso pomeriggio o stessa notte. I cambi passati da soli dalle richieste degli autisti non sono scritti nelle caselle, quindi non si contano. I turnisti sono quelli che nel periodo fanno almeno una notte.`);
}
