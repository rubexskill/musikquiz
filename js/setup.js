// Startseite, Einrichtung und Einstellungen.
import { S, bestOf, checkYears, on, pref, saveRound, selName, setPref, songsOf, wipeAll } from './state.js';
import { button, confirmSheet, errorCard, h, icon, iconButton, put, segmented, sheet, toast } from './ui.js';
import { back, go, screen } from './nav.js';
import { clientId, finishLogin, login, redirectUri, setClientId, signOut, signedIn, validClientId } from './spotify.js';
import { devices, forget, isPad, thisDevice, usable } from './player.js';
import { askEnd, flame, played, startRound } from './play.js';
import { plural } from './lists.js';
import { local } from './store.js';
import { position } from './game.js';
import { cardLine } from './line.js';
import { decadeName } from './pool.js';

const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isHand = () => isPad() || /iPhone|iPod/.test(navigator.userAgent);
const version = () => h('p', { class: 'version' }, `Version ${self.APP_VERSION}`);

const copy = async (text) => { try { await navigator.clipboard.writeText(text); toast('Kopiert'); } catch { toast('Bitte markieren und kopieren'); } };
const idField = (onOk) => {
  const field = h('input', { type: 'text', value: clientId(), placeholder: '32 Zeichen aus dem Dashboard', 'aria-label': 'Client ID', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: '80', enterkeyhint: 'done' });
  const note = h('p', { class: 'dimtext' });
  const read = () => { const v = field.value.trim(); const ok = validClientId(v); note.textContent = v && !ok ? 'Eine Client ID hat genau 32 Zeichen, nur 0–9 und a–f.' : ''; if (ok) setClientId(v); onOk?.(ok); return ok; };
  field.addEventListener('input', read); field.addEventListener('keydown', (e) => { if (e.key === 'Enter') field.blur(); });
  return { el: h('div', { class: 'field' }, h('label', {}, h('span', {}, 'Client ID'), field), note), read };
};
const uriField = () => h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Redirect URI für das Spotify-Dashboard'), h('button', { type: 'button', class: 'copy', onclick: () => copy(redirectUri()) }, h('code', {}, redirectUri()), h('b', {}, 'Kopieren')));

// Falls iOS die Rückkehr von Spotify in Safari statt in der App öffnet: Adresse kopieren und hier einfügen.
const pasteLogin = () => sheet('Anmeldung hängt?', (close) => {
  const box = h('textarea', { rows: 3, placeholder: 'https://…?code=…', 'aria-label': 'Adresse nach der Anmeldung', autocapitalize: 'off', spellcheck: 'false' }), out = h('div');
  return [h('p', {}, 'Landet ihr nach der Anmeldung in Safari statt hier? Dort auf „Adresse kopieren“ tippen und hier einfügen.'), box, out, h('div', { class: 'stack' }, button('Anmeldung abschließen', async () => {
    try { const r = await finishLogin(new URL(box.value.trim()).search); if (r === 'ok') { close(); toast('Verbunden'); go('home', null, { replace: true }); } else out.replaceChildren(errorCard({ code: 'x', message: 'Die Adresse passt nicht zu dieser Anmeldung. Bitte noch einmal verbinden.' })); }
    catch (e) { out.replaceChildren(errorCard(e.code ? e : { message: 'Das ist keine vollständige Adresse.' })); }
  }, 'main'))];
});

// Schmuck auf der Startseite: je Jahrzehnt eine Karte an der Schnur. Antippen lässt sie schaukeln.
const decades = () => {
  const line = cardLine({ max: innerWidth < 700 ? 112 : 170, all: true, top: 16 });
  line.set([5, 6, 7, 8, 9, 10, 11, 12].map((d) => { const y = 1900 + d * 10; return { id: `deko${y}`, year: y, card: h('span', { class: `card deco d${y}` }, h('span', { class: 'c-in' }, h('strong', { class: 'c-year' }, decadeName(y)))) }; }), 'deko1980');
  line.calmDown(); line.el.setAttribute('aria-hidden', 'true'); line.el.classList.add('deko');
  return line;
};

screen('home', () => {
  if (!clientId() || !signedIn()) return welcome();
  if (!S.lists.length) return firstList();
  checkYears(S.sel);
  const r = S.round, live = r && !r.done, line = decades();
  const nav = (name, text, to) => h('button', { type: 'button', class: 'tool', onclick: () => go(to) }, icon(name, 26), h('span', {}, text));
  const set = h('div', { class: 'cta' }), again = () => { paint(); };
  const mode = (key, title, text) => h('button', { type: 'button', class: 'mode', role: 'radio', 'aria-checked': pref('mode') === key, onclick: () => { setPref('mode', key); again(); } }, h('b', {}, title), h('span', {}, text));
  const best = h('p', { class: 'best' });
  const paint = () => {
    const n = songsOf(S.sel).length, title = pref('mode') === 'title', top = bestOf(live ? r.mode : pref('mode'));
    put(best, top > 0 ? [flame(top), 'Längste Serie'] : 'Songs hören, Jahr raten, gemeinsam.');
    put(set,
      live ? [
        h('div', { class: 'resume' }, h('b', {}, r.mode === 'title' ? 'Titel & Künstler' : 'Jahr raten'), h('span', {}, `${selName(r.sel)} · Song ${Math.max(1, position(r))}${r.size ? ` von ${r.size}` : ''}`)),
        button('Weiterspielen', () => go('play'), 'main'), h('div', { class: 'twin' }, button('Auswahl anpassen', () => go('library'), 'quiet'), button('Zwischenstand', () => go('interim'), 'quiet'), played(r) && button('Runde beenden', askEnd, 'quiet'), button('Neue Runde', () => confirmSheet('Neue Runde?', 'Die laufende Runde wird beendet. Eure Serie bleibt.', 'Neue Runde beginnen', () => { saveRound(null); go('home', null, { replace: true }); }), 'quiet'))]
        : [
          h('div', { class: 'modes', role: 'radiogroup', 'aria-label': 'Spielart' }, mode('year', 'Jahr raten', 'Karten an der Schnur'), mode('title', 'Titel & Künstler', 'Ohne Jahr, mit Lyrics')),
          h('button', { type: 'button', class: 'pickset', onclick: () => go('library') }, h('span', { class: 'covs' }, icon('notes', 24)), h('div', {}, h('small', {}, 'Playlists'), h('b', {}, n ? selName() : 'Bitte auswählen')), h('span', { class: 'num' }, n ? plural(n, 'Song', 'Songs') : ''), icon('next', 20)),
          title && h('div', { class: 'duo' }, segmented([['title', 'Titel'], ['artist', 'Künstler'], ['both', 'Beides']], pref('ask'), (v) => setPref('ask', v), 'Was wird geraten?'),
            segmented([['knew', 'Gewusst?'], ['choice', '4 Antworten']], pref('how'), (v) => setPref('how', v), 'Wie wird geantwortet?')),
          segmented([[10, '10 Songs'], [20, '20 Songs'], [0, 'Endlos']], pref('size'), (v) => setPref('size', v), 'Länge der Runde'),
          button('Runde starten', () => startRound(), 'main', { disabled: !n })]);
  };
  paint();
  const el = h('div', { class: 'home' }, line.el, h('div', { class: 'hero' }, h('header', { class: 'brand' }, h('h1', {}, 'Music'), best), set),
    h('footer', { class: 'homefoot' }, h('nav', { class: 'tools' }, nav('notes', 'Playlists', 'library'), nav('clock', 'Verlauf', 'history'), nav('chart', 'Statistik', 'stats'), nav('gear', 'Einstellungen', 'settings')), version()));
  const off = on('lists', paint); // gesperrte Songs gefunden: Die Zahl stimmt sofort
  el.leave = () => { off(); line.stop(); };
  return el;
});

// Bildschirme vor der ersten Runde: gleiche Bühne, ein Schritt nach dem anderen.
const first = (sub, ...kids) => {
  const line = decades(), el = h('div', { class: 'home first' }, line.el, h('div', { class: 'hero' }, h('header', { class: 'brand' }, h('h1', {}, 'Music'), h('p', { class: 'best' }, sub)), h('div', { class: 'cta' }, kids)), h('footer', { class: 'homefoot' }, version()));
  el.leave = () => line.stop(); return el;
};

const welcome = () => {
  const sub = 'Songs hören, Jahr raten, gemeinsam.';
  if (isHand() && !standalone() && !local.get('browserOk')) return first(sub, h('h2', {}, 'Zuerst auf den Home-Bildschirm'), h('ol', { class: 'steps' }, h('li', {}, 'Auf das Teilen-Symbol tippen (evtl. erst auf „…“).'), h('li', {}, '„Zum Home-Bildschirm“ wählen, dann „Hinzufügen“.'), h('li', {}, '„Music“ vom Home-Bildschirm öffnen und dort weitermachen. Safari und die App merken sich Dinge getrennt.')),
    button('Trotzdem hier weitermachen', () => { local.set('browserOk', true); go('home', null, { replace: true }); }, 'quiet'));
  const connect = button('Mit Spotify verbinden', () => { if (f.read()) login(); }, 'main', { disabled: !validClientId(clientId()) });
  const f = idField((ok) => { connect.disabled = !ok; });
  return first(sub, f.el, connect, button('Woher bekomme ich die Client ID?', helpSheet, 'quiet'), local.get('pkce') && button('Anmeldung hängt?', pasteLogin, 'quiet'));
};
const helpSheet = () => sheet('Client ID anlegen', [
  h('ol', { class: 'steps' }, h('li', {}, 'developer.spotify.com/dashboard öffnen und mit eurem Premium-Konto anmelden.'), h('li', {}, '„Create app“ antippen. Name und Beschreibung sind frei wählbar.'), h('li', {}, 'Bei „Redirect URIs“ die Adresse unten einfügen und „Add“ antippen.'), h('li', {}, 'Falls gefragt „Web API“ ankreuzen. Bedingungen annehmen, „Save“.'), h('li', {}, 'Die „Client ID“ kopieren und hier eintragen. Das „Client secret“ wird nicht gebraucht.')), uriField(),
  h('a', { class: 'btn quiet', href: 'https://developer.spotify.com/dashboard', target: '_blank', rel: 'noopener' }, 'Dashboard öffnen')]);

const firstList = () => first('Spotify ist verbunden.', h('h2', {}, 'Jetzt eine Playlist dazu'), h('p', { class: 'dimtext' }, 'Per Link oder direkt aus eurem Spotify. Ihr könnt beliebig viele sammeln.'), button('Playlist hinzufügen', () => go('library', 'add'), 'main'), button('Einstellungen', () => go('settings'), 'quiet'));

screen('settings', () => {
  const f = idField(), dev = h('div', { class: 'devs' });
  const conn = h('div', { class: 'stack' });
  const paint = () => put(conn, signedIn() ? h('p', { class: 'ok' }, icon('check', 20), 'Mit Spotify verbunden') : h('p', { class: 'dimtext' }, 'Nicht verbunden'),
    signedIn() ? button('Verbindung trennen', () => { signOut(); forget(); paint(); toast('Getrennt'); }, 'quiet') : button('Mit Spotify verbinden', () => { if (f.read()) login(); }, 'main'), !signedIn() && local.get('pkce') && button('Anmeldung hängt?', pasteLogin, 'quiet'));
  const showDevices = async () => {
    dev.replaceChildren(h('p', { class: 'dimtext' }, 'Suche …'));
    try {
      const list = (await devices()).filter(usable), want = local.get('device');
      const pick = (d) => { if (d) local.set('device', { id: d.id, name: d.name }); else local.del('device'); forget(); showDevices(); };
      put(dev, h('ul', { class: 'list' }, [[null, 'Automatisch (dort, wo Spotify gerade spielt)'], ...list.map((d) => [d, d.name])].map(([d, n]) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => pick(d) }, h('div', {}, h('b', {}, n)), (d ? want?.name === d.name : !want) && icon('check'))))), !list.length && h('p', { class: 'dimtext' }, 'Gerade ist kein Gerät wach. Spotify dort kurz öffnen und noch einmal suchen.'));
    } catch (e) { dev.replaceChildren(errorCard(e, { login, retry: showDevices })); }
  };
  dev.append(button(local.get('device') ? `Gerät: ${local.get('device').name}` : 'Gerät: automatisch', showDevices, 'small quiet'));
  paint();
  return h('div', { class: 'page settings' }, h('header', { class: 'bar' }, iconButton('back', 'Zurück', back), h('h1', {}, 'Einstellungen'), h('span')), h('div', { class: 'scroll' },
    h('section', {}, h('h2', {}, 'Abspielen'),
      h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Song beginnt'), segmented([['begin', 'Am Anfang'], ['random', 'Zufällige Stelle']], pref('start'), (v) => setPref('start', v), 'Song beginnt')),
      h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Stopp nach'), segmented([[0, 'Aus'], [30, '30 s'], [60, '60 s']], pref('timer'), (v) => setPref('timer', v), 'Stopp nach')), dev,
      h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Lyrics bei Jahr raten'), segmented([[true, 'An'], [false, 'Aus']], pref('yearLyrics'), (v) => setPref('yearLyrics', v), 'Lyrics bei Jahr raten'))),
    h('section', {}, h('h2', {}, 'Spotify'), f.el, uriField(), conn),
    h('section', {}, h('h2', {}, 'Gut zu wissen'), h('ul', { class: 'notes' }, h('li', {}, h('b', {}, 'Tipp: Autoplay in Spotify ausschalten.'), ' Dort auf euer Profilbild, dann „Einstellungen und Datenschutz“, „Wiedergabe“. Sonst hängt Spotify von selbst fremde Songs an. Die App stoppt sie zwar, aber erst nach ein paar Sekunden.'), h('li', {}, 'AirPlay und Sonos: den Lautsprecher einmal in Spotify über AirPlay wählen. Die App lässt ihn unverändert.'), h('li', {}, 'Titel und Cover stehen auch in Spotify, auf dem Sperrbildschirm und im Kontrollzentrum.'), h('li', {}, 'Von Spotify erstellte Playlists sind gesperrt. Kopiert sie in eine eigene.'), h('li', {}, 'Nach sechs Monaten fragt Spotify einmal neu nach der Anmeldung.')),
      h('p', { class: 'dimtext' }, `Songdaten und Cover von Spotify, Erscheinungsjahre von MusicBrainz, Lyrics von LRCLIB. Gespeichert wird nur auf ${thisDevice().replace('dieses', 'diesem')}.`)),
    h('div', { class: 'stack end' }, button('Alle Daten löschen', () => confirmSheet('Alles löschen?', 'Playlists, Sets, Verlauf, korrigierte Jahre und die Spotify-Verbindung werden von diesem Gerät gelöscht.', 'Alles löschen', async () => { await wipeAll(); location.replace(redirectUri()); }, 'danger'), 'quiet')), version()));
});

// Der Speicher des Geräts antwortet nicht: lieber neu laden, als eine leere Bibliothek zu zeigen.
screen('stuck', () => first('Einen Moment noch', h('p', {}, `Der Speicher von ${thisDevice().replace('dieses', 'diesem')} antwortet gerade nicht. Eure Playlists sind nicht weg, neu laden hilft fast immer.`),
  button('Neu laden', () => location.reload(), 'main'), button('Trotzdem weiter', () => go('home', null, { replace: true }), 'quiet')));

// Rückkehr von Spotify, aber im falschen Fenster gelandet.
screen('elsewhere', () => first('Fast geschafft', h('p', {}, 'Die Anmeldung ist in Safari gelandet. Kopiert die Adresse, öffnet „Music“ vom Home-Bildschirm und tippt dort auf „Anmeldung hängt?“.'),
  button('Adresse kopieren', () => copy(self.LOGIN_URL ?? location.href), 'main'), button('Zur Startseite', () => go('home', null, { replace: true }), 'quiet')));
