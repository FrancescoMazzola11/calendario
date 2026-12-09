// Configurazione pubblica. L'ID client OAuth di Google non è un segreto: identifica l'app, non dà accesso ai dati.
// Il "client secret" non serve a questa app (flusso browser) e non va mai committato.
window.APP_CONFIG = {
  googleClientId: "255617789561-n0ia24oa4p5dc2eccec24hcgma5hd4he.apps.googleusercontent.com",
  // Calendari aggiuntivi. "names": nomi come li vedi in Google Calendar (anche rinominati, "prefix" = basta l'inizio del nome);
  // "ids": identificativi diretti. cat: vacanza = viola (la casella del giorno diventa viola), lavoro = rosso, riviera = arancione.
  // Eventi nascosti: titolo esatto (maiuscole ininfluenti). Sono solo nascosti nella dashboard, non vengono cancellati da Google Calendar.
  hiddenTitles: ["Free", "Busy", "Away", "Tentative"],
  calendars: [
    { cat: "vacanza", names: ["Fêtes (France)", "Casa"],
      ids: ["it.french#holiday@group.v.calendar.google.com",
            "fr.french#holiday@group.v.calendar.google.com",
            "it.christian#holiday@group.v.calendar.google.com"] },
    { cat: "lavoro", names: ["Lavoro", "Calendar"] },
    { cat: "riviera", names: ["rivierarunclub"], prefix: true }
  ]
};
