// ═══ CHAT E NOTE: le conversazioni e le note dei giorni scritte nelle app (05/12/2026, richiesta di Mat) ═══
// Le app tengono tutto in due documenti per squadra (stessi nomi nelle due app):
//  • <cfgCol>/<ns>chat  → { conv: { id: { name, members, group } }, msg: { id: { c, a, t, at } } }
//  • <cfgCol>/<ns>prefs → campo noteCoordinatore: { id: { author, authorName, to, date, text, pref, status, createdAt } }
// Si leggono SOLO quando si apre questa pagina (2 letture Firebase) o col tasto Aggiorna qui: niente letture in più nel giro normale.
// Il portale le legge e basta: non scrive e non segna niente come letto.
'use strict';

PA.cn = {}; PA.cnTab = 'chat'; PA.cnConv = null; PA.cnQ = ''; PA.cnWho = '';
const cnKey = () => PA.team + '|' + (PA.mode[PA.team] || 'prova');
const cnName = k => k === 'COORD' ? 'Coordinatore' : k === 'ALL' ? 'Tutti' : String(k || '—').toLowerCase().replace(/(^|[\s'’-])(\S)/g, (m, a, b) => a + b.toUpperCase());
const cnWhen = iso => { const t = ms(iso); return t ? new Date(t).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
const cnDay = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'senza giorno';

async function loadChatNotes(force) {
    const key = cnKey(), k = PA.team;
    if(PA.cn[key] && (PA.cn[key].pending || !force)) return;
    PA.cn[key] = { pending: true };
    try {
        const [c, p] = await Promise.all([cfgDoc(k, 'chat').then(r => r.get()), cfgDoc(k, 'prefs').then(r => r.get())]);
        const cd = c.exists ? c.data() || {} : {}, raw = p.exists ? (p.data() || {}).noteCoordinatore || {} : {};
        const conv = {}, msgs = [];
        Object.entries(cd.conv || {}).forEach(([id, x]) => { if(x && Array.isArray(x.members) && x.members.length) conv[id] = Object.assign({ id, msgs: [] }, x); });
        Object.entries(cd.msg || {}).forEach(([id, m]) => { if(m && m.c && m.a && typeof m.t === 'string') msgs.push(Object.assign({ id }, m)); });
        msgs.sort((a, b) => String(a.at).localeCompare(String(b.at)));
        msgs.forEach(m => { (conv[m.c] = conv[m.c] || { id: m.c, members: [m.a], msgs: [], lost: true }).msgs.push(m); });
        const notes = Object.entries(raw).filter(([, n]) => n && typeof n === 'object' && n.author).map(([id, n]) => Object.assign({ id, to: 'COORD', date: '', text: '', status: 'nuova' }, n, { id }));
        PA.cn[key] = { at: Date.now(), conv: Object.values(conv), notes };
        if(!force) audit('Aperte le chat e le note', k);
    } catch(e) { console.error('Chat e note', e); PA.cn[key] = { at: Date.now(), err: String(e.code || e.message || e) }; }
    if(PA.page === 'chat') rerender();
}

function cnTitle(c) {
    if(c.members.length === 1) return 'Appunti personali di ' + cnName(c.members[0]);
    return c.name ? c.name : c.members.map(cnName).join(' e ');
}
const cnLast = c => c.msgs.length ? c.msgs[c.msgs.length - 1] : null;

function page_chat() {
    const k = PA.team, D = PA.cn[cnKey()];
    if(!D) { loadChatNotes(); return loading('Carico chat e note…'); }
    if(D.pending) return loading('Carico chat e note…');
    if(D.err) return empty('error', 'Chat e note non lette: ' + esc(D.err) + ` <button class="btn sm" onclick="loadChatNotes(true)">${ico('refresh')}Riprova</button>`, 'err');
    const seg = [['chat', 'forum', 'Chat', D.conv.filter(c => c.msgs.length).length], ['note', 'sticky_note_2', 'Note dei giorni', D.notes.length]]
        .map(([v, ic, l, n]) => `<button class="${PA.cnTab === v ? 'on' : ''}" onclick="PA.cnTab='${v}';PA.cnConv=null;PA.cnWho='';rerender()">${ico(ic)}${l} <em class="cn-n">${n}</em></button>`).join('');
    const top = `${note(`Qui vedi <b>tutte</b> le chat e le note scritte nell’app ${esc(TEAMS[k].name.toLowerCase())} (${esc(T(k).label)}), anche quelle private tra colleghi. Il portale le legge soltanto: non scrive, non le segna come lette e nessuno se ne accorge dall’app. I messaggi più vecchi di 120 giorni l’app li cancella da sola. Dati delle ${new Date(D.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}.`)}
        <div class="toolbar"><div class="seg">${seg}</div>
            <div class="search">${ico('search')}<input type="search" placeholder="Cerca nel testo o nei nomi" value="${esc(PA.cnQ)}" oninput="PA.cnQ=this.value;rerender();const i=document.querySelector('.search input');i.focus();i.setSelectionRange(i.value.length,i.value.length)"></div>
            <button class="btn sm" onclick="loadChatNotes(true)">${ico('refresh')}Rileggi</button></div>`;
    return top + (PA.cnTab === 'note' ? cnNotesHtml(D) : PA.cnConv ? cnConvHtml(D) : cnListHtml(D));
}

function cnListHtml(D) {
    const q = PA.cnQ.trim().toLowerCase();
    const people = [...new Set([].concat(...D.conv.map(c => c.members)))].sort((a, b) => cnName(a).localeCompare(cnName(b), 'it'));
    let list = D.conv.filter(c => c.msgs.length && (!PA.cnWho || c.members.includes(PA.cnWho)));
    if(q) list = list.filter(c => (cnTitle(c) + ' ' + c.members.map(cnName).join(' ')).toLowerCase().includes(q) || c.msgs.some(m => m.t.toLowerCase().includes(q)));
    list.sort((a, b) => String((cnLast(b) || {}).at).localeCompare(String((cnLast(a) || {}).at)));
    const nMsg = D.conv.reduce((a, c) => a + c.msgs.length, 0), act = new Set(D.conv.filter(c => c.msgs.length).flatMap(c => c.members)).size;
    const sel = `<select class="sel" onchange="PA.cnWho=this.value;rerender()"><option value="">Tutte le persone</option>${people.map(p => `<option value="${esc(p)}"${p === PA.cnWho ? ' selected' : ''}>${esc(cnName(p))}</option>`).join('')}</select>`;
    return `<div class="kpis">${kpi('forum', list.length, 'Conversazioni', PA.cnWho || q ? 'con questi filtri' : 'con almeno un messaggio', 'info')}${kpi('chat', fmtN(nMsg), 'Messaggi', 'in tutto', 'info')}${kpi('group', act, 'Persone', 'che usano la chat', 'info')}</div>
        ${card('Conversazioni, dalla più recente', 'forum', list.length ? `<div class="cn-list">${list.map(c => { const l = cnLast(c), hit = q ? c.msgs.filter(m => m.t.toLowerCase().includes(q)).length : 0;
            return `<button class="cn-row" onclick="PA.cnConv=${jsq(c.id)};rerender();window.scrollTo(0,0)"><span class="av" style="--tc:${TEAMS[PA.team].color}">${ico(c.members.length === 1 ? 'edit_note' : c.members.length > 2 || c.group ? 'groups' : 'person')}</span>
                <div><b>${esc(cnTitle(c))}</b><small>${c.members.length > 2 || c.name ? esc(c.members.map(cnName).join(', ')) + ' · ' : ''}${c.msgs.length} ${c.msgs.length === 1 ? 'messaggio' : 'messaggi'}${hit ? ' · ' + hit + ' con “' + esc(PA.cnQ.trim()) + '”' : ''}</small>
                <span class="cn-prev">${esc(cnName(l.a))}: ${esc(l.t.slice(0, 120))}</span></div><time>${esc(cnWhen(l.at))}</time></button>`; }).join('')}</div>` : empty('forum', 'Nessuna conversazione' + (PA.cnWho || q ? ' con questi filtri' : '')), sel)}`;
}

function cnConvHtml(D) {
    const c = D.conv.find(x => x.id === PA.cnConv); if(!c) { PA.cnConv = null; return cnListHtml(D); }
    const q = PA.cnQ.trim().toLowerCase(); let day = '';
    const body = c.msgs.map(m => {
        const d = (m.at || '').slice(0, 10), sep = d !== day ? `<div class="cn-day">${esc(cnDay(d))}</div>` : ''; day = d;
        const i = c.members.indexOf(m.a), hit = q && m.t.toLowerCase().includes(q);
        return `${sep}<div class="cn-msg${i > 0 ? ' r' : ''}${hit ? ' hit' : ''}"><b>${esc(cnName(m.a))}</b><p>${esc(m.t)}</p><time>${esc(new Date(ms(m.at)).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }))}</time></div>`;
    }).join('');
    return card(esc(cnTitle(c)), c.members.length > 2 ? 'groups' : 'forum', `<div class="muted cn-mem">Nella chat: ${esc(c.members.map(cnName).join(', '))} · ${c.msgs.length} ${c.msgs.length === 1 ? 'messaggio' : 'messaggi'}</div><div class="cn-conv">${body}</div>`,
        `<button class="btn sm ghost" onclick="PA.cnConv=null;rerender()">${ico('arrow_back')}Tutte le chat</button>`);
}

const CN_PREF = { M: 'Mattina', P: 'Pomeriggio', N: 'Notte', R: 'Riposo' };
const CN_ST = { nuova: ['nuova', 'warn'], vista: ['vista', 'info'], fatta: ['gestita', 'ok'] };
function cnNotesHtml(D) {
    const q = PA.cnQ.trim().toLowerCase();
    const who = n => n.author === 'COORD' ? 'Coordinatore' + (n.authorName ? ' (' + n.authorName + ')' : '') : cnName(n.author);
    const people = [...new Set(D.notes.flatMap(n => [n.author, n.to]).filter(x => x && x !== 'ALL'))].sort((a, b) => cnName(a).localeCompare(cnName(b), 'it'));
    const list = D.notes.filter(n => !PA.cnWho || n.author === PA.cnWho || n.to === PA.cnWho)
        .filter(n => !q || [n.text, who(n), cnName(n.to)].some(x => String(x || '').toLowerCase().includes(q)))
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const sel = `<select class="sel" onchange="PA.cnWho=this.value;rerender()"><option value="">Tutte le persone</option>${people.map(p => `<option value="${esc(p)}"${p === PA.cnWho ? ' selected' : ''}>${esc(cnName(p))}</option>`).join('')}</select>`;
    const nC = D.notes.filter(n => n.to === 'COORD').length, nOpen = D.notes.filter(n => n.to === 'COORD' && n.status !== 'fatta').length;
    return `<div class="kpis">${kpi('sticky_note_2', D.notes.length, 'Note', 'in tutto', 'info')}${kpi('support_agent', nC, 'Al coordinatore', nOpen + ' da gestire', nOpen ? 'warn' : 'ok')}${kpi('campaign', D.notes.filter(n => n.to === 'ALL').length, 'A tutti', '', 'info')}${kpi('lock', D.notes.filter(n => n.to !== 'ALL' && n.to !== 'COORD').length, 'A un collega', 'private', 'info')}</div>
        ${card('Note per giorno', 'sticky_note_2', list.length ? `<div class="tbl cn-tbl"><div class="tr th"><span>Giorno</span><span>Da → a</span><span>Nota</span><span>Stato</span></div>${list.map(n => {
            const st = n.to === 'COORD' ? CN_ST[n.status] || [n.status, ''] : n.to === 'ALL' ? ['a tutti', 'info'] : [n.status === 'vista' ? 'letta' : 'privata', 'muted'];
            return `<div class="tr"><span><b>${esc(cnDay(n.date))}</b>${n.pref && CN_PREF[n.pref] ? `<small>preferisce ${esc(CN_PREF[n.pref].toLowerCase())}</small>` : ''}</span><span>${esc(who(n))}<small>→ ${esc(n.to === 'COORD' ? 'coordinatore' : n.to === 'ALL' ? 'tutti' : cnName(n.to))}</small></span><span class="cn-txt">${esc(n.text)}${n.createdAt ? `<small>scritta ${esc(cnWhen(n.createdAt))}</small>` : ''}</span><span>${pill(st[0], st[1])}</span></div>`; }).join('')}</div>` : empty('sticky_note_2', 'Nessuna nota' + (PA.cnWho || q ? ' con questi filtri' : '')), sel)}`;
}
