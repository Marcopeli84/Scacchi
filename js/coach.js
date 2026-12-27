// Il "maestro": traduce posizioni e analisi del motore in spiegazioni in italiano.
import { Chess } from './chess.js';

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NOME = { p: 'pedone', n: 'cavallo', b: 'alfiere', r: 'torre', q: 'donna', k: 're' };
const ART = { p: 'il pedone', n: 'il cavallo', b: "l'alfiere", r: 'la torre', q: 'la donna', k: 'il re' };
const TUO = { p: 'il tuo pedone', n: 'il tuo cavallo', b: 'il tuo alfiere', r: 'la tua torre', q: 'la tua donna', k: 'il tuo re' };
const FILES = 'abcdefgh';
const CENTRO = ['d4', 'e4', 'd5', 'e5'];

export const art = t => ART[t];
export const punti = n => (n === 1 ? '1 punto' : `${n} punti`);
export const ita = san => san.replace(/[KQRBN]/g, c => ({ K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' }[c]));
export const uciObj = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
export const altro = c => (c === 'w' ? 'b' : 'w');

export function descrivi(m) {
  if (m.san.startsWith('O-O-O')) return 'Arrocco lungo: il re va di due case verso la torre lontana';
  if (m.san.startsWith('O-O')) return 'Arrocco corto: il re va di due case verso la torre vicina';
  const nome = NOME[m.piece];
  return `${nome[0].toUpperCase() + nome.slice(1)} da ${m.from} in ${m.to}`;
}

export function load(fen) {
  const g = new Chess();
  g.load(fen, { skipValidation: true });
  return g;
}

function conTurno(fen, color) {
  const p = fen.split(' ');
  if (p[1] !== color) { p[1] = color; p[3] = '-'; }
  return load(p.join(' '));
}

// Guadagno che chi muove può ottenere con la serie di catture sulla casa sq.
export function see(g, sq) {
  const caps = g.moves({ verbose: true }).filter(m => m.to === sq && m.captured);
  if (!caps.length) return 0;
  caps.sort((a, b) => (VAL[a.piece] || 100) - (VAL[b.piece] || 100));
  const m = caps[0];
  g.move({ from: m.from, to: m.to, promotion: m.promotion ? 'q' : undefined });
  const v = Math.max(0, VAL[m.captured] + (m.promotion ? 8 : 0) - see(g, sq));
  g.undo();
  return v;
}

function pezzi(g, color) {
  const out = [];
  for (const row of g.board()) for (const p of row) if (p && p.color === color) out.push(p);
  return out;
}

// Pezzi di `color` che l'avversario può guadagnare.
export function inPericolo(fen, color) {
  const g = conTurno(fen, altro(color));
  const out = [];
  for (const p of pezzi(g, color)) {
    if (p.type === 'k' || !g.isAttacked(p.square, altro(color))) continue;
    const gain = see(g, p.square);
    if (gain > 0) out.push({ square: p.square, type: p.type, gain });
  }
  return out.sort((a, b) => b.gain - a.gain);
}

function materiale(g, color) {
  let s = 0;
  for (const row of g.board()) for (const p of row) if (p) s += (p.color === color ? 1 : -1) * VAL[p.type];
  return s;
}

// Materiale guadagnato da chi muove seguendo la variante del motore.
function guadagnoVariante(fen, pv) {
  const g = load(fen), me = g.turn(), start = materiale(g, me);
  let last = null, n = 0;
  for (const u of pv.slice(0, 6)) {
    try { last = g.move(uciObj(u)); n++; } catch { break; }
  }
  if (!last) return 0;
  const coda = see(g, last.to);
  return materiale(g, me) - start + (g.turn() === me ? coda : -coda);
}

export function varianteTesto(fen, pv, n = 3) {
  const g = load(fen), out = [];
  for (const u of pv.slice(0, n)) {
    try { out.push(ita(g.move(uciObj(u)).san)); } catch { break; }
  }
  return out;
}

const fase = fen => {
  const num = +fen.split(' ')[5];
  const pesanti = (fen.split(' ')[0].match(/[qrbnQRBN]/g) || []).length;
  if (pesanti <= 5) return 'finale';
  return num <= 10 ? 'apertura' : 'mediogioco';
};

// Elenco dei motivi (dal più importante) per cui una mossa è buona.
export function motivi(fen, mossa, info) {
  const g = load(fen), me = g.turn(), op = altro(me);
  const primaPericolo = inPericolo(fen, me);
  const m = g.move(mossa);
  const dopo = g.fen();
  const out = [];
  const add = (tag, testo) => out.push({ tag, testo });

  if (g.isCheckmate()) return [{ tag: 'matto', testo: 'È **scacco matto**: il re non ha scampo, hai vinto!' }];
  if (info && info.mate > 0) add('matto', `Porta allo scacco matto in ${info.mate} ${info.mate === 1 ? 'mossa' : 'mosse'}.`);

  // Catture
  const ripresa = see(load(dopo), m.to);
  if (m.captured) {
    const netto = VAL[m.captured] - ripresa;
    if (ripresa === 0) add('cattura', `Prendi ${art(m.captured)} (${punti(VAL[m.captured])}) e non puoi essere ripreso con vantaggio.`);
    else if (netto > 0) add('cattura', `Cambio favorevole: prendi ${art(m.captured)} (${VAL[m.captured]}) rischiando ${art(m.piece)} (${VAL[m.piece]}).`);
    else if (netto === 0) add('cambio', `Cambio alla pari: ${art(m.captured)} per ${art(m.piece)}.`);
  }
  if (m.promotion) add('promozione', 'Il pedone arriva in fondo e diventa ' + (m.promotion === 'q' ? 'una donna!' : NOME[m.promotion] + '!'));
  if (m.san.startsWith('O-O')) add('arrocco', 'Arrocco: il re va al riparo dietro i pedoni e la torre entra in gioco.');

  // Difesa dei propri pezzi
  const dopoPericolo = inPericolo(dopo, me);
  const salvato = primaPericolo.find(p => p.square === m.from);
  if (salvato && !dopoPericolo.some(p => p.square === m.to)) add('salva', `Metti in salvo ${TUO[m.piece]}, che in ${m.from} era in pericolo.`);
  for (const p of primaPericolo) {
    if (p.square === m.from || dopoPericolo.some(q => q.square === p.square)) continue;
    add('difende', `Difendi ${TUO[p.type]} in ${p.square}.`);
    break;
  }

  // Minacce create
  const bersagli = [];
  if (ripresa === 0) {
    const t = conTurno(dopo, me);
    for (const mv of t.moves({ square: m.to, verbose: true })) {
      if (!mv.captured || mv.captured === 'k' || bersagli.some(b => b.sq === mv.to)) continue;
      t.move(mv); const r = see(t, mv.to); t.undo();
      if (VAL[mv.captured] - r > 0) bersagli.push({ sq: mv.to, type: mv.captured });
    }
  }
  const scacco = g.inCheck();
  if (bersagli.length + (scacco ? 1 : 0) >= 2) {
    const chi = [...(scacco ? ['il re'] : []), ...bersagli.map(b => `${art(b.type)} in ${b.sq}`)];
    add('forchetta', `**Forchetta**: con un pezzo solo attacchi ${chi.join(' e ')}. Non possono salvare tutto.`);
  } else if (bersagli.length) {
    add('minaccia', `Minacci ${art(bersagli[0].type)} in ${bersagli[0].sq}.`);
  }
  if (scacco && !bersagli.length) add('scacco', 'Dai scacco: l\'avversario è obbligato a occuparsi del suo re.');

  // Guadagno poche mosse più avanti
  if (info && !out.some(o => ['cattura', 'forchetta', 'promozione'].includes(o.tag))) {
    const v = guadagnoVariante(fen, info.pv);
    if (v >= 2 && info.cp > 100) add('tattica', `Calcolando qualche mossa avanti, guadagni materiale (circa ${punti(v)}).`);
  }

  // Principi posizionali
  const casaBase = me === 'w' ? '1' : '8';
  const fz = fase(fen);
  if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === casaBase && fz !== 'finale') {
    add('sviluppo', `Sviluppi ${art(m.piece)}: un pezzo in più entra in partita${fz === 'apertura' ? ', priorità in apertura' : ''}.`);
  }
  if (m.piece === 'p' && CENTRO.includes(m.to)) add('centro', 'Occupi il **centro**: da lì controlli più case e apri la strada ai tuoi pezzi.');
  else if (m.piece === 'p' && fz === 'apertura' && 'cdef'.includes(m.to[0])) add('centro', 'Sostieni il centro e apri la strada ai tuoi pezzi.');
  else if (ripresa === 0 && m.piece !== 'k') {
    const att = CENTRO.filter(c => g.attackers(c, me).includes(m.to));
    if (att.length && fz !== 'finale') add('centro', `Da ${m.to} controlli il centro (${att.join(', ')}).`);
  }
  if (m.piece === 'r' && !pezzi(g, me).some(p => p.type === 'p' && p.square[0] === m.to[0])) {
    add('colonna', `La torre va sulla colonna ${m.to[0]}, senza tuoi pedoni davanti: lì è molto attiva.`);
  }
  if (m.piece === 'p') {
    const c = FILES.indexOf(m.to[0]), riga = +m.to[1];
    const passato = !pezzi(g, op).some(p => p.type === 'p' && Math.abs(FILES.indexOf(p.square[0]) - c) <= 1 &&
      (me === 'w' ? +p.square[1] > riga : +p.square[1] < riga));
    if (passato && fz !== 'apertura') add('passato', 'È un **pedone passato**: nessun pedone avversario può fermarlo, spingilo verso la promozione.');
  }
  if (m.piece === 'k' && fz === 'finale') add('re', 'Nel finale il re diventa un pezzo forte: portalo in gioco.');

  if (!out.length && dopoPericolo.length === 0) add('solida', 'Mossa solida: migliora la posizione senza lasciare nulla in presa.');
  return out;
}

// Frase sul seguito previsto dal motore.
export function seguito(fen, info) {
  if (!info || info.pv.length < 2) return '';
  const v = varianteTesto(fen, info.pv, 3);
  if (v.length < 2) return '';
  return `Mi aspetto la risposta ${v[1]}` + (v[2] ? `, e poi giochi ${v[2]}.` : '.');
}

// Suggerimento generico, senza svelare la mossa.
export function indizio(fen) {
  const g = load(fen), me = g.turn();
  if (g.inCheck()) return 'Sei sotto **scacco**: puoi spostare il re, catturare chi ti attacca o metterci un pezzo in mezzo.';
  const miei = inPericolo(fen, me);
  if (miei.length) return 'Uno dei tuoi pezzi è **in pericolo**. Trovalo e decidi: sposti, difendi o contrattacchi?';
  const prendibili = g.moves({ verbose: true }).filter(m => {
    if (!m.captured) return false;
    g.move(m); const r = see(g, m.to); g.undo();
    return VAL[m.captured] - r > 0;
  });
  if (prendibili.length) return 'C\'è qualcosa che puoi **catturare guadagnando**. Guarda bene i pezzi non difesi.';
  const f = fase(fen);
  if (f === 'apertura') return 'Apertura: occupa il **centro**, sviluppa cavalli e alfieri, metti il re al sicuro.';
  if (f === 'finale') return 'Finale: **attiva il re** e spingi i pedoni passati.';
  return 'Cerca nell\'ordine: **scacchi, catture, minacce**. Poi migliora il tuo pezzo peggiore.';
}

export function suggerimentoPezzo(fen, mossa, lista) {
  const g = load(fen), m = g.move(mossa);
  const idee = {
    matto: 'dare matto', cattura: 'catturare', cambio: 'fare un cambio', arrocco: 'mettere al sicuro il re', salva: 'salvare un pezzo',
    difende: 'difendere', forchetta: 'attaccare due cose insieme', minaccia: 'creare una minaccia', scacco: 'dare scacco',
    tattica: 'preparare un guadagno', sviluppo: 'sviluppare', centro: 'lottare per il centro', colonna: 'attivare la torre',
    passato: 'spingere un pedone passato', re: 'attivare il re', promozione: 'promuovere', solida: 'migliorare la posizione'
  };
  const cosa = m.san.startsWith('O-O') ? 'il re' : art(m.piece);
  return { from: m.from, testo: `Muovi **${cosa}**. L'idea: ${idee[lista[0]?.tag] || 'migliorare la posizione'}.` };
}

// ---- Valutazione della mossa giocata ----
export const punteggio = i => (i.mate != null ? (i.mate > 0 ? 10000 - i.mate * 10 : -10000 - i.mate * 10) : i.cp);
export const vittoria = cp => 100 / (1 + Math.exp(-cp / 250));

export function giudizio(perdita) {
  if (perdita < 3) return { k: 'ottima', testo: 'Ottima mossa', icona: '✅' };
  if (perdita < 8) return { k: 'buona', testo: 'Buona mossa', icona: '👍' };
  if (perdita < 16) return { k: 'imprecisa', testo: 'Imprecisione', icona: '🤔' };
  if (perdita < 28) return { k: 'errore', testo: 'Errore', icona: '⚠️' };
  return { k: 'grave', testo: 'Grave errore', icona: '❌' };
}

// Cosa non va nella mossa giocata. `replica` è l'analisi della posizione successiva.
export function problema(fenPrima, mossa, replica) {
  const g = load(fenPrima);
  g.move(mossa);
  const fen = g.fen();
  if (replica.mate > 0) return `Così permetti lo **scacco matto** in ${replica.mate}.`;
  if (!replica.pv.length) return g.isStalemate() ? 'È **stallo**: la partita finisce patta.' : '';
  const t = load(fen);
  const r = t.move(uciObj(replica.pv[0]));
  if (r.captured) {
    const netto = VAL[r.captured] - see(load(t.fen()), r.to);
    if (netto > 0) return `L'avversario può giocare **${ita(r.san)}** e prendersi ${TUO[r.captured]} in ${r.to}.`;
  }
  const v = guadagnoVariante(fen, replica.pv);
  const linea = varianteTesto(fen, replica.pv, 3).join(' ');
  if (v >= 2) return `Dopo ${linea} l'avversario guadagna materiale.`;
  return `L'avversario risponde ${linea} e la sua posizione migliora.`;
}
