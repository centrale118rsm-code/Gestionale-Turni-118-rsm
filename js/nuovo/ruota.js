// ═══ RUOTA DELLA SFIGA: quante volte ognuno capita nella prima fascia, in mezzo o alla fine ═══
// Le app salvano ogni estrazione nella sessione di chi gira la ruota (campo wheelLog):
// { t, mode:'slots'|'random', winner, slot:'19:45 - 23:20', n, by }. Le fasce sono sempre tre e
// l'ultima finisce sempre alle 06:30, quindi la posizione si ricava dagli orari salvati.
'use strict';

const BANDS = [{ l: 'Prima fascia', s: 'Prima', d: 'a inizio turno', c: '#b3a1e8' }, { l: 'Fascia di mezzo', s: 'Mezzo', d: 'nel cuore della notte', c: '#7a58c9' }, { l: 'Fascia finale', s: 'Finale', d: 'fino alle 06:30', c: '#37207a' }];
PA.wheel = {}; PA.wP = 0; PA.wRedo = true; PA.wSort = 'tot'; PA.wAll = false;

function bandOf(slot) {
    const m = /(\d\d):(\d\d)\s*-\s*(\d\d):(\d\d)/.exec(slot || ''); if(!m) return -1;
    const a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4], len = (b - a + 1440) % 1440; let left = (390 - b + 1440) % 1440; if(left > 1430) left = 0;
    return len ? Math.max(0, Math.min(2, 2 - Math.round(left / len))) : -1;
}
async function wheelLoad(k, force) {
    if(PA.wheel[k] && !force) return; PA.wheel[k] = { loading: true };
    try {
        const C = T(k), db = await fdb(C.fb), not = PA.mode[k] === 'prova' ? 'ufficiale' : 'prova';
        const q = await db.collection(C.sessions.col).where('wheelSpins', '>', 0).limit(1000).get();
        const S = q.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(s => sessApp(k, s) !== not && !/Headless/i.test(s.userAgent || ''));
        PA.wheel[k] = { draws: wheelDraws(S, k), fun: S.flatMap(s => (s.wheelLog || []).filter(w => w && w.winner && w.mode !== 'slots').map(w => ({ k, t: w.t, n: w.winner, by: w.by || s.identity || '' }))) };
    } catch(e) { PA.wheel[k] = { err: e.code || e.message }; }
    if(PA.page === 'ruota' || PA.person) rerender();
}
// estrazioni: tre fasce di fila dalla stessa persona = un'estrazione
function wheelDraws(S, k) {
    const out = [];
    S.forEach(s => { let cur = null;
        (s.wheelLog || []).filter(w => w && w.winner && w.mode === 'slots').sort((a, b) => a.t - b.t).forEach(w => { const i = bandOf(w.slot); if(i < 0) return;
            if(!cur || cur.b[i] || i === 0 || w.t - cur.end > 6e5) { const prev = cur; cur = { k, t: w.t, end: w.t, by: w.by || s.identity || '', b: [null, null, null] }; out.push(cur);
                cur.prev = prev && w.t - prev.end < 6e5 ? prev : null; }
            cur.b[i] = { n: w.winner, slot: w.slot, auto: w.n === 1 }; cur.end = w.t; });
    });
    // rifatta = la stessa persona ha rigirato entro 10 minuti con almeno due degli stessi nomi
    out.forEach(d => { if(d.prev) { const a = new Set(d.prev.b.filter(Boolean).map(x => x.n)); if(d.b.filter(x => x && a.has(x.n)).length >= Math.min(2, a.size)) d.prev.redone = true; } delete d.prev; });
    return out.sort((a, b) => b.t - a.t);
}
function wheelCount(draws) {
    const P = {}; draws.forEach(d => d.b.forEach((x, i) => { if(!x) return; const key = nameKey(x.n), p = P[key] = P[key] || { k: d.k, n: x.n, b: [0, 0, 0], tot: 0, last: 0 }; p.b[i]++; p.tot++; p.last = Math.max(p.last, d.t); })); return P;
}
function wBar(b, mx) { const t = b[0] + b[1] + b[2]; return `<div class="wb" data-tip="${BANDS.map((x, i) => x.s + ' ' + b[i]).join(', ')}" tabindex="0"><div style="width:${t / mx * 100}%">${b.map((n, i) => n ? `<i style="flex:${n};background:${BANDS[i].c}"></i>` : '').join('')}</div></div>`; }
function wheelTeam(k) {
    const W = PA.wheel[k]; if(!W) { wheelLoad(k); return card(TEAMS[k].name, '', loading()); }
    if(W.loading) return card(TEAMS[k].name, '', loading()); if(W.err) return card(TEAMS[k].name, '', empty('error', 'Non riesco a leggere: ' + esc(W.err), 'err'));
    const from = PA.wP ? day0(PA.wP - 1) : 0, ds = W.draws.filter(d => d.t >= from && (PA.wRedo || !d.redone)), L = Object.values(wheelCount(ds));
    const i = +PA.wSort; L.sort(PA.wSort === 'tot' ? (a, b) => b.tot - a.tot || a.n.localeCompare(b.n) : PA.wSort === 'nome' ? (a, b) => a.n.localeCompare(b.n) : (a, b) => b.b[i] - a.b[i] || b.tot - a.tot);
    const mx = Math.max(1, ...L.map(p => p.tot)), got = new Set(L.map(p => nameKey(p.n))), never = activePeople(k).filter(n => !got.has(nameKey(n)));
    const often = p => { const m = Math.max(...p.b), w = p.b.map((x, j) => x === m ? j : -1).filter(j => j >= 0); return p.tot < 2 || w.length > 1 ? '<span class="muted">—</span>' : BANDS[w[0]].s; };
    const th = (id, l) => `<span><button class="sort${String(PA.wSort) === String(id) ? ' on' : ''}" onclick="PA.wSort='${id}';rerender()">${l}</button></span>`;
    return card(`${TEAMS[k].name} <span class="cnt">${plur(ds.length, 'estrazione', 'estrazioni')}</span>`, '', L.length ? `<div class="tbl t-wh"><div class="tr th">${th('nome', 'Operatore')}${th(0, 'Prima')}${th(1, 'Mezzo')}${th(2, 'Finale')}${th('tot', 'Totale')}<span></span><span>Più spesso</span><span>Ultima volta</span></div>
            ${L.map(p => `<div class="tr"><span>${who(k, p.n)}</span>${p.b.map((n, j) => `<span data-l="${BANDS[j].s}" class="num${n ? '' : ' zero'}">${n}</span>`).join('')}<span data-l="Totale" class="num"><b>${p.tot}</b></span><span class="wide">${wBar(p.b, mx)}</span><span data-l="Più spesso">${often(p)}</span><span data-l="Ultima" class="muted">${dayLbl(p.last)}</span></div>`).join('')}</div>
            ${never.length ? `<p class="muted">Mai usciti: ${never.map(n => esc(nice(n))).join(', ')}</p>` : ''}`
        : empty('casino', `Nessuna fascia estratta dagli ${TEAMS[k].name.toLowerCase()} ${PA.wP ? 'in questo periodo' : 'finora'}.${W.fun.length ? ` La ruota è stata girata ${plur(W.fun.length, 'volta', 'volte')}, ma in modalità «per ridere», che non assegna fasce.` : ''}`));
}
function page_ruota() {
    const from = PA.wP ? day0(PA.wP - 1) : 0, W = ks().map(k => PA.wheel[k]).filter(w => w && w.draws), ds = W.flatMap(w => w.draws).filter(d => d.t >= from).sort((a, b) => b.t - a.t), fun = W.flatMap(w => w.fun).filter(x => x.t >= from).sort((a, b) => b.t - a.t);
    const redo = ds.filter(d => d.redone).length, shown = PA.wAll ? ds : ds.slice(0, 15), cell = x => x ? `${esc(nice(x.n))}<small>${esc(x.slot)}${x.auto ? ' · rimasto solo' : ''}</small>` : '<span class="muted">—</span>';
    const cnt = l => { const c = {}; l.forEach(n => c[n] = (c[n] || 0) + 1); const e = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 10), m = e.length ? e[0][1] : 1; return e.length ? `<div class="bars">${e.map(([n, v]) => `<div class="bar"><span>${esc(nice(n))}</span><i style="width:${v / m * 100}%"></i><b>${v}</b></div>`).join('')}</div>` : empty('casino', 'Ancora nessuno.'); };
    return `<div class="toolbar">${segBtns(PA.wP, [[0, 'Da sempre'], [90, '3 mesi'], [30, '30 giorni'], [7, '7 giorni']], 'PA.wP=$;rerender()')}${redo ? `<label class="chkbox"><input type="checkbox" ${PA.wRedo ? 'checked' : ''} onchange="PA.wRedo=this.checked;rerender()"> Conta anche le estrazioni rifatte (${redo})</label>` : ''}<button class="btn ghost" onclick="ks().forEach(k=>wheelLoad(k,true));rerender()">Rileggi</button></div>
        ${legend(BANDS.map(b => [b.c, b.l + ', ' + b.d]))}
        ${ks().map(wheelTeam).join('')}
        ${ds.length ? card('Tutte le estrazioni', '', `<div class="tbl t-dr"><div class="tr th"><span>Quando</span><span>Prima</span><span>Mezzo</span><span>Finale</span><span>Chi ha girato</span></div>${shown.map(d => `<div class="tr"><span>${when(d.t)} ${ks().length > 1 ? teamTag(d.k) : ''}${d.redone ? '<small>' + pill('rifatta subito dopo', 'warn') + '</small>' : ''}</span><span data-l="Prima">${cell(d.b[0])}</span><span data-l="Mezzo">${cell(d.b[1])}</span><span data-l="Finale">${cell(d.b[2])}</span><span data-l="Ha girato" class="muted">${esc(nice(d.by) || '—')}</span></div>`).join('')}</div>${ds.length > shown.length ? `<button class="btn ghost" onclick="PA.wAll=true;rerender()">Mostra tutte (${ds.length})</button>` : ''}`) : ''}
        <div class="grid2">${card('Chi gira la ruota', '', cnt(ds.map(d => d.by || '?').concat(fun.map(x => x.by || '?'))))}${card(`Usciti «per ridere» <span class="cnt">${fun.length}</span>`, '', cnt(fun.map(x => x.n)))}</div>
        ${note('Contano le fasce che la ruota ha assegnato, non i turni fatti davvero: se poi vi siete scambiati la fascia, qui non si vede.')}`;
}
