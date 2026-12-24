// Fa i conti fuori dalla pagina (vedi motore.js): riceve i dati, risponde con la proposta. Non legge e non scrive su Firebase.
'use strict';
importScripts('gt-engine.js?v=1', 'motore.js?v=1');
self.onmessage = e => {
    try { postMessage({ ok: e.data.what === 'check' ? AutoMotore.check(e.data.S) : AutoMotore.create(e.data.S, p => postMessage({ p })) }); }
    catch(x) { postMessage({ err: String(x && x.message || x) }); }
};
