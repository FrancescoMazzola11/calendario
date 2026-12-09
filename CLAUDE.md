# CLAUDE.md (da creare in ogni nuova chat e in ogni progetto)

## Skill e plugin da usare sempre
Dichiarati in `.claude/settings.json`. Installazione manuale:

```
claude plugin marketplace add JohnnyVizz/claude-kit
claude plugin install savvy-progress@claude-kit                      # progresso di task e subagent
claude plugin marketplace add karanb192/claude-code-mods
claude plugin install cache-tax@claude-code-mods                     # costo cache fredda / calda
claude plugin marketplace add BayramAnnakov/claude-reflect
claude plugin install claude-reflect@claude-reflect-marketplace      # /reflect: salva correzioni e preferenze
npx skills add mblode/agent-skills -g --agent claude-code -y         # include ui-animation
/plugin marketplace add greensock/gsap-skills                        # poi: /plugin install gsap-core, gsap-timeline (Claude Code)
```
Riavviare Claude Code (o `/reload-plugins`) dopo l'installazione.

Skill di design, sempre applicate a ogni UI:
- **ui-craft-pipeline** (Designer Smash, Emil Kowalski animate, Stageshow, Impeccable, Unslop)
- **gsap-skills** (greensock): GSAP per conteggi, barre e transizioni; solo proprietà transform e opacity; `gsap.matchMedia` o controllo di reduced-motion
- **ui-animation** (mblode/agent-skills): molla e easing, solo `transform`/`opacity`, mai `transition: all`, animazioni interrompibili, `prefers-reduced-motion`

## Do
- Testi dell'interfaccia in italiano; colori solo da variabili CSS, tema chiaro e scuro.
- Numeri che cambiano: conteggio fluido (`countTo`); valore finale subito con `prefers-reduced-motion`.
- Barre e conteggi con GSAP (CDN cdnjs gsap 3.12.5); le righe dei target si aggiornano in place, non si ricreano.
- Movimento solo con uno scopo (feedback, causa-effetto), 120-250 ms, `cubic-bezier(.2,0,0,1)`.
- Verificare con Playwright (clock fisso 2026-12-02) prima di ogni push; commit e push su `main` (GitHub Pages).
- Dichiarare ogni limite noto nel messaggio finale.

## Don't
- Niente em-dash, niente colori letterali, niente badge o card decorative, niente testo riempitivo.
- Niente `transition: all`, niente animazioni su layout se evitabili, niente movimento senza reduced-motion.
- Non esporre mai il client secret Google (vive solo fuori dal repo); nessun token su disco o nel codice.
- Non toccare `google-shim.js` o `config.js` senza motivo; non cambiare i testi su cui si appoggiano i test senza aggiornarli.
- Non riavviare in loop gli agenti dopo un limite di rate: riportare lo stato.
