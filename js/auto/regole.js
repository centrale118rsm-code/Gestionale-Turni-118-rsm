// ═══ TURNI AUTOMATICI · le regole e la loro importanza (riviste il 24 e il 27/12/2026) ══════════════════
// Stesso documento della Bibbia delle app turni (<config>/<ns>bibbia_turni, vedi js/bibbia.js): chi cambia l'ordine qui
// lo cambia anche nell'Area admin delle app. Qui però restano solo le regole che servono a CREARE i turni; conteggi,
// promemoria e idee per l'app stanno a parte (AR_OTHER) e non entrano nella classifica.
//   st: 'si' = la creazione la segue · 'ctl' = la controlla e la segnala · 'no' = non ancora
//   w: perché sta in quel punto · lock: non si può spegnere né spostare
'use strict';
const AR_CAT = [
    { id: 'non-toccare', liv: 'oro', st: 'si', lock: 1, s: 'Non toccare i turni esistenti', t: 'I turni, le ferie e le assenze già scritti non cambiano mai. Si riempiono solo le caselle vuote.', w: 'È la tua regola n. 1. Nel portale non si può spegnere.' },
    { id: 'riposo-smonto', liv: 'oro', st: 'si', s: 'Riposo dopo lo smonto', t: 'Dopo una notte c’è sempre lo smonto, e dopo lo smonto un riposo.', w: 'Prima veniva dopo la copertura: per chiudere un buco si poteva far lavorare chi era appena smontato. Chi guida o assiste dopo una notte senza riposo è un pericolo, un buco segnalato si risolve.' },
    { id: 'max7', liv: 'oro', st: 'si', s: 'Massimo 7 giorni senza riposo', t: 'Mai più di 7 giorni di lavoro di fila, contando anche lo smonto.', w: 'Stesso motivo: la sicurezza delle persone viene prima della copertura.' },
    { id: 'copertura', liv: 'oro', st: 'si', s: 'Copertura minima', t: 'Ogni giorno almeno il numero minimo di persone di mattina, di pomeriggio e di notte.', w: 'Scende di due posti ma resta oro: vince su tutto il resto. Se non si riesce a coprire un turno senza togliere un riposo, il portale lo segnala e decidi tu.' },
    { id: 'festivo-coppia', liv: 'oro', st: 'si', s: 'Nei festivi solo chi serve', t: 'Nei festivi infrasettimanali ogni turno ha solo le persone del minimo: per gli autisti un turnista e un diurnista. I diurnisti in più stanno a casa con la casella FESTIVO, che vale 6 ore, a giro fra tutti.', w: 'Nuova: me l’hai chiesta il 29 dicembre. Sta sotto la copertura perché prima il turno deve essere coperto. Le domeniche non cambiano.' },
    { id: 'mn-ultima', liv: 'oro', st: 'si', s: 'Mattina + notte solo se serve', t: 'La mattina e la notte nello stesso giorno si usano solo quando non c’è nessun altro per coprire la notte, e a turno fra tutti. Il giorno dopo è sempre smonto.', w: 'Nuova in classifica: me l’hai chiesta il 12 e il 15 dicembre, ma non era scritta fra le regole.' },
    { id: 'gemelli', liv: 'oro', st: 'si', s: 'Mai due con lo stesso turno', t: 'Due persone non fanno mai gli stessi identici turni per 5 giorni o più. I periodi da turnista già scritti dal coordinatore contano: quel posto non viene dato a un altro.', w: 'Nuova: me l’hai chiesta il 27 dicembre. Gli infermieri sono in 3 a notte, quindi chi fa la notte insieme ha per forza lo stesso giro: fra loro si controllano solo gli altri turni.' },
    { id: 'blocchi5', liv: 'oro', st: 'si', s: 'Blocchi da 5 settimane', t: 'Si sta in turno 5 settimane, poi entra chi non fa turni da più tempo. Un blocco non dura mai più di 5 giorni oltre le 5 settimane.', w: 'Unisce due regole che dicevano la stessa cosa. I blocchi oltre i 40 giorni vengono segnalati.' },
    { id: 'max-ferie', liv: 'oro', st: 'ctl', s: 'Massimo in ferie insieme', t: 'Al massimo 2 autisti o 3 infermieri in ferie lo stesso giorno.', w: 'La creazione non mette ferie, quindi non può romperla: controlla quelle già scritte e te le segnala.' },
    { id: 'fila', liv: 'argento', st: 'si', s: 'Giorni di fila spezzati', t: 'Al massimo 5 giorni di lavoro di fila, 6 per chi ha un solo riposo a settimana. I riposi si mettono in mezzo e possono stare divisi.', w: 'Nuova: me l’hai chiesta il 27 dicembre. Prende il posto di «Riposi attaccati», che faceva il contrario.' },
    { id: 'due-riposi', liv: 'argento', st: 'si', s: 'Due riposi a settimana, non tre', t: 'Chi è diurnista per tutta la settimana ha due riposi, uno solo quando l’orario è di 6 ore. Ne ha uno in più quando ha almeno 7 ore di credito: lo recupera quella settimana.', w: 'Nuova: il 29 dicembre hai visto una settimana con 3 riposi. Li aggiungeva il pareggio delle ore, che ora viene dopo.' },
    { id: 'riposo-extra', liv: 'argento', st: 'si', s: 'Ore fra −7 e +7', t: 'Il saldo parte da quello vero del calendario, riporto dell’anno prima compreso. Chi supera le 7 ore di credito recupera un riposo mentre è diurnista, chi supera le 7 di debito ne ha uno in meno.', w: 'Sale dal 20° posto: hai chiesto che tutto si basi sull’equità, e le ore sono la prima cosa che ognuno controlla.' },
    { id: 'domeniche', liv: 'argento', st: 'si', s: 'Domeniche libere uguali', t: 'Tutti con lo stesso numero di domeniche libere nell’anno, qualunque sia il motivo. La domenica di smonto non è libera.', w: 'Sale dal 14° posto. Prima cinque regole di comodità la bloccavano e le domeniche libere restavano diverse da persona a persona.' },
    { id: 'festivi-media', liv: 'argento', st: 'si', s: 'Festivi equi tra i disponibili', t: 'I festivi lavorati e quelli passati a casa si pareggiano sull’anno, solo fra chi poteva lavorarli. Chi sceglie le ferie sul festivo non viene compensato e chi ha lavorato non è penalizzato.', w: 'Sale dal 21° posto, accanto alle domeniche.' },
    { id: 'weekend-liberi', liv: 'argento', st: 'si', s: 'Fine settimana liberi divisi', t: 'I fine settimana interi liberi, sabato e domenica insieme, si dividono fra tutti sull’anno.', w: 'Nuova: prima nessuna regola li guardava. Viene dopo domeniche e festivi perché dipende molto dai periodi da turnista.' },
    { id: 'equita365', liv: 'argento', st: 'si', s: 'Equità su tutto l’anno', t: 'Notti, turni e riposi si pareggiano sui 365 giorni, non solo sul periodo creato.', w: 'Resta nel gruppo dell’equità.' },
    { id: 'capodanno', liv: 'argento', st: 'si', s: 'Capodanno a turno', t: 'La notte di Capodanno (31 dicembre) tocca a chi non la fa da più tempo.', w: 'È equità. Dal 29 dicembre la segue da sola: guarda chi l’ha fatta dal 2022 in poi.' },
    { id: 'festivo', liv: 'argento', st: 'si', s: 'Niente riposo sul festivo', t: 'Il riposo del diurnista non cade su un festivo infrasettimanale.', w: 'Viene dopo l’equità: serve a non sprecare un riposo.' },
    { id: 'max2', liv: 'argento', st: 'si', s: 'Massimo 2 uguali di fila', t: 'Non più di due mattine o due pomeriggi di fila.', w: 'Sta davanti alla regola qui sotto perché conta tutti i giorni, non solo intorno al riposo.' },
    { id: 'mrp', liv: 'argento', st: 'si', s: 'Mattina, riposo, pomeriggio', t: 'Il riposo del diurnista arriva dopo una mattina e prima di un pomeriggio.', w: 'Scende dal 9° posto: resta la regola, ma non deve costare domeniche o ore a qualcuno.' },
    { id: 'rep-equa', liv: 'argento', st: 'si', s: 'Reperibilità eque', t: 'Reperibilità divise in modo equo sull’anno, con domeniche e festivi contati a parte. Tocca a chi fa mattina e il giorno dopo fa la notte o il pomeriggio.', w: 'Dal 27 dicembre si creano insieme ai turni.' },
    { id: 'rep-distanza', liv: 'argento', st: 'si', s: 'Reperibilità distanziate', t: 'Almeno 4 giorni fra una reperibilità e l’altra.', w: 'Vale quando si può: prima viene avere un reperibile ogni giorno.' },
    { id: 'weekend', liv: 'bronzo', st: 'si', s: 'Riposi nel fine settimana', t: 'I riposi dei diurnisti cadono nel fine settimana, a turno, quando la copertura lo permette.', w: 'Scende a bronzo: è una preferenza, l’equità delle domeniche è già sopra.' },
    { id: 'venerdi', liv: 'bronzo', st: 'si', s: 'Riposi anche di venerdì', t: 'I riposi si dividono anche sul venerdì, così la domenica non restano in pochi.', w: 'Resta dov’era.' },
    { id: 'dopo-smonto', liv: 'bronzo', st: 'si', s: 'Altro riposo dopo quello dello smonto', t: 'Quando si esce dal turno, il riposo da diurnista si attacca a quello dello smonto.', w: 'Scende a bronzo: è quella che si scontra di più con le altre, e spesso non si può rispettare senza togliere un turno.' },
    { id: 'isolato', liv: 'bronzo', st: 'no', s: 'Preferenza a chi ha un riposo solo', t: 'A parità, si favorisce chi ha un solo riposo isolato rispetto a chi ne ha due attaccati.', w: 'Resta a bronzo: è solo una preferenza.' },
    { id: 'riposo-extra-turnista', liv: 'bronzo', st: 'no', s: 'Riposo extra al turnista', t: 'Un riposo in più anche al turnista che non è reperibile, meglio sul pomeriggio dopo lo smonto.', w: 'Resta dov’era.' },
    { id: 'riposo-spostato', liv: 'bronzo', st: 'si', off: 1, s: 'Riposo spostato alla settimana dopo', t: 'Per chiudere un buco si può spostare un riposo alla settimana dopo.', w: 'Resta spenta: accendila solo se rimangono buchi.' }
];
const AR_BY = {}; AR_CAT.forEach(x => AR_BY[x.id] = x);
const AR_MERGED = { 'blocchi-ferie': 'blocchi5' };
// voci della vecchia Bibbia che non servono a creare i turni: restano scritte, fuori dalla classifica
const AR_OTHER = ['accorpati', 'festivi-6h', 'rep-assegnate', 'malattia-rep', 'proposta', 'creative', 'colonne-colore', 'ferie-in-3', 'ps-giugno', 'permessi-novembre', 'pdf-mese'];
const AR_ST = { si: ['La segue', 'ok'], ctl: ['La controlla', 'info'], no: ['Non ancora', 'warn'] };
// valori di partenza di ogni squadra (gli stessi delle app: 01-avvio.js DIURNI_FROM, 05-regole-opzioni.js COVERAGE_DEFAULT)
const AR_TEAM = {
    aut: { cov: { M: 2, P: 2, N: 1 }, maxFerie: 2, diurni: [{ from: '', m: '06:30-13:42', p: '13:15-20:27' }, { from: '2026-10-05', m: '07:00-13:00', p: '13:00-19:00' }, { from: '2027-02-01', m: '06:30-13:42', p: '13:15-20:27' }] },
    inf: { cov: { M: 3, P: 3, N: 3 }, maxFerie: 3, diurni: [{ from: '', m: '06:30-13:42', p: '13:15-20:27' }, { from: '2026-10-01', m: '07:00-13:00', p: '13:00-19:00' }] }
};

// ── lettura e salvataggio ──
PA.ar = {};
const arOpen = new Set();
const arKey = k => k + '|' + PA.mode[k];
const arAdmin = async k => (await fdb(T(k).fb)).collection('admin_config');   // documenti propri del portale, nel Firebase di quella squadra
const arBackupId = k => 'portale_bibbia_' + (T(k).ns || 'uff_');
async function arLoad(k, force) {
    const key = arKey(k); if(PA.ar[key] && !force) return PA.ar[key].wait;
    const R = PA.ar[key] = { loading: true };
    return R.wait = (async () => {
        try {
            const [a, b] = await Promise.all([(await cfgDoc(k, 'bibbia_turni')).get(), (await arAdmin(k)).doc(arBackupId(k)).get().catch(() => null)]);
            const A = a.exists ? a.data() : null, B = b && b.exists ? b.data() : null, newer = B && (!A || !A.regole || String(B.updatedAt || '') > String(A.updatedAt || ''));
            R.doc = newer ? Object.assign({}, A, { regole: B.regole, updatedAt: B.updatedAt, by: B.by }) : A || {}; R.onlyPortal = !!newer;
        } catch(e) { R.err = e.code || e.message; }
        R.loading = false; if(MPAGE[PA.page] && MPAGE[PA.page].cat.id === 'auto') rerender();
    })();
}
const arSaved = k => { const R = PA.ar[arKey(k)]; return !!(R && R.doc && Array.isArray(R.doc.regole) && R.doc.regole.length); };
// classifica di adesso: quella salvata (le voci nuove vanno in fondo al loro livello), oppure quella consigliata
function arList(k) {
    const R = PA.ar[arKey(k)], saved = arSaved(k) ? R.doc.regole : [], seen = new Set(), out = [];
    saved.forEach(s => { if(!s || !s.id || seen.has(s.id) || AR_MERGED[s.id] || AR_OTHER.includes(s.id)) return; const c = AR_BY[s.id]; if(!c && !s.t) return; seen.add(s.id);
        out.push(Object.assign({}, c || { st: 'no', s: s.t, t: s.t, own: 1 }, { liv: BB_LIV[s.liv] ? s.liv : 'bronzo', on: s.on !== false })); });
    AR_CAT.forEach(c => { if(seen.has(c.id)) return; const x = Object.assign({}, c, { on: !c.off }); let at = out.length; while(at > 0 && BB_RANK[out[at - 1].liv] > BB_RANK[c.liv]) at--; out.splice(at, 0, x); });
    const L = out.map((x, i) => ({ x, i })).sort((a, b) => (b.x.lock ? 1 : 0) - (a.x.lock ? 1 : 0) || BB_RANK[a.x.liv] - BB_RANK[b.x.liv] || a.i - b.i).map(o => o.x);
    if(L[0].lock) Object.assign(L[0], { on: true, liv: 'oro' });
    return L;
}
const arSig = L => L.map(x => x.id + x.liv[0] + (x.on ? 1 : 0)).join();
const arIsBest = k => arSig(arList(k)) === arSig(AR_CAT.map(c => Object.assign({}, c, { on: !c.off })));
async function arSave(k, L, msg) {
    const R = PA.ar[arKey(k)]; if(!R || R.loading || R.err) { toast('Le regole non sono ancora arrivate: riprova.', true); return; }
    const old = R.doc.regole || [], has = new Set(L.map(x => x.id)), extra = old.filter(s => s && s.id && !has.has(s.id) && (AR_OTHER.includes(s.id) || AR_MERGED[s.id]));
    // le voci che le app non conoscono ancora si salvano con il testo, così si leggono anche lì
    const regole = L.map(x => Object.assign({ id: x.id, liv: x.liv, on: !!x.on }, x.own || !BB_BY[x.id] ? { t: x.own ? x.t : x.s + ': ' + x.t } : {})).concat(extra);
    const before = R.doc; R.doc = Object.assign({}, R.doc, { regole }); rerender();
    const data = { regole, updatedAt: new Date().toISOString(), by: 'Portale Admin' };
    try {
        try { await (await cfgDoc(k, 'bibbia_turni')).set(data, { merge: true }); R.onlyPortal = false; }
        catch(e) { if(e.code !== 'permission-denied') throw e; await (await arAdmin(k)).doc(arBackupId(k)).set(data, { merge: true }); R.onlyPortal = true; }
        toast(msg || 'Salvato.'); audit('Turni automatici: regole cambiate', k); rerender();
    } catch(e) { R.doc = before; rerender(); toast('Non salvato: ' + (e.code || e.message), true); }
}
function arMove(id, d) { const k = PA.team, L = arList(k), i = L.findIndex(x => x.id === id), j = i + d; if(i < 0 || !L[j] || L[i].lock || L[j].lock) return;
    if(L[j].liv !== L[i].liv) L[i].liv = L[j].liv; else [L[i], L[j]] = [L[j], L[i]]; arSave(k, L); }
function arLevel(id, liv) { const k = PA.team, L = arList(k), r = L.find(x => x.id === id); if(!r || r.lock || r.liv === liv) return; r.liv = liv; const rest = L.filter(x => x !== r); let at = rest.findIndex(x => BB_RANK[x.liv] > BB_RANK[liv]); if(at < 0) at = rest.length; rest.splice(at, 0, r); arSave(k, rest, 'Livello cambiato.'); }
async function arToggle(id, on) { const k = PA.team, L = arList(k), r = L.find(x => x.id === id); if(!r || r.lock) return;
    if(!on && r.liv === 'oro' && !(await ask('Spegnere una regola d’oro?', `«${r.s}» non verrà più rispettata quando crei i turni.`, 'Spegni', true))) { rerender(); return; }
    r.on = on; arSave(k, L, on ? 'Accesa.' : 'Spenta.'); }
async function arBest() { const k = PA.team; if(arSaved(k) && !(await ask('Usare l’ordine consigliato?', 'L’ordine, i livelli e gli interruttori che hai scelto tornano quelli consigliati. Le regole aggiunte da te restano in fondo.', 'Usa il consigliato'))) return;
    arSave(k, AR_CAT.map(c => Object.assign({}, c, { on: !c.off })).concat(arList(k).filter(x => x.own)).map((x, i) => ({ x, i })).sort((a, b) => BB_RANK[a.x.liv] - BB_RANK[b.x.liv] || a.i - b.i).map(o => o.x), 'Ordine consigliato salvato.'); }
function arToggleOpen(id) { arOpen.has(id) ? arOpen.delete(id) : arOpen.add(id); rerender(); }

// dov'era nella vecchia Bibbia: «14ª, argento»
function arWas(x) { const i = BB_CAT.findIndex(c => c.id === x.id); return i < 0 ? (x.own ? '' : 'nuova') : `prima ${i + 1}ª, ${BB_LIV[BB_CAT[i].liv].l.toLowerCase()}`; }
function page_regole() {
    const k = PA.team, R = PA.ar[arKey(k)]; if(!R || R.loading) { arLoad(k); return loading('Leggo le regole…'); }
    if(R.err) return empty('error', 'Non riesco a leggere le regole: ' + esc(R.err), 'err');
    const L = arList(k), best = arIsBest(k), saved = arSaved(k); let last = '';
    const sub = { oro: 'Non si rompono mai', argento: 'Prima l’equità, poi il ritmo dei turni', bronzo: 'Preferenze, quando c’è spazio' };
    const rows = L.map((x, i) => { const h = x.liv !== last ? `<div class="bb-grp" style="--lc:${BB_LIV[x.liv].c}">${BB_LIV[x.liv].l}<small>${sub[x.liv]}</small></div>` : ''; last = x.liv; const op = arOpen.has(x.id), st = AR_ST[x.st];
        return h + `<div class="bb-row ar${x.on ? '' : ' off'}${op ? ' open' : ''}"><div class="bb-n">${i + 1}</div><div class="bb-t"><button class="bb-h" aria-expanded="${op}" onclick="arToggleOpen(${jsq(x.id)})"><span>${esc(x.s)}</span>${ico(op ? 'expand_less' : 'expand_more')}</button><small>${x.st === 'si' ? '' : pill(st[0], st[1]) + ' '}${arWas(x)}</small>
            ${op ? `<p>${esc(x.t)}</p>${x.w ? `<p class="ar-w"><b>Perché qui.</b> ${esc(x.w)}</p>` : ''}${x.lock ? '' : `<div class="bb-liv">${Object.keys(BB_LIV).map(l => `<button class="${x.liv === l ? 'on' : ''}" style="--lc:${BB_LIV[l].c}" onclick="arLevel(${jsq(x.id)},'${l}')">${BB_LIV[l].l}</button>`).join('')}</div>
            <div class="bb-mv"><button onclick="arMove(${jsq(x.id)},-1)" ${L[i - 1] && !L[i - 1].lock ? '' : 'disabled'}>${ico('arrow_upward')}Su</button><button onclick="arMove(${jsq(x.id)},1)" ${L[i + 1] ? '' : 'disabled'}>${ico('arrow_downward')}Giù</button></div>`}` : ''}</div>
            <div class="bb-act">${x.lock ? `<span title="Sempre accesa">${ico('lock')}</span>` : `<label class="sw"><input type="checkbox" aria-label="${esc(x.s)}" ${x.on ? 'checked' : ''} onchange="arToggle(${jsq(x.id)},this.checked)"><span></span></label>`}</div></div>`; }).join('');
    const top = !saved ? `<section class="card ar-top"><b>Ordine rivisto, non ancora salvato</b><p>Il portale crea già i turni con questo ordine. L’app di prova usa ancora quello vecchio finché non lo salvi.</p><button class="btn primary" onclick="arBest()">Salva questo ordine</button></section>`
        : best ? '' : `<section class="card ar-top"><b>Stai usando un ordine tuo</b><p>È diverso da quello consigliato.</p><button class="btn" onclick="arBest()">Torna al consigliato</button></section>`;
    return top + (R.onlyPortal ? `<div class="banner info"><div><b>Queste regole valgono solo nel portale</b><small>Il Firebase degli infermieri non le accetta ancora nel documento dell’app: vanno pubblicate le sue regole di sicurezza aggiornate.</small></div></div>` : '')
        + card('', '', rows)
        + `<details class="fold"><summary>Fuori dalla classifica: non servono a creare i turni (${AR_OTHER.length})</summary>${AR_OTHER.map(id => BB_BY[id]).filter(Boolean).map(x => `<div class="rowi"><div><b>${esc(x.s)}</b><small>${esc(x.t)}</small></div></div>`).join('')}</details>`
        + note('Quando due regole si scontrano vince quella più in alto. Tocca una regola per leggere perché sta in quel punto, spostarla o cambiarle livello. L’ordine è uno per squadra ed è quello che segue anche «Genera turni» nell’app.');
}
