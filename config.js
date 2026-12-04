// Configurazione pubblica. L'ID client OAuth di Google non è un segreto: identifica l'app, non dà accesso ai dati.
// Il "client secret" non serve a questa app (flusso browser) e non va mai committato.
window.APP_CONFIG = {
  googleClientId: "255617789561-n0ia24oa4p5dc2eccec24hcgma5hd4he.apps.googleusercontent.com",
  // Calendari di vacanze e festività: le loro caselle diventano viola.
  // I nomi sono quelli che vedi in Google Calendar (anche rinominati); gli ID sono un'alternativa.
  holidayCalendarNames: ["Fêtes (France)", "Casa"],
  holidayCalendarIds: ["it.french#holiday@group.v.calendar.google.com"]
};
