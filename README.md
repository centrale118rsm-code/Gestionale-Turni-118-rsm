# Portale Admin 118

Console tecnica delle app Turni Autisti e Turni Infermieri (118 San Marino): controlla che app, motore delle notifiche, calendari Google, Firebase, richieste e copie di sicurezza funzionino, e gestisce account, password e nomi dei dipendenti.

- Si apre all'indirizzo https://centrale118rsm-code.github.io/Gestionale-Turni-118-rsm/ (GitHub Pages, ramo `main`, cartella principale).
- Accesso con password (nel codice c'è solo la sua impronta).
- `js/config.js`: indirizzi delle app di prova e ufficiali, soglie dei controlli. Il passaggio alle app ufficiali si fa da **Impostazioni** nel portale.
- Altri file: `js/core.js` (base, accesso, menu), `js/data.js` (letture Firebase e GitHub), `js/checks.js` (controlli), `js/pages.js` (pagine delle squadre), `js/comuni.js` (account, telefoni, registro, impostazioni), `css/portale.css`.
- Quando cambi un file, aumenta il numero `?v=` accanto al file in `index.html` e `vecchio.html`, così i browser scaricano la versione nuova.

## Portale nuovo (`index.html`)
Stesso accesso e stessi dati del portale di prima, che resta in `vecchio.html`, con sette sezioni (Inizio, Accessi, Persone, Turni, Turni automatici, Giochi, Sistema), ognuna con la sua pagina di ingresso (elenco in `MENU`, js/nuovo/base.js).
Usa i file comuni in `js/` e sostituisce menu e pagine con quelli in `js/nuovo/`; la grafica è in `css/nuovo.css` e, sopra, `css/stile.css` + `js/nuovo/stile.js` (tema scuro/chiaro, barra in basso, animazioni: si caricano per ultimi).

### Turni automatici (`js/auto/`)
- `gt-engine.js`: motore dell'anno, copia di `js/27-motore-turni.js` dell'app autisti di prova.
- `motore.js`: ritocchi e controlli secondo la classifica; `worker.js` lo fa girare fuori dalla pagina. Non leggono e non scrivono su Firebase.
- `regole.js`: regole, ordine consigliato e perché; si salvano in `bibbia_turni`, lo stesso documento delle app. Qui ci sono anche copertura minima e orari dei diurnisti: se cambiano nelle app vanno cambiati anche qui.
- `pagine.js`: pagine, scrittura nei turni (`acWrite`) e annulla (`acUndo`).
