// Jeder Fehler, den man zu sehen bekommt: was los ist und was man tun kann.
export class AppError extends Error {
  constructor(code, info = {}) { super(code); this.code = code; Object.assign(this, info); }
}
const clock = (s) => new Date(Date.now() + s * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const when = (s) => (!s ? 'Versucht es später noch einmal.' : s < 90 ? 'Geht in einer Minute wieder.' : s > 86400 ? `Geht wieder in ${Math.ceil(s / 86400)} Tagen.` : `Geht wieder ab ${clock(s)} Uhr.`);

export const explain = (e) => {
  const c = e?.code;
  const T = {
    login: ['Spotify-Anmeldung abgelaufen', 'Einmal neu verbinden, dann geht es an derselben Stelle weiter.', 'login', 'Neu verbinden'],
    client: ['Client ID stimmt nicht', 'Spotify kennt diese Client ID nicht. Vergleicht sie mit der im Spotify-Dashboard.', 'settings', 'Einstellungen'],
    offline: ['Keine Verbindung', 'Ohne Internet kann Spotify nicht gesteuert werden.', 'retry', 'Nochmal versuchen'],
    timeout: ['Spotify antwortet nicht', 'Das hat zu lange gedauert.', 'retry', 'Nochmal versuchen'],
    server: ['Spotify hat gerade ein Problem', 'Das liegt nicht an euch. Kurz warten hilft meistens.', 'retry', 'Nochmal versuchen'],
    quota: ['Spotify-Limit erreicht', `Die App hat ihr Kontingent an Anfragen verbraucht. ${when(e?.retryAfter)}`, 'retry', 'Nochmal versuchen'],
    rate: ['Zu viele Anfragen', `Spotify bremst kurz. ${when(e?.retryAfter)}`, 'retry', 'Nochmal versuchen'],
    user: ['Konto nicht freigeschaltet', 'Dieses Spotify-Konto gehört nicht zur App. Meldet euch mit dem Konto an, das die App im Dashboard angelegt hat, oder tragt es dort unter „User Management“ ein.', 'login', 'Anderes Konto'],
    premium: ['Spotify Premium nötig', 'Fernsteuern erlaubt Spotify nur mit Premium.', 'settings', 'Einstellungen'],
    device: ['Spotify schläft', 'Spotify kurz öffnen, dann zurück.', 'retry', 'Nochmal versuchen'],
    restricted: [e?.who ? `„${e.who}“ lässt sich nicht steuern` : 'Dieses Gerät lässt sich nicht steuern', 'Spotify lässt Apps manche Lautsprecher nicht steuern, zum Beispiel Sonos. Tippt in Spotify auf das Lautsprecher-Symbol und wählt denselben Lautsprecher über AirPlay. Danach geht es hier weiter.', 'spotify', 'Spotify öffnen'],
    gone: [e?.who ? `„${e.who}“ ist gerade nicht da` : 'Der Lautsprecher ist gerade nicht da', 'Öffnet Spotify und wählt den Lautsprecher dort noch einmal aus. Danach geht es hier von selbst weiter.', 'spotify', 'Spotify öffnen'],
    scope: ['Erlaubnis fehlt', 'Spotify hat das Ändern von Playlists nicht erlaubt.', null, null],
    song: ['Song nicht verfügbar', 'Spotify kann diesen Song gerade nicht abspielen.', 'skip', 'Überspringen'],
    stray: ['Spotify spielt etwas anderes', 'Es drängelt sich immer wieder ein fremder Song dazwischen. Schaltet in Spotify „Autoplay“ aus und leert dort die Warteschlange.', 'retry', 'Nochmal versuchen'],
    editorial: ['Diese Playlist gehört Spotify', 'Von Spotify erstellte Playlists darf keine App lesen. Trick: In Spotify auf „…“ tippen, „Zu anderer Playlist hinzufügen“ wählen und die Kopie hier einfügen.', null, null],
    missing: ['Playlist nicht lesbar', 'Sie ist privat, gelöscht oder der Link ist unvollständig. Bei fremden privaten Playlists hilft: in eine eigene Playlist kopieren.', null, null],
    search: ['Spotify-Suche gesperrt', 'Spotify lässt die App gerade nicht nach Songs suchen. Neue Hits kommen deshalb nicht dazu. Eure Playlists laufen normal weiter.', 'retry', 'Nochmal versuchen'],
    link: ['Das ist kein Playlist-Link', 'In Spotify: Playlist öffnen, „Teilen“, „Link kopieren“.', null, null],
    shortlink: ['Kurzlink', 'Kurzlinks von spotify.link kann die App nicht öffnen. Öffnet den Link einmal im Browser und kopiert die lange Adresse, die mit open.spotify.com beginnt.', null, null],
    empty: ['Keine Songs gefunden', 'In dieser Playlist sind keine abspielbaren Songs (Podcasts und lokale Dateien zählen nicht).', null, null],
  };
  const [title, text, action, label] = T[c] ?? ['Da ist etwas schiefgegangen', e?.message || 'Unbekannter Fehler', 'retry', 'Nochmal versuchen'];
  return { title, text, action, label };
};
