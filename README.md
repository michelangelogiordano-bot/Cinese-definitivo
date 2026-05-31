# Hanzi 8000 - PWA installabile

App React/Vite per imparare a scrivere caratteri cinesi da cellulare, tablet e PC.

## Cosa contiene

- Griglia di scrittura touch con dito o pennino
- Pinyin e significato per ogni carattere
- Dizionario caricabile fino a circa 8.000 caratteri
- Studio per blocchi da 50, 100 o 200 caratteri
- Filtri: tutti, nuovi, ripasso, conosciuti
- Salvataggio locale dei progressi
- Importazione dizionario CSV/JSON
- Esportazione progressi
- Manifest PWA
- Service worker offline
- Icone PNG 192/512
- Pulsante “Installa app”

## Installazione in locale

```bash
npm install
npm run dev
```

Apri l’indirizzo indicato da Vite, di solito:

```text
http://localhost:5173
```

## Deploy su GitHub + Vercel

```bash
git init
git add .
git commit -m "Prima versione Hanzi 8000 PWA"
git branch -M main
git remote add origin https://github.com/TUO-UTENTE/hanzi-8000-pwa.git
git push -u origin main
```

Poi vai su Vercel, scegli **Add New Project**, importa il repository GitHub e conferma il deploy.

## Come installarla sul cellulare

### Android / Chrome

1. Apri l’URL Vercel dell’app da Chrome.
2. Attendi qualche secondo.
3. Premi il pulsante rosso **Installa app**, oppure apri il menu ⋮ di Chrome.
4. Scegli **Installa app** oppure **Aggiungi alla schermata Home**.
5. L’icona apparirà come una normale app.

### iPhone / Safari

1. Apri l’URL Vercel dell’app da Safari.
2. Premi il pulsante **Condividi**.
3. Seleziona **Aggiungi alla schermata Home**.
4. Conferma.

Su iPhone il pulsante interno “Installa app” non può aprire direttamente la finestra di installazione: Apple richiede il passaggio manuale da Safari.

## Nota sul dizionario

Il pulsante **Carica 8000 caratteri** tenta di scaricare dati Unihan con:

- carattere
- pinyin
- significato/glossa

Le definizioni automatiche sono principalmente in inglese. Puoi aggiungere una tua traduzione italiana carattere per carattere oppure importare un dizionario CSV/JSON già tradotto.

Formato JSON consigliato:

```json
[
  { "char": "一", "pinyin": "yī", "meaning": "uno; singolo; primo", "level": "base" },
  { "char": "人", "pinyin": "rén", "meaning": "persona; essere umano; gente", "level": "base" }
]
```

Formato CSV semplice:

```csv
一,yī,uno; singolo; primo
人,rén,persona; essere umano; gente
```

## Importante

Questa versione permette di scrivere sulla griglia, salvare i progressi e ripassare. Non controlla ancora automaticamente l’ordine dei tratti né riconosce se il carattere è scritto correttamente come Skritter.
