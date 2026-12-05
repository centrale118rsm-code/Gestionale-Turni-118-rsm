// ═══ CONFIGURAZIONE DEL PORTALE ═══════════════════════════════════════════
// Qui c'è tutto quello che cambia tra le app di PROVA e le UFFICIALI.
// Il giorno del passaggio si sceglie "Ufficiale" in Impostazioni del portale (per ogni squadra):
// prima controlla che i valori della colonna "ufficiale" qui sotto siano giusti.
'use strict';

const PA_VERSION = '1.2.0';
const PA_PW_H = 'afccda6480957f4a304448b4815eb6a31d0194de347722f4e0f6ed0663c34328';   // impronta di "portale118|<password>"
const PA_REMEMBER_DAYS = 7;
const GH = 'centrale118rsm-code';
const PAGES = 'https://centrale118rsm-code.github.io/';

// I due progetti Firebase (gli stessi delle app)
const FB_PROJECTS = {
    aut: { apiKey: 'AIzaSyAMX2ycf_6P3AcBvarVX4XNKbdposkuqgE', authDomain: 'area-personale-autsocc-118-rsm.firebaseapp.com', projectId: 'area-personale-autsocc-118-rsm' },
    inf: { apiKey: 'AIzaSyDCycpsVJus8Mwd-AqaPORZIrFUIyo00VQ', authDomain: 'creazione-turni-118.firebaseapp.com', projectId: 'creazione-turni-118', storageBucket: 'creazione-turni-118.firebasestorage.app', messagingSenderId: '389097635025', appId: '1:389097635025:web:331564551f0e5190a199f0' }
};

// Dove il portale tiene le sue cose (impostazioni, registro delle azioni): progetto autisti
const PA_STORE = { fb: 'aut', col: 'admin_config', settings: 'portale_admin', log: 'portale_admin_log' };

// Elenco degli account (unico per le due app): progetto infermieri
const ACCT = { fb: 'inf', col: 'infermieri26_config', doc: 'prova_settings', field: 'accountsProva', ids: 'infermieri26_identities' };

const TEAMS = {
    aut: {
        name: 'Autisti', one: 'autista', icon: 'local_shipping', color: '#f59e0b',
        prova: {
            label: 'Prova autisti', app: PAGES + 'PROVA-MODIFICHE-TURNI/', repo: GH + '/PROVA-MODIFICHE-TURNI',
            motoreRepo: GH + '/PROVA-MODIFICHE-TURNI', calRepo: GH + '/PROVA-MODIFICHE-TURNI', excel: 'turni.xlsx',
            fb: 'aut', cfgCol: 'admin_config', ns: 'prova_', idsKind: 'doc',
            // dal 04/12/2026 la nuova app autisti salva le aperture come gli infermieri (schermate e tocchi)
            sessions: { col: 'prova_autisti_accessi', kind: 'inf', errDocs: true },   // errori: admin_config/<ns>errori_AAAA-MM-GG
            req: 'richieste_turni', reqAutistiStyle: true, coverage: 'M2 / P2 / N1'
        },
        ufficiale: {
            label: 'Autisti ufficiale', app: PAGES + 'Turni-Autisti-2026-Rsm/', repo: GH + '/Turni-Autisti-2026-Rsm',
            motoreRepo: GH + '/Turni-Autisti-2026-Rsm', calRepo: GH + '/Turni-Autisti-2026-Rsm', excel: 'turni.xlsx',
            fb: 'aut', cfgCol: 'admin_config', ns: '', idsKind: 'doc', toCheck: true,
            // nuova app: autisti_accessi (schermate e tocchi). app_sessions = vecchia app, ferma al 04/12/2026: si legge ancora per lo storico
            sessions: { col: 'autisti_accessi', kind: 'inf', errDocs: true, old: { col: 'app_sessions', kind: 'autUff' } }, req: 'richieste_turni', reqAutistiStyle: true, coverage: 'M2 / P2 / N1'
        }
    },
    inf: {
        name: 'Infermieri', one: 'infermiere', icon: 'medical_services', color: '#ef4444',
        prova: {
            label: 'Prova infermieri', app: PAGES + 'Turni-Infermieri-PROVA/', repo: GH + '/Turni-Infermieri-PROVA',
            // la prova infermieri usa il motore e i calendari dell'app ufficiale
            motoreRepo: GH + '/Turni-Infermieri-2026', calRepo: GH + '/Turni-Infermieri-2026', excel: '',
            fb: 'inf', cfgCol: 'infermieri26_config', ns: 'prova_', idsKind: 'col',
            sessions: { col: 'infermieri26_accessi', kind: 'inf' }, req: 'richieste_infermieri'
        },
        ufficiale: {
            label: 'Infermieri ufficiale', app: PAGES + 'Turni-Infermieri-2026/', repo: GH + '/Turni-Infermieri-2026',
            motoreRepo: GH + '/Turni-Infermieri-2026', calRepo: GH + '/Turni-Infermieri-2026', excel: '',
            fb: 'inf', cfgCol: 'infermieri26_config', ns: 'prova_', idsKind: 'col', toCheck: true,
            sessions: { col: 'infermieri26_accessi', kind: 'inf' }, req: 'richieste_infermieri'
        }
    }
};

// Soglie dei controlli (si cambiano anche da Impostazioni del portale)
const PA_DEFAULT_LIMITS = {
    motoreWarnMin: 120, motoreErrMin: 360,    // minuti senza un giro del motore
    calWarnH: 6, calErrH: 26,                 // ore senza aggiornamento dei calendari
    backupWarnD: 3, backupErrD: 7,            // giorni senza copia di sicurezza
    reqWarnD: 3,                              // giorni di attesa di una richiesta
    readsWarn: 35000, readsErr: 50000         // letture Firebase al giorno contate dalle app
};
const PA_SESS_DAYS = 14;
const PA_SESS_LIGHT_H = 26;          // aggiornamento automatico: aperture delle ultime 26 ore
const PA_AUTO_REFRESH_MIN = 30;       // ogni quanti minuti si aggiorna da solo (se in primo piano)
