# Calendario personale

Dashboard statica (HTML + JS, nessuna build) che legge e scrive su Google Calendar:
briefing settimanale, slot liberi, aggiunta rapida di eventi, target settimanali (palestra, bachata, corsa) e storico.
Target e "+1 fatto" sono salvati in un file privato nella cartella nascosta dell'app sul tuo Google Drive, quindi si sincronizzano tra dispositivi.
Nessun server, nessun database esterno: il browser parla solo con le API Google.

## Messa online con GitHub Pages

1. Nel repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, cartella `/ (root)`.
2. Il sito sarà su `https://<tuo-utente>.github.io/<nome-repo>/`.

## Configurare l'accesso a Google (una volta, circa 5 minuti, gratis)

1. Vai su https://console.cloud.google.com e crea un progetto (es. "Calendario").
2. **API e servizi → Libreria**: abilita **Google Calendar API** e **Google Drive API**.
3. **Schermata di consenso OAuth**: tipo *Esterno*, nome app a piacere, la tua email come contatto. Lascia lo stato *In fase di test* e in **Utenti di test** aggiungi la tua email Google.
4. **Credenziali → Crea credenziali → ID client OAuth → Applicazione web**.
   In **Origini JavaScript autorizzate** inserisci l'indirizzo del sito, per esempio `https://francescomazzola11.github.io` (senza percorso e senza `/` finale). Per provare in locale aggiungi anche `http://localhost:8000`.
5. Copia l'ID client (finisce con `.apps.googleusercontent.com`) in `config.js` e fai commit.
6. Apri il sito, premi **Accedi con Google**. Google avvisa che l'app non è verificata: è normale per un'app tua in fase di test, scegli *Avanzate → Continua*. Accetta i due permessi (eventi del calendario e dati dell'app su Drive).

Con l'app in fase di test, Google fa scadere l'autorizzazione dopo 7 giorni: basta premere di nuovo **Accedi con Google**.

## Privacy

- Il token di accesso resta in memoria e non viene salvato.
- Permessi richiesti: `calendar.events` (leggere e creare eventi) e `drive.appdata` (solo il file di stato dell'app, invisibile nel tuo Drive).
- Il repository contiene solo codice e l'ID client, che è pubblico per natura. Non committare mai chiavi segrete.

## Provare in locale

```
python3 -m http.server 8000
```
poi apri http://localhost:8000.

## Struttura

- `index.html`: l'applicazione.
- `google-shim.js`: collega l'app a Google Calendar e a Drive.
- `config.js`: ID client Google.
