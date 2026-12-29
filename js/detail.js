// Blatt zu einer Karte (von der Schnur, aus Rückblick oder Verlauf) und das Blatt zum Korrigieren des Jahres.
import { fixYear, yearOf } from './state.js';
import { button, errorCard, h, icon, iconButton, put, sheet, tick, toast, viewer } from './ui.js';
import { card } from './card.js';
import { splitTitle } from './text.js';
import { createDeck, mainDeck } from './deck.js';
import { heart } from './heart.js';
import { login } from './spotify.js';
import * as player from './player.js';

export const yearSheet = (song, onDone) => {
  const y = yearOf(song), now = new Date().getFullYear();
  let value = y.year;
  sheet(y.none ? 'Jahr eintragen' : 'Jahr korrigieren', (close) => {
    const num = h('output', { class: 'bignum' }, String(value));
    const step = (d) => { value = Math.max(1900, Math.min(now, value + d)); num.textContent = value; tick(); };
    const save = (v) => { fixYear(song, v); close(); onDone?.(); toast(`Gespeichert: ${v}`); };
    const alts = [...new Set([y.year, ...(y.alts ?? []), song.shownYear])].filter((v) => v && v !== y.year);
    return [
      h('p', { class: 'who' }, h('b', {}, splitTitle(song.title).base), h('span', {}, song.artists[0])),
      y.why && h('p', { class: 'dimtext' }, y.why),
      h('div', { class: 'stepper' }, iconButton('minus', 'Ein Jahr früher', () => step(-1)), num, iconButton('plus', 'Ein Jahr später', () => step(1))),
      alts.length > 0 && h('div', { class: 'alts' }, h('span', {}, 'Andere Angaben'), alts.map((v) => button(String(v), () => save(v), 'small quiet'))),
      h('div', { class: 'stack' }, button('Speichern', () => save(value), 'main'), y.fixed && button('Eigene Korrektur entfernen', () => { fixYear(song, null); close(); onDone?.(); }, 'quiet')),
    ];
  });
};

const blankCover = () => h('span', { class: 'nocover cov' }, icon('notes', 26));
// Spotify hat jedes Cover auch größer. Ältere Einträge kennen nur die Adresse des kleinen, daraus lässt sich die andere ableiten.
const bigCover = (song) => (song.big && song.big !== song.img ? song.big : song.img.replace('ab67616d00001e02', 'ab67616d0000b273'));
// Das Cover verrät den Song und steht deshalb nur hinter dem Aufdecken. Antippen zeigt es im Vollbild.
export const cover = (song) => {
  if (!song.img) return blankCover();
  const { base } = splitTitle(song.title), el = h('button', { type: 'button', class: 'zoom', 'aria-label': 'Cover groß zeigen', onclick: () => viewer(song.img, bigCover(song), `Cover: ${base}, ${song.artists[0]}`) },
    h('img', { src: song.img, alt: '', width: 640, height: 640, decoding: 'async', class: 'cov', onerror: () => el.replaceWith(blankCover()) }));
  return el;
};

// Woher der Song kommt, zum Beispiel „Aus Party, Deutsch“. where: Ergebnis von comesFrom().
export const fromText = ({ names, stray, gone }) => (stray ? (names.length ? `Steht nicht mehr in ${names.join(', ')}` : 'Steht in keiner eurer Playlists') : names.length ? `Aus ${names.join(', ')}${gone ? ' (nicht mehr in der App)' : ''}` : '');
export const fromLine = (where) => { const t = fromText(where); return t && h('div', { class: `from ${where.stray ? 'odd' : ''}` }, icon('notes', 17), h('span', {}, t)); };

// „note“ ist eine kurze Zeile, zum Beispiel „3 Jahre daneben“. „from“ die Stelle, an der ihr den Song gehört habt.
export const songSheet = (song, { note, home, from = 0, onYear } = {}) => {
  let deck = null;
  const mine = mainDeck(), out = h('div', { class: 'again' });
  const listen = () => {
    mine?.lend();
    deck = createDeck({ onFail: (e) => put(out, errorCard(e, { login, retry: () => { put(out, deck.el); deck.begin(deck.where()); } })) });
    deck.load(song, { pos: from, t: Date.now() }); put(out, deck.el); deck.begin(from);
  };
  sheet('Karte', (close) => [
    h('div', { class: 'detail' }, card(song, yearOf(song).year),
      h('div', { class: 'd-side' }, h('div', { class: 'song' }, cover(song), h('div', { class: 'names' }, h('h1', {}, splitTitle(song.title).base), h('p', {}, song.artists.join(', '))), heart(song)),
        note && h('p', { class: 'dimtext' }, note), home && fromLine(home),
        h('div', { class: 'links' }, h('button', { type: 'button', class: 'fix', onclick: () => { close(); yearSheet(song, onYear); } }, icon('pen', 18), 'Jahr ändern'), h('a', { class: 'fix', href: song.url, target: '_blank', rel: 'noopener' }, 'In Spotify', icon('out', 16))),
        out)),
  ], { cls: 'mid', onClose: () => {
    const on = deck?.playing; deck?.end();
    if (mine?.lending) mine.giveBack(on); else if (on) player.pause().catch(() => {});
  } });
  put(out, button('Nochmal hören', listen, 'main'));
};
