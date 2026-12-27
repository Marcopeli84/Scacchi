// Scacchiera disegnata in SVG; si gioca toccando partenza e arrivo.
const FILES = 'abcdefgh';
const NS = 'http://www.w3.org/2000/svg';

export class Board {
  constructor(el, onTap) {
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('viewBox', '0 0 320 320');
    this.svg.setAttribute('class', 'board');
    this.flip = false;
    this.svg.addEventListener('click', e => {
      const r = this.svg.getBoundingClientRect();
      let c = Math.floor((e.clientX - r.left) / r.width * 8);
      let y = Math.floor((e.clientY - r.top) / r.height * 8);
      if (c < 0 || c > 7 || y < 0 || y > 7) return;
      if (this.flip) { c = 7 - c; y = 7 - y; }
      onTap(FILES[c] + (8 - y));
    });
    el.replaceChildren(this.svg);
  }

  xy(sq) {
    let c = FILES.indexOf(sq[0]), y = 8 - +sq[1];
    if (this.flip) { c = 7 - c; y = 7 - y; }
    return [c * 40, y * 40];
  }

  // Prepara l'animazione della mossa `m`; il successivo draw() la mostra.
  anima(m, durata, avversario = false) {
    const coppie = [[m.from, m.to]];
    const r = m.from[1];
    if (m.flags.includes('k')) coppie.push(['h' + r, 'f' + r]);
    if (m.flags.includes('q')) coppie.push(['a' + r, 'd' + r]);
    const preda = m.captured && {
      sq: m.flags.includes('e') ? m.to[0] + m.from[1] : m.to,
      codice: (m.color === 'w' ? 'b' : 'w') + m.captured,
    };
    this.moto = { coppie, preda, durata, avversario, inizio: performance.now() };
  }

  ferma() { this.moto = null; }

  // Applicata a ogni ridisegno, così un aggiornamento non interrompe lo scorrimento.
  scorri() {
    const M = this.moto;
    if (!M) return;
    const passato = performance.now() - M.inizio;
    if (passato >= M.durata) { this.moto = null; return; }
    const avvia = (el, fotogrammi, easing) => { el.animate(fotogrammi, { duration: M.durata, easing }).currentTime = passato; };
    for (const [da, a] of M.coppie) {
      const el = this.svg.querySelector(`use[data-sq="${a}"]`);
      if (!el) continue;
      const [x0, y0] = this.xy(da), [x1, y1] = this.xy(a);
      this.svg.append(el); // sopra gli altri pezzi
      avvia(el, [{ transform: `translate(${x0 - x1}px, ${y0 - y1}px)` }, { transform: 'translate(0px, 0px)' }], 'ease-in-out');
    }
    const preso = this.svg.querySelector('.preso');
    if (preso) avvia(preso, [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], 'linear');
  }

  draw(game, { sel, mosse = [], ultima, freccia, stelle = [] } = {}) {
    let h = '';
    for (let y = 0; y < 8; y++) for (let c = 0; c < 8; c++) {
      h += `<rect x="${c * 40}" y="${y * 40}" width="40" height="40" class="${(c + y) % 2 ? 'scura' : 'chiara'}"/>`;
    }
    const quad = (sq, cls) => { const [x, y] = this.xy(sq); return `<rect x="${x}" y="${y}" width="40" height="40" class="${cls}"/>`; };
    if (ultima) h += quad(ultima[0], 'ultima') + quad(ultima[1], 'ultima');
    if (sel) h += quad(sel, 'sel');
    if (game.inCheck()) {
      for (const row of game.board()) for (const p of row) if (p && p.type === 'k' && p.color === game.turn()) h += quad(p.square, 'scacco');
    }
    for (let i = 0; i < 8; i++) {
      const f = this.flip ? FILES[7 - i] : FILES[i], r = this.flip ? i + 1 : 8 - i;
      h += `<text x="${i * 40 + 37}" y="317" class="coord ${(i + 7) % 2 ? 'suScura' : 'suChiara'}" text-anchor="end">${f}</text>`;
      h += `<text x="2" y="${i * 40 + 9}" class="coord ${i % 2 ? 'suScura' : 'suChiara'}">${r}</text>`;
    }
    for (const s of stelle) { const [x, y] = this.xy(s); h += `<text x="${x + 20}" y="${y + 30}" class="stella" text-anchor="middle">⭐</text>`; }
    const M = this.moto && performance.now() - this.moto.inizio < this.moto.durata ? this.moto : null;
    if (M?.preda) {
      const [x, y] = this.xy(M.preda.sq);
      h += `<use class="preso" href="pieces.svg#${M.preda.codice}" x="${x}" y="${y}" opacity="0"/>`;
    }
    for (const row of game.board()) for (const p of row) {
      if (!p) continue;
      const [x, y] = this.xy(p.square);
      h += `<use data-sq="${p.square}" href="pieces.svg#${p.color}${p.type}" x="${x}" y="${y}"/>`;
    }
    for (const to of mosse) {
      const [x, y] = this.xy(to);
      h += game.get(to) ? `<circle cx="${x + 20}" cy="${y + 20}" r="18" class="preda"/>` : `<circle cx="${x + 20}" cy="${y + 20}" r="6" class="punto"/>`;
    }
    const frecce = [];
    if (M?.avversario) frecce.push([M.coppie[0], 'freccia avversaria']);
    if (freccia) frecce.push([freccia, 'freccia']);
    for (const [capi, classe] of frecce) {
      const [a, b] = capi.map(s => this.xy(s).map(v => v + 20));
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const p = (d, s) => [b[0] - d * Math.cos(ang) - s * Math.sin(ang), b[1] - d * Math.sin(ang) + s * Math.cos(ang)];
      h += `<g class="${classe}"><line x1="${a[0]}" y1="${a[1]}" x2="${p(12, 0)[0]}" y2="${p(12, 0)[1]}"/>` +
        `<polygon points="${[b, p(16, 10), p(16, -10)].join(' ')}"/></g>`;
    }
    this.svg.innerHTML = h;
    this.scorri();
  }
}
