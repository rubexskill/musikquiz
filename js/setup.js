// Startseite, Einrichtung und Einstellungen.
import { S, checkYears, createSet, currentSet, pref, saveRound, setPref, songsOf, wipeAll } from './state.js';
import { button, confirmSheet, errorCard, h, icon, iconButton, segmented, sheet, toast } from './ui.js';
import { back, go, screen } from './nav.js';
import { clientId, finishLogin, login, redirectUri, setClientId, signOut, signedIn, validClientId } from './spotify.js';
import { devices, forget, usable } from './player.js';
import { flame, startRound } from './play.js';
import { freeName, setsSheet } from './lists.js';
import { local } from './store.js';
import { position } from './game.js';

const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isPhone = () => /iPhone|iPod/.test(navigator.userAgent);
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

screen('home', () => {
  if (!clientId() || !signedIn()) return welcome();
  const set = currentSet();
  if (!set?.lists.length) return firstSet(set);
  checkYears(set);
  const r = S.round, live = r && !r.done && S.sets.some((s) => s.id === r.setId);
  const nav = (name, text, to) => h('button', { type: 'button', class: 'tool', onclick: () => go(to) }, icon(name, 26), h('span', {}, text));
  return h('div', { class: 'home' },
    h('div', { class: 'cover-art', 'aria-hidden': 'true' }, h('span', { class: 'vinyl' }, h('i', { class: 'shine' }), h('i', { class: 'label' }))),
    h('header', { class: 'brand' }, h('h1', {}, 'Jahrgang'), pref('best') > 0 && h('p', {}, flame(pref('best')), 'Längste Serie')),
    h('div', { class: 'cta' },
      h('button', { type: 'button', class: 'pickset', onclick: setsSheet }, h('span', {}, 'Set'), h('b', {}, set.name), h('small', {}, `${songsOf(set).length} Songs`), icon('next', 20)),
      live ? [button(`Weiterspielen (Song ${Math.max(1, position(r))}${r.size ? ` von ${r.size}` : ''})`, () => go('play'), 'main'), button('Neue Runde', () => confirmSheet('Neue Runde?', 'Die laufende Runde wird beendet. Eure Serie bleibt.', 'Neue Runde starten', () => { saveRound(null); go('home', null, { replace: true }); }), 'quiet')]
        : [segmented([[10, '10 Songs'], [20, '20 Songs'], [0, 'Endlos']], pref('size'), (v) => setPref('size', v), 'Länge der Runde'), button('Runde starten', () => startRound(), 'main')]),
    h('nav', { class: 'tools' }, nav('pen', 'Set anpassen', 'edit'), nav('clock', 'Verlauf', 'history'), nav('gear', 'Einstellungen', 'settings')), version());
});
screen('edit', () => { queueMicrotask(() => go('set', currentSet()?.id, { replace: true })); return null; });

const welcome = () => {
  if (isPhone() && !standalone() && !local.get('browserOk')) return h('div', { class: 'home first' }, h('header', { class: 'brand' }, h('h1', {}, 'Jahrgang'), h('p', {}, 'Songs hören, Jahr raten, gemeinsam.')),
    h('div', { class: 'cta' }, h('h2', {}, 'Zuerst auf den Home-Bildschirm'), h('ol', { class: 'steps' }, h('li', {}, 'Unten auf das Teilen-Symbol tippen (evtl. erst auf „…“).'), h('li', {}, '„Zum Home-Bildschirm“ wählen, dann „Hinzufügen“.'), h('li', {}, 'Jahrgang vom Home-Bildschirm öffnen und dort weitermachen. Safari und die App merken sich Dinge getrennt.')),
      button('Trotzdem hier weitermachen', () => { local.set('browserOk', true); go('home', null, { replace: true }); }, 'quiet')), version());
  const connect = button('Mit Spotify verbinden', () => { if (f.read()) login(); }, 'main', { disabled: !validClientId(clientId()) });
  const f = idField((ok) => { connect.disabled = !ok; });
  return h('div', { class: 'home first' }, h('div', { class: 'scroll' }, h('header', { class: 'brand' }, h('h1', {}, 'Jahrgang'), h('p', {}, 'Songs hören, Jahr raten, gemeinsam.')),
    h('div', { class: 'cta' }, f.el, connect, button('Woher bekomme ich die Client ID?', helpSheet, 'quiet'), local.get('pkce') && button('Anmeldung hängt?', pasteLogin, 'quiet')), version()));
};
const helpSheet = () => sheet('Client ID anlegen', [
  h('ol', { class: 'steps' }, h('li', {}, 'developer.spotify.com/dashboard öffnen und mit eurem Premium-Konto anmelden.'), h('li', {}, '„Create app“ antippen. Name und Beschreibung sind frei wählbar.'), h('li', {}, 'Bei „Redirect URIs“ die Adresse unten einfügen und „Add“ antippen.'), h('li', {}, '„Web API“ ankreuzen, Bedingungen annehmen, „Save“.'), h('li', {}, 'Die „Client ID“ kopieren und hier eintragen. Das „Client secret“ wird nicht gebraucht.')), uriField(),
  h('a', { class: 'btn quiet', href: 'https://developer.spotify.com/dashboard', target: '_blank', rel: 'noopener' }, 'Dashboard öffnen')]);

const firstSet = (set) => h('div', { class: 'home first' }, h('header', { class: 'brand' }, h('h1', {}, 'Jahrgang'), h('p', {}, 'Spotify ist verbunden.')),
  h('div', { class: 'cta' }, h('h2', {}, 'Jetzt eine Playlist dazu'), h('p', { class: 'dimtext' }, 'In Spotify die Playlist öffnen, „Teilen“ und „Link kopieren“ antippen.'), button('Playlist hinzufügen', () => go('set', (set ?? createSet(freeName())).id), 'main'), S.sets.length > 1 && button('Anderes Set wählen', setsSheet, 'quiet'), button('Einstellungen', () => go('settings'), 'quiet')), version());

screen('settings', () => {
  const f = idField(), dev = h('div', { class: 'devs' });
  const conn = h('div', { class: 'stack' });
  const paint = () => conn.replaceChildren(signedIn() ? h('p', { class: 'ok' }, icon('check', 20), 'Mit Spotify verbunden') : h('p', { class: 'dimtext' }, 'Nicht verbunden'),
    signedIn() ? button('Verbindung trennen', () => { signOut(); forget(); paint(); toast('Getrennt'); }, 'quiet') : button('Mit Spotify verbinden', () => { if (f.read()) login(); }, 'main'), !signedIn() && local.get('pkce') && button('Anmeldung hängt?', pasteLogin, 'quiet'));
  const showDevices = async () => {
    dev.replaceChildren(h('p', { class: 'dimtext' }, 'Suche …'));
    try {
      const list = (await devices()).filter(usable), want = local.get('device');
      const pick = (d) => { if (d) local.set('device', { id: d.id, name: d.name }); else local.del('device'); forget(); showDevices(); };
      dev.replaceChildren(h('ul', { class: 'list' }, [[null, 'Automatisch (dieses Handy)'], ...list.map((d) => [d, d.name])].map(([d, n]) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => pick(d) }, h('div', {}, h('b', {}, n)), (d ? want?.name === d.name : !want) && icon('check'))))), !list.length && h('p', { class: 'dimtext' }, 'Gerade ist kein Gerät wach. Spotify dort kurz öffnen und noch einmal suchen.'));
    } catch (e) { dev.replaceChildren(errorCard(e, { login, retry: showDevices })); }
  };
  dev.append(button(local.get('device') ? `Gerät: ${local.get('device').name}` : 'Gerät: automatisch', showDevices, 'small quiet'));
  paint();
  return h('div', { class: 'page' }, h('header', { class: 'bar' }, iconButton('back', 'Zurück', back), h('h1', {}, 'Einstellungen'), h('span')), h('div', { class: 'scroll' },
    h('section', {}, h('h2', {}, 'Abspielen'),
      h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Song beginnt'), segmented([['begin', 'Am Anfang'], ['random', 'Zufällige Stelle']], pref('start'), (v) => setPref('start', v), 'Song beginnt')),
      h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Stopp nach'), segmented([[0, 'Aus'], [30, '30 s'], [60, '60 s']], pref('timer'), (v) => setPref('timer', v), 'Stopp nach')), dev),
    h('section', {}, h('h2', {}, 'Spotify'), f.el, uriField(), conn),
    h('section', {}, h('h2', {}, 'Gut zu wissen'), h('ul', { class: 'notes' }, h('li', {}, 'Titel und Cover stehen auch in Spotify, auf dem Sperrbildschirm und in der Dynamic Island. Die Insel lässt sich wegwischen.'), h('li', {}, 'Von Spotify erstellte Playlists sind gesperrt. Kopiert sie in eine eigene.'), h('li', {}, 'Nach sechs Monaten fragt Spotify einmal neu nach der Anmeldung.')),
      h('p', { class: 'dimtext' }, 'Songdaten und Cover von Spotify, Erscheinungsjahre von MusicBrainz. Alles bleibt auf diesem Gerät.')),
    h('div', { class: 'stack end' }, button('Alle Daten löschen', () => confirmSheet('Alles löschen?', 'Sets, Verlauf, korrigierte Jahre und die Spotify-Verbindung werden von diesem Gerät gelöscht.', 'Alles löschen', async () => { await wipeAll(); location.replace(redirectUri()); }, 'danger'), 'quiet')), version()));
});

// Rückkehr von Spotify, aber im falschen Fenster gelandet.
screen('elsewhere', () => h('div', { class: 'home first' }, h('header', { class: 'brand' }, h('h1', {}, 'Fast geschafft')), h('div', { class: 'cta' }, h('p', {}, 'Die Anmeldung ist in Safari gelandet. Kopiert die Adresse, öffnet Jahrgang vom Home-Bildschirm und tippt dort auf „Anmeldung hängt?“.'),
  button('Adresse kopieren', () => copy(self.LOGIN_URL ?? location.href), 'main'), button('Zur Startseite', () => go('home', null, { replace: true }), 'quiet'))));
