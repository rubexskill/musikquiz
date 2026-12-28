// Jeder Fehler bekommt einen klaren Satz und einen nächsten Schritt.
const E = {
  auth: ['Anmeldung abgelaufen', 'Verbinde dich einmal neu mit Spotify. Euer Spielstand bleibt erhalten.', 'login'],
  login: ['Anmeldung hat nicht geklappt', 'Spotify hat die Anmeldung abgelehnt. Prüfe, ob die Redirect-URI im Spotify-Dashboard genau gleich eingetragen ist, und versuch es noch einmal.', 'settings'],
  denied: ['Anmeldung abgebrochen', 'Ohne deine Zustimmung bei Spotify kann die App keine Playlists lesen.', 'login'],
  client: ['Client ID passt nicht', 'Spotify kennt diese Client ID nicht. Kopiere sie noch einmal aus dem Spotify-Dashboard.', 'settings'],
  premium: ['Spotify Premium fehlt', 'Zum Abspielen braucht das verbundene Konto Premium. Auch das Konto, dem die Spotify-App im Dashboard gehört, braucht Premium.', null],
  forbidden: ['Spotify erlaubt das nicht', 'Das verbundene Konto hat keinen Zugriff. Falls es nicht dein eigenes ist: Trag es im Spotify-Dashboard unter „User Management“ ein.', null],
  notfound: ['Playlist nicht gefunden', 'Der Link führt ins Leere oder die Playlist ist privat und gehört jemand anderem. Bitte den Besitzer, sie öffentlich zu machen.', null],
  editorial: ['Playlist von Spotify selbst', 'Playlists, die Spotify erstellt (z. B. „All Out 80s“ oder „Dein Mix der Woche“), darf keine App lesen. So geht es trotzdem: In Spotify die Playlist öffnen, „⋯“ antippen, „Zu anderer Playlist hinzufügen“ und eine eigene neue Playlist anlegen. Deren Link hier einfügen.', null],
  nodevice: ['Spotify schläft', 'Deine Spotify-App ist gerade nicht erreichbar.', 'wake'],
  quota: ['Spotify-Kontingent aufgebraucht', 'Spotify begrenzt, wie viele Anfragen deine App stellen darf. Das kann einige Stunden dauern. Euer Spielstand bleibt erhalten.', null],
  rate: ['Zu viele Anfragen', 'Spotify bremst gerade kurz. Warte einen Moment und versuch es dann noch einmal.', null],
  offline: ['Keine Verbindung', 'Spotify ist nicht erreichbar. Prüfe WLAN oder Mobilfunk.', null],
  timeout: ['Spotify antwortet nicht', 'Das hat zu lange gedauert. Versuch es noch einmal.', null],
  server: ['Störung bei Spotify', 'Spotify hat gerade selbst ein Problem. Versuch es gleich noch einmal.', null],
};
export function explain(e) {
  const [title, text, action] = E[e?.kind] || ['Das hat nicht geklappt', 'Unerwarteter Fehler. Versuch es noch einmal.', null];
  const wait = e?.kind === 'rate' && e.secs ? ` Wartezeit: etwa ${e.secs > 90 ? `${Math.ceil(e.secs / 60)} Minuten` : `${e.secs} Sekunden`}.` : '';
  return { title, text: text + wait, action, kind: e?.kind || 'unknown' };
}
