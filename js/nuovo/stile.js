// ═══ STILE (24/12/2026) · tema, barra in basso, menu a icone, animazioni ══════
// Si carica per ultimo: riscrive solo renderNav e teamCols e aggiunge gli effetti a renderPage. Nessun dato cambia.
'use strict';

const fermo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
TEAMS.aut.color = 'var(--aut)'; TEAMS.inf.color = 'var(--inf)';
BANDS.forEach((b, i) => { b.c = `var(--b${i + 1})`; });
const secCol = c => `var(--s-${c.id}, var(--s-home))`;

// ── tema scuro o chiaro (parte scuro, la scelta resta sul dispositivo; index.html lo applica prima di disegnare) ──
function temaSegna() {
    const s = document.documentElement.dataset.tema !== 'chiaro', b = $('#tema');
    if(b) { b.innerHTML = ico(s ? 'light_mode' : 'dark_mode'); b.title = s ? 'Passa al tema chiaro' : 'Passa al tema scuro'; b.setAttribute('aria-label', b.title); }
    const m = document.querySelector('meta[name=theme-color]'); if(m) m.content = s ? '#0d0e10' : '#cfd4d3';
}
function temaCambia() {
    const R = document.documentElement, t = R.dataset.tema === 'chiaro' ? 'scuro' : 'chiaro', set = () => { R.dataset.tema = t; try { localStorage.setItem('pa_tema', t); } catch(e) {} temaSegna(); };
    if(!document.startViewTransition || fermo()) return set();
    const r = $('#tema').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(set).ready.then(() => R.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
}

// ── menu a icone sul PC, barra in basso ovunque ──
let navCat = '';
renderNav = function() {
    const cur = curPage();
    $('#nav').innerHTML = MENU.map(c => { const on = c === cur.cat, one = c.p.length === 1;
        return `<div class="ncat${on ? ' on' : ''}" style="--sec:${secCol(c)}"><button class="ncat-b" ${one ? '' : `aria-expanded="${on}"`} onclick="go('${c.go}')">${ico(c.ic)}<span>${c.l}</span><em class="nb" data-nb="${c.id}"></em></button>
            ${on && !one ? `<div class="nsub${navCat === c.id ? '' : ' apre'}">${c.p.map(([id, l, ic]) => `<button class="nsub-b${id === cur.id ? ' on' : ''}" ${id === cur.id ? 'aria-current="page"' : ''} onclick="go('${id}')">${ico(ic)}<span>${l}</span><em class="nb" data-nb="p-${id}"></em></button>`).join('')}</div>` : ''}</div>`; }).join('');
    const B = $('#bottom');
    if(!B.firstChild) B.innerHTML = MENU.map(c => `<button class="dk" data-c="${c.id}" style="--sec:${secCol(c)}" onclick="go('${c.go}')"><span class="dk-i">${ico(c.ic)}</span><span>${c.sh || c.l}</span><em class="nb" data-nb="${c.id}"></em></button>`).join('') + '<div class="dk-live" id="dk-live"></div>';
    B.querySelectorAll('.dk').forEach(b => { const on = b.dataset.c === cur.cat.id; b.classList.toggle('on', on); b.classList.toggle('salta', on && !!navCat && navCat !== cur.cat.id); if(on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    navCat = cur.cat.id; updateBadges(); liveDraw();
};

// chi è dentro adesso, uno alla volta, nella barra del PC
let liveI = 0, liveK = '';
const liveList = () => ['aut', 'inf'].flatMap(k => PA.data[k] ? PA.data[k].real.filter(s => s.online && s.who).map(s => ({ k, s })) : []);
function liveDraw(step) {
    const b = $('#dk-live'); if(!b) return; const l = liveList(); if(step) liveI += step;
    const x = l.length ? l[liveI = ((liveI % l.length) + l.length) % l.length] : null, key = x ? x.k + x.s.who + sessDur(x.s) + l.length : 'vuoto'; if(key === liveK) return; liveK = key;
    b.innerHTML = x ? `<button class="dl-p gira" onclick="go('accessi')" aria-label="Chi è dentro adesso">${avatar(x.k, x.s.who, true)}<span><b>${esc(nice(x.s.who))}</b><small>${TEAMS[x.k].name}, da ${sessDur(x.s)}</small></span></button>${l.length > 1 ? `<button class="dl-n" onclick="liveDraw(-1)" aria-label="Precedente">${ico('chevron_left')}</button><button class="dl-n" onclick="liveDraw(1)" aria-label="Successivo">${ico('chevron_right')}</button>` : ''}`
        : `<button class="dl-p" onclick="go('accessi')"><span class="av" style="--tc:var(--text-3)">${ico('person')}</span><span><b>Nessuno dentro</b><small>nelle app dei turni</small></span></button>`;
}
setInterval(() => { const b = $('#dk-live'); if(b && !document.hidden && b.offsetWidth && !b.matches(':hover, :focus-within') && !fermo()) liveDraw(1); }, 5000);

// ── grafico ad area: una linea morbida per squadra (stessi numeri delle colonne di prima) ──
const colsBase = teamCols;
function lineaMorbida(v) {   // cubica monotona: la curva non supera mai i valori veri
    const n = v.length, d = v.slice(1).map((y, i) => y - v[i]), m = v.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return (X, Y) => `M${X(0)},${Y(v[0])}` + d.map((_, i) => `C${X(i + 1 / 3)},${Y(v[i] + m[i] / 3)} ${X(i + 2 / 3)},${Y(v[i + 1] - m[i + 1] / 3)} ${X(i + 1)},${Y(v[i + 1])}`).join('');
}
teamCols = function(rows, unit) {
    const show = ks(), mx = Math.max(0, ...rows.flatMap(r => show.map(k => r[k] || 0))), n = rows.length; if(n < 7 || !mx) return colsBase(rows, unit);
    const X = i => +((i + .5) / n * 100).toFixed(3), Y = y => +(100 - y / mx * 100).toFixed(2);
    return `<div class="area"><span class="mx">${mx}</span><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[0, 50, 100].map(y => `<line class="gr" x1="0" x2="100" y1="${y}" y2="${y}"/>`).join('')}
        ${show.map(k => { const p = lineaMorbida(rows.map(r => r[k] || 0))(X, Y), id = 'sf-' + k + unit.length; return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${TEAMS[k].color};stop-opacity:.42"/><stop offset="1" style="stop-color:${TEAMS[k].color};stop-opacity:.02"/></linearGradient></defs><path d="${p}L${X(n - 1)},100L${X(0)},100Z" fill="url(#${id})"/><path class="ln" d="${p}" style="stroke:${TEAMS[k].color}"/>`; }).join('')}</svg>
        <div class="cols" style="--n:${n}">${rows.map((r, i) => `<div class="col" tabindex="0" data-tip="${esc(r.tip || r.l)}: ${show.map(k => (r[k] || 0) + ' ' + TEAMS[k].name.toLowerCase()).join(', ')}">${show.map(k => `<i class="pt" style="top:calc(var(--h) * ${(1 - (r[k] || 0) / mx).toFixed(4)});background:${TEAMS[k].color}"></i>`).join('')}<span>${n > 14 && i % 3 ? '' : esc(r.l)}</span></div>`).join('')}</div></div>
        ${show.length > 1 ? legend(show.map(k => [TEAMS[k].color, TEAMS[k].name])) : ''}<span class="sr">${esc(unit)}</span>`;
};

// ── effetti sulla pagina ──
function conta(el) {         // i numeri salgono fino al valore vero
    const t = el.textContent, n = /^\d{1,3}(\.\d{3})*$|^\d+$/.test(t.trim()) ? +t.replace(/\./g, '') : 0; if(n < 2) return;
    const dot = t.includes('.'), t0 = performance.now(), D = 750, f = now => { const p = Math.min(1, (now - t0) / D), v = Math.round(n * (1 - Math.pow(1 - p, 4))); el.textContent = p < 1 ? (dot ? v.toLocaleString('it-IT') : v) : t; if(p < 1 && el.isConnected) requestAnimationFrame(f); };
    requestAnimationFrame(f);
}
let entrata = '', segPrima = [], segCorre = {}, entraT = 0;
const paginaBase = renderPage;
renderPage = function() {
    const box = $('#content'), P = curPage();
    paginaBase();
    $('#main').style.setProperty('--sec', secCol(P.cat));
    if(!PA.person) $('#page-title').innerHTML = `<span class="pt-i">${ico(P.ic || P.cat.ic)}</span>${esc(P.l)}`;
    else $('#page-title').innerHTML = `<span class="pt-i">${ico('badge')}</span>Scheda`;
    box.querySelectorAll('.hub-r').forEach(r => { const m = /go\('([^']+)'\)/.exec(r.getAttribute('onclick') || ''), p = m && MPAGE[m[1]]; if(p) r.style.setProperty('--sec', secCol(p.cat)); });
    const wait = !!box.querySelector('.spin'), key = [P.id, PA.person, PA.person ? PA.ptab : '', wait].join('|'), nuova = key !== entrata, stessa = key.split('|').slice(0, 2).join() === entrata.split('|').slice(0, 2).join(); entrata = key;
    clearTimeout(entraT); box.classList.remove('entra');
    if(!fermo()) {
        if(nuova) {
            [box, ...box.querySelectorAll('.no-seg, .no-seg1, .hub, .chks, .todo, .tbl, .card, .rank, .names')].forEach(l => [...l.children].forEach((c, i) => c.style.setProperty('--i', i)));
            box.classList.add('entra'); entraT = setTimeout(() => box.classList.remove('entra'), 1500);
            box.querySelectorAll('.kpi b, .dz-kpi b, .tp-n b, .m-side b').forEach(conta);
            if(!stessa) { const t = document.querySelector('.top'); t.classList.remove('cambia'); void t.offsetWidth; t.classList.add('cambia'); }
        }
        // la scelta scorre dal pulsante di prima a quello nuovo
        const seg = [...document.querySelectorAll('#page-sub .seg, #content .seg')].map(s => { const o = s.querySelector('.on'); return o ? { s, n: s.children.length + s.textContent, x: o.offsetLeft, y: o.offsetTop, w: o.offsetWidth, h: o.offsetHeight } : null; });
        seg.forEach((a, i) => { const b = segPrima[i]; const c = segCorre[i], fa = c ? performance.now() - c.t0 : 1e9, segue = c && c.n === (a && a.n) && fa < 320;   // ridisegnata a metà strada: riprende da dov'era
            if(!a || !b || a.n !== b.n || !b.w) return;
            const da = a.x !== b.x || a.y !== b.y ? b : segue ? c.da : null; if(!da) return;
            const gia = da === b ? 0 : fa; if(!gia) segCorre[i] = { n: a.n, da, t0: performance.now() };
            const t = document.createElement('i'); t.className = 'seg-t'; a.s.appendChild(t); a.s.classList.add('slide'); const k = q => ({ transform: `translate(${q.x}px,${q.y}px)`, width: q.w + 'px', height: q.h + 'px' }), end = () => { t.remove(); a.s.classList.remove('slide'); };
            const an = t.animate([k(da), k(a)], { duration: 340, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'both' }); an.currentTime = gia; an.onfinish = an.oncancel = end; });
        segPrima = seg.map(a => a && { n: a.n, x: a.x, y: a.y, w: a.w, h: a.h });
    }
    liveDraw();
};
temaSegna();
