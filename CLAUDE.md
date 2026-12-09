# Calendario: regole di progetto

## Plugin Claude Code obbligatori (in ogni progetto)
Dichiarati in `.claude/settings.json`; alla prima apertura Claude Code propone di installarli. Installazione manuale:

```
claude plugin marketplace add JohnnyVizz/claude-kit
claude plugin install savvy-progress@claude-kit            # progresso di task e subagent
claude plugin marketplace add karanb192/claude-code-mods
claude plugin install cache-tax@claude-code-mods           # costo cache fredda / calda
claude plugin marketplace add BayramAnnakov/claude-reflect
claude plugin install claude-reflect@claude-reflect-marketplace   # /reflect: salva correzioni e preferenze
```
Riavviare Claude Code (o `/reload-plugins`) dopo l'installazione.

## Stile
- Italiano nei testi dell'interfaccia, niente em-dash, colori solo da variabili CSS (tema chiaro e scuro).
- Numeri che cambiano: conteggio fluido (`countTo`), valore finale subito con `prefers-reduced-motion`.
- Deploy: commit e push su `main` (GitHub Pages).
