import { Chess } from './chess.js';
import { Board } from './board.js';
import { Engine, LIVELLI, mossaAvversario } from './engine.js';
import { LEZIONI } from './lessons.js';
import * as C from './coach.js';

const $ = s => document.querySelector(s);
const app = $('#app');
// durata delle animazioni in millisecondi
const LENTA = 1800, MIA = 600, PAUSA = 900;
const attesa = ms => new Promise(ok => setTimeout(ok, ms));
const testo = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

const AIUTI = [
  { nome: 'Guidato', desc: 'ti dico la mossa e perché' },
  { nome: 'Suggerito', desc: 'ti dico il pezzo e l\'idea' },
  { nome: 'Principi', desc: 'solo un indizio; aiuto se lo chiedi' },
  { nome: 'Controllo', desc: 'ti fermo solo sugli errori gravi' },
  { nome: 'Da solo', desc: 'nessun aiuto, analisi alla fine' },
];

// ---------- salvataggi ----------
const base = { aiuto: 1, auto: true, avv: 1, colore: 'w', fatte: {}, finestra: [], guidate: 0, partita: null };
let S = { ...base };
try { S = { ...base, ...JSON.parse(localStorage.getItem('scacchi') || '{}') }; } catch { /* memoria non disponibile */ }
const salva = () => { try { localStorage.setItem('scacchi', JSON.stringify(S)); } catch { /* idem */ } };

let engine;
const motore = () => (engine ||= new Engine());
let token = 0; // invalida le risposte del motore quando si cambia schermata

function schermata(html) {
  token++;
  app.innerHTML = html;
  window.scrollTo(0, 0);
}
const su = (sel, f) => app.querySelectorAll(sel).forEach(el => el.addEventListener('click', () => f(el)));
const testata = titolo => `<header><button class="indietro" aria-label="Indietro">‹</button><h1>${titolo}</h1></header>`;

// ---------- home ----------
function home() {
  const fatte = LEZIONI.filter(l => S.fatte[l.id]).length;
  schermata(`
    <header class="home"><h1>♞ Scacchi</h1><p>Impara giocando</p></header>
    <nav class="menu">
      ${S.partita ? '<button data-v="riprendi"><b>▶ Riprendi la partita</b><span>Continua da dove eri</span></button>' : ''}
      <button data-v="lezioni"><b>📖 Le basi</b><span>Come si muovono i pezzi · ${fatte}/${LEZIONI.length} lezioni fatte</span></button>
      <button data-v="maestro"><b>🎓 Gioca col maestro</b><span>Il tuo aiuto: ${S.aiuto}. ${AIUTI[S.aiuto - 1].nome}</span></button>
      <button data-v="partita"><b>♟ Partita</b><span>Contro il computer, senza aiuti</span></button>
    </nav>
    <footer>Motore: Stockfish (GPLv3) · Pezzi: Cburnett (CC BY-SA 3.0) · Regole: chess.js</footer>`);
  su('[data-v]', b => ({ riprendi, lezioni, maestro: () => prepara('maestro'), partita: () => prepara('partita') })[b.dataset.v]());
}

// ---------- lezioni ----------
function lezioni() {
  schermata(`${testata('Le basi')}<nav class="lista">${LEZIONI.map((l, i) => `
    <button data-i="${i}"><svg viewBox="0 0 40 40"><use href="pieces.svg#${l.icona}"/></svg><b>${i + 1}. ${l.titolo}</b><i>${S.fatte[l.id] ? '✅' : ''}</i></button>`).join('')}</nav>`);
  su('.indietro', home);
  su('[data-i]', b => lezione(+b.dataset.i, 0));
}

function lezione(i, k) {
  const L = LEZIONI[i], P = L.passi[k];
  schermata(`${testata(L.titolo)}<div class="gioco"><div id="sc"></div>
    <section class="maestro"><p>${testo(P.testo)}</p><p id="esito"></p>
    <div class="azioni"><button id="rifai">↺ Ricomincia</button><button id="avanti" class="primario" hidden></button></div></section></div>`);
  su('.indietro', lezioni);
  su('#rifai', () => lezione(i, k));
  let g = C.load(P.fen), sel = null, ultima = null, finito = false;
  let pezzo = P.tipo === 'stelle' ? (P.pezzo || g.board().flat().find(p => p && p.color === 'w').square) : null;
  const stelle = new Set(P.stelle || []);
  const disegna = () => board.draw(g, { sel, ultima, stelle: [...stelle], mosse: sel ? g.moves({ square: sel, verbose: true }).map(m => m.to) : [] });
  const vinto = msg => {
    finito = true;
    $('#esito').innerHTML = `✅ ${testo(msg)}`;
    const b = $('#avanti');
    b.hidden = false;
    const ultimoPasso = k === L.passi.length - 1;
    if (ultimoPasso) { S.fatte[L.id] = true; salva(); }
    b.textContent = !ultimoPasso ? 'Avanti ›' : i < LEZIONI.length - 1 ? 'Prossima lezione ›' : 'Ora gioca col maestro ›';
    b.onclick = () => (!ultimoPasso ? lezione(i, k + 1) : i < LEZIONI.length - 1 ? lezione(i + 1, 0) : prepara('maestro'));
  };
  const board = new Board($('#sc'), sq => {
    if (finito) return;
    const p = g.get(sq);
    if (sel && g.moves({ square: sel, verbose: true }).some(m => m.to === sq)) {
      const da = sel; sel = null;
      muovi(da, sq);
    } else sel = p && p.color === g.turn() && (!pezzo || sq === pezzo) ? sq : null;
    disegna();
  });
  function muovi(from, to) {
    if (P.tipo === 'stelle') {
      g.move({ from, to, promotion: 'q' });
      g.setTurn('w');
      pezzo = to; ultima = [from, to];
      stelle.delete(to);
      if (!stelle.size) vinto('Tutte le stelle raccolte!');
      return;
    }
    const prima = g.fen();
    g.move({ from, to, promotion: 'q' });
    const u = from + to;
    const giusta = P.qualunque || (P.matto ? g.isCheckmate() : P.soluzioni.includes(u));
    ultima = [from, to];
    if (giusta) return vinto(P.ok);
    $('#esito').innerHTML = `❌ ${testo(P.vietate?.[u] || (P.matto ? (g.inCheck() ? 'È scacco, ma il re si salva ancora. Riprova.' : 'Non è matto. Riprova.') : 'Non è quella. Riprova.'))}`;
    finito = true;
    const t = token;
    setTimeout(() => { if (t !== token) return; g = C.load(prima); ultima = null; finito = false; disegna(); }, 900);
  }
  disegna();
}

// ---------- scelta della partita ----------
function prepara(modo) {
  const m = modo === 'maestro';
  schermata(`${testata(m ? 'Gioca col maestro' : 'Partita')}<section class="scelte">
    ${m ? `<h2>Quanto ti aiuto</h2><div class="righe">${AIUTI.map((a, i) => `<button data-aiuto="${i + 1}"><b>${i + 1}. ${a.nome}</b><span>${a.desc}</span></button>`).join('')}</div>
    <label><input type="checkbox" id="auto" ${S.auto ? 'checked' : ''}> Cala gli aiuti da solo quando miglioro</label>` : ''}
    <h2>Forza dell'avversario</h2><div class="chips">${LIVELLI.map((l, i) => `<button data-avv="${i + 1}">${i + 1}</button>`).join('')}</div><p id="nomeAvv"></p>
    <h2>Il tuo colore</h2><div class="chips"><button data-col="w">Bianco</button><button data-col="b">Nero</button><button data-col="r">A caso</button></div>
    <button id="via" class="primario">Inizia</button></section>`);
  const segna = () => {
    app.querySelectorAll('[data-aiuto]').forEach(b => b.classList.toggle('on', +b.dataset.aiuto === S.aiuto));
    app.querySelectorAll('[data-avv]').forEach(b => b.classList.toggle('on', +b.dataset.avv === S.avv));
    app.querySelectorAll('[data-col]').forEach(b => b.classList.toggle('on', b.dataset.col === S.colore));
    $('#nomeAvv').textContent = LIVELLI[S.avv - 1].nome;
  };
  su('.indietro', home);
  su('[data-aiuto]', b => { S.aiuto = +b.dataset.aiuto; S.finestra = []; S.guidate = 0; salva(); segna(); });
  su('[data-avv]', b => { S.avv = +b.dataset.avv; salva(); segna(); });
  su('[data-col]', b => { S.colore = b.dataset.col; salva(); segna(); });
  $('#auto')?.addEventListener('change', e => { S.auto = e.target.checked; salva(); });
  su('#via', () => {
    const io = S.colore === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : S.colore;
    S.partita = { modo, io, avv: S.avv, mosse: [] };
    salva();
    riprendi();
  });
  segna();
}

// ---------- partita ----------
function riprendi() {
  const P = S.partita, maestro = P.modo === 'maestro';
  const g = new Chess();
  for (const u of P.mosse) g.move(C.uciObj(u));
  schermata(`${testata(maestro ? 'Col maestro' : 'Partita')}
    <div class="stato"><span>Avversario: ${P.avv}. ${LIVELLI[P.avv - 1].nome}</span><span id="liv"></span></div>
    <div class="gioco"><div id="sc"></div>
    <section class="maestro"><div id="dopo"></div><div id="prima"></div><div class="azioni" id="azioni"></div><p class="mosse" id="storia"></p></section></div>`);
  su('.indietro', home);
  let sel = null, ultima = null, freccia = null, occupato = true, analisi = null, consiglio = null, passo = 0, finita = false, svelata = false;
  const board = new Board($('#sc'), tocco);
  board.flip = P.io === 'b';
  const storia = g.history({ verbose: true });
  if (storia.length) ultima = [storia.at(-1).from, storia.at(-1).to];

  function disegna() {
    board.draw(g, { sel, ultima, freccia, mosse: sel ? g.moves({ square: sel, verbose: true }).map(m => m.to) : [] });
    const h = g.history().map(C.ita);
    $('#storia').textContent = h.map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' ');
    if (maestro) $('#liv').textContent = `Aiuto: ${S.aiuto}. ${AIUTI[S.aiuto - 1].nome}`;
  }
  const dico = (dove, html) => { $(dove).innerHTML = html; };
  function azioni(lista) {
    const box = $('#azioni');
    box.replaceChildren(...lista.map(([nome, f, cls]) => {
      const b = document.createElement('button');
      b.textContent = nome; b.className = cls || ''; b.onclick = f;
      return b;
    }));
  }
  const registra = () => { P.mosse = g.history({ verbose: true }).map(m => m.lan); S.partita = P; salva(); };
  const comandi = (extra = []) => azioni([...extra,
    ...(g.history().length && g.turn() === P.io ? [['🔁 Rivedi mossa', rivediMossa]] : []),
    ['↶ Annulla', annulla], ['🏳 Abbandona', () => { if (confirm('Abbandonare la partita?')) chiudi('Hai abbandonato.'); }]]);

  // Ripete lentamente l'ultima mossa dell'avversario.
  function rivediMossa() {
    board.anima(g.history({ verbose: true }).at(-1), LENTA, true);
    disegna();
    $('#sc').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function annulla() {
    if (!g.history().length) return;
    token++;
    board.ferma();
    g.undo();
    if (g.turn() !== P.io && g.history().length) g.undo();
    sel = null; freccia = null; finita = false; registra(); dico('#dopo', '');
    const h = g.history({ verbose: true }).at(-1);
    ultima = h ? [h.from, h.to] : null;
    turno();
  }

  async function turno() {
    if (g.isGameOver()) return chiudi();
    consiglio = null; analisi = null; passo = 0; svelata = false; freccia = null;
    if (g.turn() !== P.io) return rispondi();
    occupato = false;
    disegna();
    comandi();
    if (!maestro) return dico('#prima', 'Tocca a te.');
    const t = token, fen = g.fen();
    dico('#prima', '<span class="pensa">Il maestro guarda la posizione…</span>');
    analisi = motore().analizza(fen, { depth: 12, multipv: 4 });
    let r;
    try { r = await analisi; } catch { return errore(); }
    if (t !== token || fen !== g.fen()) return;
    consiglio = scegli(fen, r);
    aiuto();
  }

  // Tra le mosse quasi equivalenti preferisce la più istruttiva.
  function scegli(fen, r) {
    const peso = { matto: 100, forchetta: 40, cattura: 35, salva: 30, promozione: 30, arrocco: 25, minaccia: 18, difende: 17, sviluppo: 16, centro: 14, passato: 12, tattica: 12, colonna: 10, re: 9, cambio: 8, scacco: 6, solida: 1 };
    if (+fen.split(' ')[5] <= 2) peso.centro = 20; // prime due mosse: prima il centro
    const migliore = C.punteggio(r.lines[0]);
    let scelta = null;
    for (const info of r.lines) {
      if (!info?.pv.length || migliore - C.punteggio(info) > 30) continue;
      const lista = C.motivi(fen, C.uciObj(info.pv[0]), info);
      const v = lista.reduce((s, x) => s + (peso[x.tag] || 0), 0);
      if (!scelta || v > scelta.v) scelta = { v, info, lista, mossa: C.uciObj(info.pv[0]) };
    }
    return scelta;
  }

  function testoMossa() {
    const m = C.load(g.fen()).move(consiglio.mossa);
    return `<p>Ti consiglio <b>${C.ita(m.san)}</b>: ${C.descrivi(m).toLowerCase()}.</p><ul>${consiglio.lista.slice(0, 3).map(x => `<li>${testo(x.testo)}</li>`).join('')}</ul><p class="nota">${C.seguito(g.fen(), consiglio.info)}</p>`;
  }

  // Cosa mostrare prima della mossa, secondo il livello di aiuto.
  function aiuto() {
    const a = S.aiuto, fen = g.fen();
    // gradini: 0 niente, 1 indizio, 2 pezzo, 3 mossa
    const g0 = [3, 2, 1, 0, 0][a - 1], max = [3, 3, 3, 2, 0][a - 1];
    const liv = Math.min(max, g0 + passo);
    let html = 'Tocca a te.';
    freccia = null; sel = null;
    if (liv === 1) html = `💡 ${testo(C.indizio(fen))}`;
    if (liv === 2) {
      const s = C.suggerimentoPezzo(fen, consiglio.mossa, consiglio.lista);
      sel = s.from;
      html = `💡 ${testo(s.testo)}`;
    }
    if (liv === 3) {
      freccia = [consiglio.mossa.from, consiglio.mossa.to];
      html = testoMossa();
      svelata = true;
    }
    dico('#prima', html);
    const nomi = ['💡 Indizio', '💡 Quale pezzo?', '💡 Mostra la mossa'];
    comandi(liv < max ? [[nomi[liv], () => { passo++; aiuto(); }, 'primario']] : []);
    disegna();
  }

  function tocco(sq) {
    if (occupato || finita || g.turn() !== P.io) return;
    if (sel && g.moves({ square: sel, verbose: true }).some(m => m.to === sq)) {
      const da = sel; sel = null;
      const promo = g.get(da).type === 'p' && (sq[1] === '8' || sq[1] === '1');
      if (promo) return promozione(da, sq);
      return gioca({ from: da, to: sq });
    }
    sel = g.get(sq)?.color === P.io ? sq : null;
    disegna();
  }

  function promozione(from, to) {
    occupato = true;
    dico('#prima', 'In che pezzo lo trasformi?');
    azioni([['Donna', 'q'], ['Torre', 'r'], ['Alfiere', 'b'], ['Cavallo', 'n']].map(([n, p]) => [n, () => gioca({ from, to, promotion: p })]));
    $('#prima').scrollIntoView({ block: 'nearest' });
  }

  async function gioca(mossa) {
    occupato = true;
    const fenPrima = g.fen(), t = token, inCorso = analisi, con = consiglio, aiutata = svelata;
    const m = g.move(mossa);
    ultima = [m.from, m.to]; freccia = null; sel = null;
    board.anima(m, MIA);
    registra(); disegna();
    dico('#prima', ''); azioni([]);
    if (!maestro) return turno();
    dico('#dopo', '<span class="pensa">Valuto la tua mossa…</span>');
    let prima, dopo;
    try {
      prima = await (inCorso || motore().analizza(fenPrima, { depth: 12, multipv: 4 }));
      dopo = (await motore().analizza(g.fen(), { depth: 12 })).lines[0];
    } catch { return errore(); }
    if (t !== token) return;
    const migliore = prima.lines[0];
    const uguale = m.lan === migliore.pv[0] || m.lan === con?.info.pv[0];
    const perdita = g.isCheckmate() || uguale ? 0 : Math.max(0, C.vittoria(C.punteggio(migliore)) - C.vittoria(g.isGameOver() ? 0 : -C.punteggio(dopo)));
    const voto = C.giudizio(perdita);
    const avviso = aggiorna(voto, aiutata);
    const grave = perdita >= (S.aiuto >= 4 ? 28 : 16);
    let html = '';
    if (S.aiuto < 5) {
      html = `<p class="voto ${voto.k}">${voto.icona} <b>${C.ita(m.san)}</b> · ${voto.testo}</p>`;
      if (perdita >= 8 && (grave || S.aiuto <= 2)) {
        html += `<p>${testo(C.problema(fenPrima, { from: m.from, to: m.to, promotion: m.promotion }, dopo))}</p>`;
      } else if (S.aiuto <= 2 && !aiutata) {
        const perche = C.motivi(fenPrima, { from: m.from, to: m.to, promotion: m.promotion })[0];
        if (perche) html += `<p>${testo(perche.testo)}</p>`;
      }
      if (S.aiuto === 4 && !grave) html = '';
    }
    dico('#dopo', avviso + html);
    if (grave && S.aiuto < 5 && !g.isGameOver()) {
      // fermati: si può riprovare
      return azioni([
        ['↶ Riprova', () => { token++; board.ferma(); g.undo(); registra(); const h = g.history({ verbose: true }).at(-1); ultima = h ? [h.from, h.to] : null; dico('#dopo', ''); turno(); }, 'primario'],
        ...(S.aiuto <= 3 ? [['Qual era la migliore?', () => {
          const best = C.uciObj(migliore.pv[0]), b = C.load(fenPrima);
          const bm = b.move(best);
          $('#dopo').insertAdjacentHTML('beforeend', `<p>Era meglio <b>${C.ita(bm.san)}</b>: ${C.motivi(fenPrima, best, migliore).slice(0, 2).map(x => testo(x.testo)).join(' ')}</p>`);
          $('#azioni').children[1].remove();
        }]] : []),
        ['Continua', turno],
      ]);
    }
    turno();
  }

  // Aggiorna le statistiche e cambia il livello di aiuto se serve.
  function aggiorna(voto, aiutata) {
    if (!S.auto) return '';
    const prima = S.aiuto;
    if (S.aiuto === 1) {
      if (++S.guidate >= 15) S.aiuto = 2;
    } else if (!aiutata) {
      S.finestra.push(voto.k);
      if (S.finestra.length > 12) S.finestra.shift();
      const gravi = S.finestra.filter(k => k === 'grave' || k === 'errore').length;
      const buone = S.finestra.filter(k => k === 'ottima' || k === 'buona').length;
      if (gravi >= 4) S.aiuto--;
      else if (S.finestra.length === 12 && buone >= 9 && gravi === 0) S.aiuto = Math.min(5, S.aiuto + 1);
    }
    if (S.aiuto !== prima) { S.finestra = []; S.guidate = 0; }
    salva();
    if (S.aiuto === prima) return '';
    return `<p class="livello">${S.aiuto > prima ? '🎉 Stai migliorando! Ora' : 'Ti do una mano in più:'} aiuto <b>${S.aiuto}. ${AIUTI[S.aiuto - 1].nome}</b> (${AIUTI[S.aiuto - 1].desc}).</p>`;
  }

  async function rispondi() {
    occupato = true;
    disegna();
    comandi();
    dico('#prima', '<span class="pensa">L\'avversario pensa…</span>');
    $('#sc').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const t = token, fen = g.fen();
    let u;
    try {
      [u] = await Promise.all([
        mossaAvversario(motore(), fen, P.avv, g.moves({ verbose: true }).map(m => m.lan)),
        attesa(MIA + 300),
      ]);
    } catch { return errore(); }
    if (t !== token || fen !== g.fen()) return;
    const m = g.move(C.uciObj(u));
    ultima = [m.from, m.to];
    board.anima(m, LENTA, true);
    registra();
    disegna();
    let frase = '';
    if (maestro && S.aiuto <= 2) {
      const perche = C.motivi(fen, C.uciObj(u)).filter(x => ['matto', 'cattura', 'cambio', 'forchetta', 'minaccia', 'scacco', 'arrocco', 'sviluppo', 'centro'].includes(x.tag))[0];
      frase = perche ? { matto: 'Scacco matto.', cattura: '', cambio: 'Propone un cambio alla pari.', forchetta: 'Attenzione: attacca due cose insieme!', minaccia: perche.testo.replace('Minacci', 'Attenzione, minaccia'), scacco: 'Ti dà scacco.', arrocco: 'Mette il re al sicuro.', sviluppo: 'Sviluppa un pezzo.', centro: 'Lotta per il centro.' }[perche.tag] : '';
    }
    const cosa = m.san.startsWith('O-O') ? 'arrocca' : `muove ${C.art(m.piece)} da ${m.from} in ${m.to}${m.captured ? ` e prende ${C.art(m.captured)}` : ''}`;
    const riga = `<p class="avv">L'avversario ${cosa} (<b>${C.ita(m.san)}</b>). ${frase}</p>`;
    if (maestro) $('#dopo').insertAdjacentHTML('beforeend', riga);
    else dico('#dopo', riga);
    dico('#prima', '');
    await attesa(LENTA + PAUSA);
    if (t !== token) return;
    turno();
  }

  function chiudi(motivo) {
    token++;
    finita = true; occupato = true; sel = null; freccia = null;
    const esito = motivo || (g.isCheckmate() ? (g.turn() === P.io ? 'Scacco matto: hai perso.' : '🏆 Scacco matto: hai vinto!')
      : g.isStalemate() ? 'Stallo: patta.' : g.isInsufficientMaterial() ? 'Patta: materiale insufficiente.'
        : g.isThreefoldRepetition() ? 'Patta per ripetizione.' : 'Patta.');
    const mosse = g.history({ verbose: true });
    disegna();
    S.partita = null; salva();
    dico('#prima', `<p class="esito">${esito}</p>`);
    azioni([['🔍 Rivedi le mie mosse', () => rivedi(mosse, P.io), 'primario'], ['Nuova partita', () => prepara(P.modo)], ['Home', home]]);
    $('#prima').scrollIntoView({ block: 'nearest' });
  }

  function errore() {
    dico('#prima', 'Il motore non si è avviato. Controlla la connessione e ricarica la pagina.');
    engine = null;
  }

  disegna();
  turno();
}

// ---------- revisione ----------
async function rivedi(mosse, io) {
  schermata(`${testata('Rivediamo')}<div class="gioco"><div id="sc"></div><section class="maestro"><p id="riassunto" class="pensa">Analizzo…</p><div id="errori" class="righe"></div><div id="spiega"></div></section></div>`);
  su('.indietro', home);
  const t = token;
  const board = new Board($('#sc'), () => {});
  board.flip = io === 'b';
  board.draw(C.load(mosse.at(-1)?.after || new Chess().fen()));
  const mie = mosse.filter(m => m.color === io);
  let buone = 0, sbagli = 0;
  for (let i = 0; i < mie.length; i++) {
    const m = mie[i];
    $('#riassunto').textContent = `Analizzo la mossa ${i + 1} di ${mie.length}…`;
    const prima = (await motore().analizza(m.before, { depth: 11 })).lines[0];
    const dopo = (await motore().analizza(m.after, { depth: 11 })).lines[0];
    if (t !== token) return;
    const g = C.load(m.after);
    const perdita = g.isCheckmate() || prima.pv[0] === m.lan ? 0 : Math.max(0, C.vittoria(C.punteggio(prima)) - C.vittoria(g.isDraw() ? 0 : -C.punteggio(dopo)));
    if (perdita < 8) { buone++; continue; }
    if (perdita < 16) continue;
    sbagli++;
    const voto = C.giudizio(perdita), num = m.before.split(' ')[5];
    const b = document.createElement('button');
    b.innerHTML = `<b>${voto.icona} ${num}. ${C.ita(m.san)}</b><span>${voto.testo}</span>`;
    b.onclick = () => {
      const best = C.uciObj(prima.pv[0]);
      const bm = C.load(m.before).move(best);
      board.draw(C.load(m.before), { freccia: [best.from, best.to], ultima: [m.from, m.to] });
      $('#spiega').innerHTML = `<p>${testo(C.problema(m.before, { from: m.from, to: m.to, promotion: m.promotion }, dopo))}</p><p>Meglio <b>${C.ita(bm.san)}</b> (freccia): ${C.motivi(m.before, best, prima).slice(0, 2).map(x => testo(x.testo)).join(' ')}</p>`;
      app.querySelectorAll('#errori button').forEach(x => x.classList.toggle('on', x === b));
      $('#sc').scrollIntoView({ behavior: 'smooth' });
    };
    $('#errori').append(b);
  }
  $('#riassunto').classList.remove('pensa');
  $('#riassunto').textContent = `Mosse buone: ${buone} su ${mie.length}. ${sbagli ? 'Tocca un errore per capirlo.' : 'Nessun errore importante, bravo!'}`;
}

home();
