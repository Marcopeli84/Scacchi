// Le lezioni di base. tipo "stelle": muovi il pezzo su tutte le stelle.
// tipo "mossa": trova la mossa giusta (soluzioni in coordinate, oppure qualunque matto).
export const LEZIONI = [
  { id: 'torre', titolo: 'La Torre', icona: 'wr', passi: [
    { tipo: 'stelle', fen: '8/8/8/8/8/8/8/R7 w - - 0 1', stelle: ['a6', 'f6', 'f2'],
      testo: 'La **torre** va dritta: avanti, indietro e di lato, quante case vuoi. Tocca la torre e raccogli le ⭐.' },
    { tipo: 'stelle', fen: '8/8/8/3P4/8/8/3R2P1/8 w - - 0 1', pezzo: 'd2', stelle: ['g5', 'd1'],
      testo: 'Non può **saltare** sopra gli altri pezzi: gira intorno ai tuoi pedoni.' },
  ] },
  { id: 'alfiere', titolo: "L'Alfiere", icona: 'wb', passi: [
    { tipo: 'stelle', fen: '8/8/8/8/8/8/8/2B5 w - - 0 1', stelle: ['h6', 'e3', 'a7'],
      testo: "L'**alfiere** va solo in **diagonale**. Resta per tutta la partita sulle case del suo colore." },
  ] },
  { id: 'donna', titolo: 'La Donna', icona: 'wq', passi: [
    { tipo: 'stelle', fen: '8/8/8/8/8/8/8/3Q4 w - - 0 1', stelle: ['d7', 'h3', 'a3', 'f8'],
      testo: 'La **donna** è il pezzo più forte: si muove come torre **e** alfiere.' },
  ] },
  { id: 're', titolo: 'Il Re', icona: 'wk', passi: [
    { tipo: 'stelle', fen: '8/8/8/8/8/8/8/4K3 w - - 0 1', stelle: ['d2', 'e3', 'f2'],
      testo: 'Il **re** fa **un passo** in qualsiasi direzione. È il pezzo da proteggere: se è perso, è persa la partita.' },
  ] },
  { id: 'cavallo', titolo: 'Il Cavallo', icona: 'wn', passi: [
    { tipo: 'stelle', fen: '8/8/8/8/8/8/8/1N6 w - - 0 1', stelle: ['c3', 'e4', 'f6'],
      testo: 'Il **cavallo** si muove a **L**: due case dritte e una di lato. Arriva sempre su una casa di colore opposto.' },
    { tipo: 'stelle', fen: '8/8/8/8/8/8/PPPP4/RN6 w - - 0 1', pezzo: 'b1', stelle: ['c3', 'd5', 'f4'],
      testo: "Il cavallo è l'unico che **salta** sopra gli altri pezzi." },
  ] },
  { id: 'pedone', titolo: 'Il Pedone', icona: 'wp', passi: [
    { tipo: 'stelle', fen: '8/8/8/8/8/8/4P3/8 w - - 0 1', stelle: ['e4', 'e5', 'e6'],
      testo: 'Il **pedone** va solo **avanti** di una casa. Dalla casa di partenza può farne **due**.' },
    { tipo: 'mossa', fen: '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', soluzioni: ['e4d5'],
      testo: 'Il pedone però **cattura in diagonale**. Prendi il pedone nero.', ok: 'Giusto: il pedone muove dritto ma cattura di traverso.' },
    { tipo: 'mossa', fen: '8/P6k/8/8/8/8/7K/8 w - - 0 1', soluzioni: ['a7a8'],
      testo: 'Porta il pedone in fondo: viene **promosso**.', ok: 'Promozione! Di solito si sceglie la donna.' },
  ] },
  { id: 'valore', titolo: 'Valore dei pezzi', icona: 'bq', passi: [
    { tipo: 'mossa', fen: '4k3/8/8/1r3n2/8/3B4/8/4K3 w - - 0 1', soluzioni: ['d3b5'],
      testo: 'Valori: pedone **1**, cavallo e alfiere **3**, torre **5**, donna **9**. L\'alfiere può prendere due pezzi: scegli quello che vale di più.',
      ok: 'La torre vale 5, il cavallo 3: hai scelto bene.' },
    { tipo: 'mossa', fen: '4k3/2p5/1n6/5r2/8/8/8/1Q2K3 w - - 0 1', soluzioni: ['b1f5'],
      vietate: { b1b6: 'Il cavallo è difeso dal pedone c7: daresti la donna (9) per un cavallo (3).' },
      testo: 'La donna può catturare. Attenzione però a chi è **difeso**!', ok: 'La torre non era difesa: 5 punti gratis.' },
  ] },
  { id: 'scacco', titolo: 'Lo scacco', icona: 'bk', passi: [
    { tipo: 'mossa', fen: '4r1k1/8/8/8/8/8/3P1P2/3QKB2 w - - 0 1', qualunque: true,
      testo: 'Sei sotto **scacco** (il re è attaccato). Si esce in tre modi: **spostare** il re, **parare** con un pezzo, o **catturare** l\'attaccante. Trova un modo.',
      ok: 'Bene, il re è al sicuro. Le mosse che lasciano il re sotto scacco sono vietate.' },
  ] },
  { id: 'matto', titolo: 'Scacco matto', icona: 'wq', passi: [
    { tipo: 'mossa', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', matto: true,
      testo: '**Scacco matto** = il re è sotto scacco e non può salvarsi. Dai matto in una mossa.', ok: 'Matto! Il re nero è chiuso dai suoi stessi pedoni.' },
    { tipo: 'mossa', fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', matto: true,
      testo: 'Ora con **re e donna**: la donna dà matto, il re la protegge.', ok: 'Perfetto.' },
  ] },
  { id: 'arrocco', titolo: 'Arrocco ed en passant', icona: 'wk', passi: [
    { tipo: 'mossa', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', soluzioni: ['e1g1', 'e1c1'],
      testo: '**Arrocco**: il re va di **due** case verso una torre, che lo scavalca. Solo se re e torre non hanno ancora mosso e il re non passa sotto scacco. Arrocca.',
      ok: 'Re al sicuro e torre in gioco, con una sola mossa.' },
    { tipo: 'mossa', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', soluzioni: ['e5d6'],
      testo: '**En passant**: il pedone nero è appena avanzato di due case accanto al tuo. Puoi prenderlo come se ne avesse fatta una.', ok: 'Si può fare solo subito, alla mossa successiva.' },
  ] },
  { id: 'apertura', titolo: "Le regole dell'apertura", icona: 'wp', passi: [
    { tipo: 'mossa', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', soluzioni: ['e2e4', 'd2d4'],
      testo: '**Regola 1: il centro.** Spingi un pedone centrale di due case.', ok: 'Controlli il centro e apri la strada a donna e alfiere.' },
    { tipo: 'mossa', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', soluzioni: ['g1f3', 'b1c3', 'f1c4'],
      testo: '**Regola 2: sviluppa** cavalli e alfieri, senza muovere sempre lo stesso pezzo.', ok: 'Un pezzo nuovo in gioco, rivolto al centro.' },
    { tipo: 'mossa', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', soluzioni: ['e1g1'],
      testo: '**Regola 3: il re al sicuro.** Fallo adesso.', ok: 'Arroccato presto: ottima abitudine.' },
  ] },
  { id: 'tattica', titolo: 'Forchetta e inchiodatura', icona: 'wn', passi: [
    { tipo: 'mossa', fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', soluzioni: ['d5c7'],
      testo: '**Forchetta**: un pezzo ne attacca due insieme. Trovala col cavallo.', ok: 'Scacco al re e attacco alla torre: la torre è tua.' },
    { tipo: 'mossa', fen: '4k3/8/2n5/8/8/8/4B3/4K3 w - - 0 1', soluzioni: ['e2b5'],
      testo: "**Inchiodatura**: un pezzo non può muoversi perché dietro c'è il re. Inchioda il cavallo.", ok: 'Ora il cavallo è bloccato: muovendosi scoprirebbe il re.' },
  ] },
];
