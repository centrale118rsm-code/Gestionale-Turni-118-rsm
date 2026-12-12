// ═══ BIBBIA DELLE NECESSITÀ E RICHIESTE AUTOMATICHE (12/12/2026) ═══════════
// Le stesse dell'Area admin delle app turni (js/26-area-admin.js): stessi documenti Firebase,
//   <config>/<ns>bibbia_turni  { regole:[{id, liv, on, t?}], gen:{...} }
//   <config>/<ns>automazioni   { tipi:{ tipo:{ on, since, by } } }
// L'elenco qui sotto (BB_CAT) va tenuto uguale a quello delle app.
'use strict';
const BB_LIV = { oro: { l: 'Oro', c: '#d4a017' }, argento: { l: 'Argento', c: '#8a94a6' }, bronzo: { l: 'Bronzo', c: '#b4693a' } };
const BB_RANK = { oro: 0, argento: 1, bronzo: 2 };
const BB_KIND = { gen: 'Creazione turni', eq: 'Equità e conteggi', avv: 'Promemoria', fun: 'Funzione dell’app' };
const BB_CAT = [
    { id: 'non-toccare', s: 'Non toccare i turni esistenti', liv: 'oro', k: 'gen', e: 1, t: 'Non toccare mai i turni già esistenti', d: 'La creazione automatica riempie solo le caselle vuote. Una linea rossa nel calendario separa i turni esistenti da quelli generati.' },
    { id: 'copertura', s: 'Copertura minima', liv: 'oro', k: 'gen', e: 1, t: 'Copertura minima di ogni turno (mattina, pomeriggio, notte)', d: 'Se manca qualcuno si richiama un diurnista di riposo.' },
    { id: 'riposo-smonto', s: 'Riposo dopo lo smonto', liv: 'oro', k: 'gen', e: 1, t: 'Non fare mai saltare il riposo dopo lo smonto notte' },
    { id: 'max7', s: 'Max 7 giorni senza riposo', liv: 'oro', k: 'gen', e: 1, t: 'Mai più di 7 giorni tra un riposo e l’altro' },
    { id: 'blocchi5', s: 'Blocchi da 5 settimane', liv: 'oro', k: 'gen', e: 1, g: 'blocks', t: 'Blocchi da turnista di 5 settimane, poi entra chi non fa turni da più tempo', d: 'Il lunedì dopo la 5ª settimana il turnista torna diurnista.' },
    { id: 'max-ferie', s: 'Max 2 in ferie', liv: 'oro', k: 'gen', e: 1, g: 'maxFerie', t: 'Ferie: massimo 2 persone alla volta', d: 'Il motore non mette in ferie un terzo quando ce ne sono già due.' },
    { id: 'blocchi-ferie', s: '5 settimane e ferie', liv: 'oro', k: 'gen', t: 'Non protrarre mai le 5 settimane di turno oltre 5 giorni se chi deve subentrare è in ferie' },
    { id: 'proposta', s: 'Proposta con conferma', liv: 'oro', k: 'fun', t: 'Modifica turni: l’interessato riceve la proposta sull’app e conferma; se non accetta, il responsabile riceve l’avviso e cerca altre soluzioni' },
    { id: 'mrp', s: 'Mattina › riposo › pomeriggio', liv: 'argento', k: 'gen', e: 1, g: 'mBeforeRest', t: 'Mattina › riposo › pomeriggio è la regola', d: 'Il riposo del diurnista arriva dopo una mattina e prima di un pomeriggio.' },
    { id: 'dopo-smonto', s: 'Riposi dopo lo smonto', liv: 'argento', k: 'gen', e: 1, t: 'Riposi da diurnista dopo il riposo dello smonto notte' },
    { id: 'festivo', s: 'Niente riposo sul festivo', liv: 'argento', k: 'gen', e: 1, t: 'Mai riposo da diurnista sul festivo' },
    { id: 'max2', s: 'Max 2 mattine/pomeriggi di fila', liv: 'argento', k: 'gen', e: 1, g: 'altMP', t: 'Non più di due pomeriggi o due mattine di fila, sia di turno sia da diurno' },
    { id: 'accorpati', s: 'Riposi accorpati', liv: 'argento', k: 'gen', e: 1, t: 'Riposi accorpati' },
    { id: 'domeniche', s: 'Domeniche libere uguali', liv: 'argento', k: 'eq', e: 1, g: 'eqFest', t: 'Domeniche senza lavorare equiparate: conta 1 qualunque sia il motivo (ferie, malattia, riposo, recupero, permessi)' },
    { id: 'equita365', s: 'Equità su 365 giorni', liv: 'argento', k: 'eq', e: 1, g: 'eqOp', t: 'L’equità si misura sui 365 giorni dell’anno', d: 'La creazione automatica guarda tutto l’anno, non solo il periodo generato.' },
    { id: 'weekend', s: 'Riposi nel fine settimana', liv: 'argento', k: 'gen', e: 1, g: 'weekendRest', t: 'Riposi dei diurnisti nel fine settimana, a turno fra tutti', d: 'Quando la copertura lo permette.' },
    { id: 'rep-equa', s: 'Reperibilità eque', liv: 'argento', k: 'gen', e: 1, g: 'eqRep', t: 'Reperibilità divise in modo equo (domeniche e festivi contati a parte)' },
    { id: 'rep-distanza', s: 'Reperibilità distanziate', liv: 'argento', k: 'gen', e: 1, g: 'repGap', t: 'Reperibilità non ravvicinate (almeno 4 giorni tra una e l’altra)' },
    { id: 'isolato', s: 'Riposo isolato favorito', liv: 'argento', k: 'gen', t: 'Favorisci chi fa un solo riposo isolato (mattina/riposo/pomeriggio) rispetto a chi ne fa due o più attaccati o viene dal riposo dello smonto notte' },
    { id: 'riposo-extra', s: 'Riposo extra ±7 ore', liv: 'argento', k: 'gen', t: 'Riposo extra quando le ore si avvicinano a +7, togli il riposo quando si avvicinano a −7' },
    { id: 'festivi-media', s: 'Festivi in media', liv: 'argento', k: 'eq', t: 'Festivi divisi in media (chi li può fare tutti, chi li attacca alle ferie, chi li ha sul riposo da turnista, chi li fa di notte: 4 ore invece di 7)' },
    { id: 'festivi-6h', s: 'Festivi non goduti 6 ore', liv: 'argento', k: 'eq', t: 'I festivi non goduti valgono sempre 6 ore' },
    { id: 'rep-assegnate', s: 'Conti su rep assegnate', liv: 'argento', k: 'eq', t: 'I conteggi delle reperibilità si fanno sulle reperibilità assegnate, non sui cambi fatti dopo' },
    { id: 'malattia-rep', s: 'Malattia e reperibilità', liv: 'argento', k: 'eq', t: 'Malattia: si recuperano le reperibilità perse (non più di una in più al mese); il turno non si recupera e non ci si riallinea con la copertura' },
    { id: 'capodanno', s: 'Capodanno a turno', liv: 'argento', k: 'gen', t: 'Capodanno una volta per uno, a turno anno per anno, anche spezzando il turno solo per quel periodo' },
    { id: 'venerdi', s: 'Riposi anche di venerdì', liv: 'bronzo', k: 'gen', e: 1, g: 'friRest', t: 'Riposi dei diurnisti divisi anche sul venerdì', d: 'Così la domenica non restano in pochi.' },
    { id: 'riposo-spostato', s: 'Riposo spostato', liv: 'bronzo', k: 'gen', e: 1, g: 'moveRest', off: 1, t: 'Riposo spostato per non lasciare un buco (lo si recupera la settimana dopo)', d: 'Spenta all’inizio, come nell’app Test.' },
    { id: 'riposo-extra-turnista', s: 'Riposo extra turnista', liv: 'bronzo', k: 'gen', t: 'Riposi extra anche al turnista quando non è reperibile, preferibilmente sul pomeriggio dopo il riposo dello smonto notte' },
    { id: 'creative', s: 'Soluzioni creative', liv: 'bronzo', k: 'gen', t: 'Nelle situazioni complicate proponi soluzioni creative, segnalate come opzioni da valutare e confermare' },
    { id: 'colonne-colore', s: 'Colonne colorate', liv: 'bronzo', k: 'fun', t: 'Evidenzia le colonne con il colore di appartenenza' },
    { id: 'ferie-in-3', s: 'Periodi ferie in 3', liv: 'bronzo', k: 'fun', t: 'Evidenzia i periodi in cui si può andare in ferie in 3' },
    { id: 'ps-giugno', s: 'Promemoria PS giugno', liv: 'bronzo', k: 'avv', t: 'A fine giugno ricorda di usare i permessi sindacali a chi non li ha ancora usati' },
    { id: 'permessi-novembre', s: 'Promemoria permessi novembre', liv: 'bronzo', k: 'avv', t: 'A inizio novembre ricorda a tutti che restano 60 giorni per usare tutti i permessi' },
    { id: 'pdf-mese', s: 'PDF mensile via mail', liv: 'bronzo', k: 'fun', t: 'PDF semplice dei turni del mese di tutti, mandato ogni mese per mail: copia d’emergenza se l’app non è raggiungibile', d: 'Serve un servizio di posta: da decidere.' }
];
const BB_BY = {}; BB_CAT.forEach(x => BB_BY[x.id] = x);
// richieste automatiche: da qui si cambiano solo ferie e permessi (valgono per le richieste nuove);
// cessioni e cambi si cambiano dall'app, che prima "congela" quelle già entrate nei turni
const AU_LBL = { copertura_reperibilita: ['Cessione di reperibilità', 'rep'], cambio_turno: ['Cambio turno', 'rep'], cambio_riposo: ['Cambio riposo', 'rep'],
    ferie: ['Congedo ordinario (ferie)', 'abs'], ferie_anno_prec: ['Ferie dell’anno prima', 'abs'], permesso: ['Permesso straordinario', 'abs'], permesso_notte: ['Permesso notte', 'abs'],
    recupero_ore: ['Recupero ore', 'abs'], permesso_studio: ['Permesso studio', 'abs'], permesso_sportivo: ['Permesso sportivo', 'abs'], permesso_lutto: ['Permesso lutto', 'abs'],
    permesso_matrimonio: ['Permesso matrimonio', 'abs'], aspettativa: ['Aspettativa', 'abs'], permesso_sindacale: ['Permesso sindacale', 'abs'] };
const AU_DEF_ON = { copertura_reperibilita: 1, cambio_turno: 1, cambio_riposo: 1 };
PA.bb = {};
const bbKey = () => PA.team + '|' + PA.mode[PA.team];
async function bbLoad(force) {
    const k = bbKey(); if(PA.bb[k] && !force) return; PA.bb[k] = PA.bb[k] || { loading: true };
    try {
        const [b, a] = await Promise.all([(await cfgDoc(PA.team, 'bibbia_turni')).get(), (await cfgDoc(PA.team, 'automazioni')).get()]);
        PA.bb[k] = { doc: b.exists ? b.data() : {}, au: a.exists ? a.data() : {} };
    } catch(e) { PA.bb[k] = { err: e.code || e.message }; }
    if(PA.page === 'bibbia') renderPage();
}
function bbList(doc) {
    const saved = (doc && Array.isArray(doc.regole)) ? doc.regole : [], seen = new Set(), out = [];
    saved.forEach(s => { if(!s || !s.id || seen.has(s.id)) return; const c = BB_BY[s.id]; if(!c && !s.t) return; seen.add(s.id);
        out.push(Object.assign({}, c || { k: 'gen' }, { id: s.id, liv: BB_LIV[s.liv] ? s.liv : (c ? c.liv : 'bronzo'), on: s.on !== false, t: (c && c.t) || s.t, own: !c })); });
    BB_CAT.forEach(c => { if(seen.has(c.id)) return; const item = Object.assign({}, c, { on: !c.off }); let at = out.length;
        for(let i = out.length - 1; i >= 0; i--) { if(BB_RANK[out[i].liv] <= BB_RANK[c.liv]) { at = i + 1; break; } if(i === 0) at = 0; } out.splice(at, 0, item); });
    return out.map((x, i) => ({ x, i })).sort((a, b) => BB_RANK[a.x.liv] - BB_RANK[b.x.liv] || a.i - b.i).map(o => o.x);
}
async function bbSave(list, msg) {
    const k = bbKey(), regole = list.map(x => Object.assign({ id: x.id, liv: x.liv, on: !!x.on }, x.own ? { t: x.t } : {}));
    PA.bb[k].doc = Object.assign({}, PA.bb[k].doc, { regole }); renderPage();
    try { await (await cfgDoc(PA.team, 'bibbia_turni')).set({ regole, updatedAt: new Date().toISOString(), by: 'Portale Admin' }, { merge: true }); if(msg) toast(msg); }
    catch(e) { toast('Non salvato: ' + (e.code || e.message), true); }
}
function bbCur() { return bbList((PA.bb[bbKey()] || {}).doc); }
function bbMove(id, dir) { const L = bbCur(), i = L.findIndex(x => x.id === id), j = i + dir; if(i < 0 || j < 0 || j >= L.length) return;
    if(L[j].liv !== L[i].liv) L[i].liv = L[j].liv; else { const t = L[i]; L[i] = L[j]; L[j] = t; } bbSave(L); }
function bbSetLiv(id, liv) { const L = bbCur(), r = L.find(x => x.id === id); if(!r || r.liv === liv) return; r.liv = liv;
    const rest = L.filter(x => x !== r); let at = rest.length; for(let i = 0; i < rest.length; i++) if(BB_RANK[rest[i].liv] > BB_RANK[liv]) { at = i; break; } rest.splice(at, 0, r); bbSave(rest, 'Livello cambiato.'); }
function bbToggle(id, on) { const L = bbCur(), r = L.find(x => x.id === id); if(!r) return; r.on = !!on; bbSave(L, on ? 'Accesa.' : 'Spenta.'); }
async function bbAdd() { const t = prompt('Nuova necessità (entra in fondo al bronzo):'); if(!t || !t.trim()) return; const L = bbCur(); L.push({ id: 'x' + Date.now().toString(36), liv: 'bronzo', on: true, t: t.trim().slice(0, 300), k: 'gen', own: true }); bbSave(L, 'Aggiunta.'); }
async function bbDel(id) { if(!(await ask('Togliere questa necessità?', 'Si toglie dall’elenco anche nelle app.', 'Togli', true))) return; bbSave(bbCur().filter(x => x.id !== id), 'Tolta.'); }
async function auSet(t, on) {
    const k = bbKey(), now = new Date().toISOString(), D = PA.bb[k];
    D.au = Object.assign({}, D.au); D.au.tipi = Object.assign({}, D.au.tipi, { [t]: { on: !!on, since: now, by: 'Portale Admin' } }); renderPage();
    try { await (await cfgDoc(PA.team, 'automazioni')).set({ tipi: { [t]: { on: !!on, since: now, by: 'Portale Admin' } }, updatedAt: now }, { merge: true }); toast(on ? 'Passa da sola (solo le richieste nuove).' : 'Da ora la inserisce il coordinatore.'); }
    catch(e) { toast('Non salvato: ' + (e.code || e.message), true); }
}
const BB_OPEN = new Set();
function bbShort(x) { if(x.s) return x.s; const t = String(x.t || '').trim(); return t.length > 38 ? t.slice(0, 36).replace(/\s+\S*$/, '') + '…' : t; }
function bbOpenT(id) { BB_OPEN.has(id) ? BB_OPEN.delete(id) : BB_OPEN.add(id); renderPage(); }
function page_bibbia() {
    const D = PA.bb[bbKey()]; if(!D || D.loading) { bbLoad(); return loading('Carico la Bibbia…'); }
    if(D.err) return empty('error', 'Non riesco a leggere: ' + esc(D.err), 'err');
    const L = bbList(D.doc); let last = '';
    const rows = L.map((x, i) => { const head = x.liv !== last ? `<div class="bb-grp" style="--lc:${BB_LIV[x.liv].c}">${BB_LIV[x.liv].l}</div>` : ''; last = x.liv;
        const op = BB_OPEN.has(x.id);
        return head + `<div class="bb-row ${x.on ? '' : 'off'} ${op ? 'open' : ''}" style="--lc:${BB_LIV[x.liv].c}"><div class="bb-n">${i + 1}</div><div class="bb-t"><button class="bb-h" onclick="bbOpenT(${jsq(x.id)})"><span>${esc(bbShort(x))}</span>${ico(op ? 'expand_less' : 'expand_more')}</button>${op ? `
            <div class="bb-full">${esc(x.t)}</div>${x.d ? `<small>${esc(x.d)}</small>` : ''}
            <div class="bb-tags"><span class="pill">${BB_KIND[x.k] || ''}</span>${x.e ? '<span class="pill ok">la usa la creazione automatica</span>' : '<span class="pill">da collegare</span>'}</div>
            <div class="bb-liv">${Object.keys(BB_LIV).map(l => `<button class="${x.liv === l ? 'on' : ''}" style="--lc:${BB_LIV[l].c}" onclick="bbSetLiv(${jsq(x.id)},'${l}')">${BB_LIV[l].l}</button>`).join('')}${x.own ? `<button onclick="bbDel(${jsq(x.id)})">${ico('delete')}</button>` : ''}</div>
            <div class="bb-mv"><button onclick="bbMove(${jsq(x.id)},-1)" ${i ? '' : 'disabled'}>${ico('arrow_upward')}Su</button><button onclick="bbMove(${jsq(x.id)},1)" ${i < L.length - 1 ? '' : 'disabled'}>${ico('arrow_downward')}Giù</button></div>` : ''}</div>
            <div class="bb-act"><span class="bb-dot ${x.e ? 'ok' : ''}" title="${x.e ? 'La usa la creazione automatica' : 'Da collegare'}"></span><label class="sw"><input type="checkbox" ${x.on ? 'checked' : ''} onchange="bbToggle(${jsq(x.id)},this.checked)"><span></span></label></div></div>`; }).join('');
    const tipi = (D.au && D.au.tipi) || {}, auOn = t => tipi[t] && typeof tipi[t].on === 'boolean' ? tipi[t].on : !!AU_DEF_ON[t];
    const au = Object.keys(AU_LBL).filter(t => !(PA.team === 'inf' && t === 'cambio_riposo')).map(t => { const [l, g] = AU_LBL[t], on = auOn(t);
        return `<div class="bb-row ${on ? '' : 'off'}"><div class="bb-t"><b>${l}</b><small>${on ? 'Passa da sola nei turni' : 'La inserisce il coordinatore'}${tipi[t] && tipi[t].by ? ' · ' + esc(String(tipi[t].by).split(' · ')[0]) : ''}</small></div>
            <div class="bb-act">${g === 'rep' ? `<span class="pill">${on ? 'sì' : 'no'} · si cambia dall’app</span>` : `<label class="sw"><input type="checkbox" ${on ? 'checked' : ''} onchange="auSet('${t}',this.checked)"><span></span></label>`}</div></div>`; }).join('');
    return note('Le stesse dell’<b>Area admin</b> delle app turni (password 1993): quello che cambi qui lo vedono anche lì, e viceversa. L’oro vince sull’argento, l’argento sul bronzo; nello stesso livello vince quella più in alto.')
        + card('Bibbia delle necessità', 'menu_book', rows + `<div class="row-act"><button class="btn" onclick="bbAdd()">${ico('add')}Aggiungi necessità</button><button class="btn ghost" onclick="bbLoad(true)">${ico('refresh')}Aggiorna</button></div>`)
        + card('Richieste automatiche', 'bolt', au + note('Ferie e permessi: valgono per le richieste che arrivano da adesso. Cessioni e cambi si cambiano dall’app (Area admin › Richieste), che sistema anche quelle già entrate nei turni.'))
        + note('La <b>creazione automatica dei turni</b> si fa dall’app (Area admin › Creazione), perché serve il calendario davanti.');
}
