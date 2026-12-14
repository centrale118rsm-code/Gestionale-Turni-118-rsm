// ═══ DERBY DEL 118 (14/12/2026, richiesta di Mat) ══════════════════════════════════════
// Il gioco autisti contro infermieri (cartella derby/ delle app). Le regole stanno nello stesso
// documento dei punti: progetto autisti, derby118/sfida. Valgono per tutti (autisti e infermieri).
//   attivo     false = gioco spento (si guardano solo le classifiche)
//   inTurno    'si' = chi è in turno gioca | 'no' = non gioca | 'min' = al massimo inTurnoMin minuti per turno
'use strict';
PA.derby = null;
const DERBY_REF = async () => (await fdb('aut')).collection('derby118').doc('sfida');
async function derbyLoad() {
    PA.derby = { loading: true };
    try { const s = await (await DERBY_REF()).get(); PA.derby = { doc: s.exists ? s.data() : {} }; }
    catch(e) { PA.derby = { err: e.code || e.message }; }
    if(PA.page === 'derby') renderPage();
}
async function derbySet(patch, msg) {
    const D = PA.derby; if(!D || !D.doc) return;
    D.doc = Object.assign({}, D.doc, patch); renderPage();
    try { await (await DERBY_REF()).set(Object.assign({ regoleAt: new Date().toISOString(), regoleBy: 'Portale Admin' }, patch), { merge: true }); audit('Derby del 118: ' + msg); toast(msg); }
    catch(e) { toast('Non salvato: ' + (e.code || e.message), true); derbyLoad(); }
}
function derbyMin(v) { v = Math.round(+v); if(!(v >= 1 && v <= 120)) { toast('Minuti tra 1 e 120', true); renderPage(); return; } derbySet({ inTurno: 'min', inTurnoMin: v }, 'In turno: massimo ' + v + ' minuti'); }
async function derbyPrize() {
    const t = prompt('Premio della sfida (lo vedono tutti nel Derby):', (PA.derby.doc || {}).premio || ''); if(t === null) return;
    derbySet({ premio: t.trim().slice(0, 300) }, 'Premio salvato');
}
function page_derby() {
    const D = PA.derby; if(!D || D.loading) { if(!D) derbyLoad(); return loading('Carico il Derby…'); }
    if(D.err) return empty('error', 'Non riesco a leggere: ' + esc(D.err), 'err');
    const d = D.doc || {}, on = d.attivo !== false, r = d.inTurno === 'no' || d.inTurno === 'min' ? d.inTurno : 'si', min = +d.inTurnoMin > 0 ? +d.inTurnoMin : 5;
    const st = d.start && d.start.toMillis ? d.start.toMillis() : 0, end = st ? st + 15 * 864e5 : 0;
    const tot = d.tot || {}, gp = d.gp || {}, fmt = n => Math.round(n || 0).toLocaleString('it-IT'), dt = ms => new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    const opt = (k, ic, l) => `<button class="${r === k ? 'on' : ''}" onclick="${k === 'min' ? `derbyMin(${min})` : `derbySet({inTurno:'${k}'},${jsq(k === 'si' ? 'In turno: si gioca' : 'In turno: non si gioca')})`}">${ico(ic)}${l}</button>`;
    return note('Valgono per tutti, autisti e infermieri, appena riaprono il Derby. «In turno» si capisce dal turno scritto nell’app (anche la notte che passa la mezzanotte).')
        + card('Gioco', 'sports_esports', `<div class="bb-row ${on ? '' : 'off'}"><div class="bb-t"><b>Derby del 118 ${on ? 'acceso' : 'spento'}</b><small>${on ? 'Si gioca e i punti contano' : 'Si vedono solo le classifiche, i giochi non partono'}</small></div>
            <div class="bb-act"><label class="sw"><input type="checkbox" ${on ? 'checked' : ''} onchange="derbySet({attivo:this.checked},this.checked?'Derby acceso':'Derby spento')"><span></span></label></div></div>`)
        + card('Chi è in turno', 'schedule', `<div class="seg">${opt('si', 'check_circle', 'Può giocare')}${opt('no', 'block', 'Non può giocare')}${opt('min', 'timer', 'Al massimo ' + min + ' minuti')}</div>
            ${r === 'min' ? `<div class="toolbar" style="margin-top:10px"><label>Minuti per turno <input type="number" min="1" max="120" value="${min}" style="width:70px" onchange="derbyMin(this.value)"></label></div>` : ''}
            ${note(r === 'si' ? 'Nessun limite.' : r === 'no' ? 'Durante il proprio turno il gioco non parte: compare «SEI IN TURNO».' : `Durante il turno si gioca per ${min} minuti in tutto; finiti quelli la partita si chiude e si riprende a fine turno.`)}`)
        + card('Sfida in corso', 'emoji_events', `<div class="bb-row"><div class="bb-t"><b>Autisti ${fmt(tot.A)} · Infermieri ${fmt(tot.I)}</b><small>${gp.A || 0} + ${gp.I || 0} partite · ${st ? dt(st) + ' – ' + dt(end) + (Date.now() >= end ? ' (finita)' : ' (in corso)') : 'parte con la prima partita, dura 15 giorni'}</small></div></div>
            <div class="bb-row"><div class="bb-t"><b>Premio</b><small>${esc(d.premio || 'non scritto')}</small></div><div class="bb-act"><button class="btn ghost" onclick="derbyPrize()">${ico('edit')}Cambia</button></div></div>
            <div class="row-act"><button class="btn ghost" onclick="derbyLoad()">${ico('refresh')}Aggiorna</button></div>`)
        + note('La nuova sfida (punti a zero) si fa dal Derby, area admin (password 1993).');
}
