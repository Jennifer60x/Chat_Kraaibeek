# Kraaibeek Ernährungssprechstunde — Chat-System

Zwei Dateien, ein fertiges System:

```
kraaibeek-chat/
├── server/
│   ├── server.js        ← WebSocket-Server (Node.js)
│   └── package.json
└── client/
    └── index.html       ← Frontend (Nutzer + Berater)
```

---

## Lokal testen

```bash
cd server
npm install
npm start
# Server läuft auf http://localhost:3001
```

Dann `client/index.html` im Browser öffnen. Fertig.

---

## Deployment auf Render (kostenlos)

### 1. Server deployen

1. Repo auf GitHub pushen (oder nur den `server/`-Ordner)
2. Auf [render.com](https://render.com) → **New → Web Service**
3. Einstellungen:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** Node
4. Deploy → eure URL lautet: `https://EUER-SERVICE.onrender.com`

### 2. Frontend anpassen

In `client/index.html` die Zeile suchen:
```js
let SERVER_URL = localStorage.getItem('kb_server_url') || 'ws://localhost:3001';
```

Ändern zu:
```js
let SERVER_URL = localStorage.getItem('kb_server_url') || 'wss://EUER-SERVICE.onrender.com';
```

### 3. Frontend hosten

Die `index.html` kann auf jedem statischen Hosting liegen:
- **Render Static Site** (kostenlos)
- **Netlify** (Datei einfach reinziehen)
- **Eurer eigene Website** (einfach hochladen)

---

## Einbetten in Articulate Rise

In Rise einen **„Web-Block"** einfügen und die URL eurer gehosteten `index.html` eintragen.

> **Hinweis:** Rise verwendet iframes. Stellt sicher, dass euer Hosting HTTPS verwendet (Render macht das automatisch), damit der iframe geladen wird.

---

## Zwei getrennte URLs (empfohlen für Produktion)

| URL | Für wen |
|-----|---------|
| `https://eure-domain.de/sprechstunde` | Mitarbeitende — nur Nutzer-Tab sichtbar |
| `https://eure-domain.de/berater` | Euer Team — direkt Berater-Ansicht |

Dafür in der `index.html` oben im `<script>`-Block ergänzen:
```js
// Automatisch Berater-Ansicht bei ?berater in der URL
if (location.search.includes('berater') || location.hash === '#berater') {
  switchView('advisor');
}
```

Dann:
- Mitarbeitende bekommen: `index.html` (normaler Link)
- Berater bekommen: `index.html#berater` (direkt im Dashboard)

---

## Datenschutz & nächste Schritte

Das System speichert Gespräche aktuell **im RAM des Servers** — ein Server-Neustart löscht alle Verläufe. Für persistente Speicherung empfehlen wir:

- **Supabase** (kostenlos, DSGVO-konform, EU-Server wählbar)
- Tabelle `sessions` + Tabelle `messages` → ca. 2h Integrationsaufwand

Bei Bedarf können wir das ergänzen.
