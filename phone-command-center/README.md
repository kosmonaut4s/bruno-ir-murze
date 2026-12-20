# Phone Command Center

Persönliches Android-Kontrollzentrum für das Samsung S25 Ultra.
Expo (SDK 58) + React Native + TypeScript + Expo Router. Gebaut wird in der Cloud (EAS), kein PC nötig.

## Stand: Etappe 1

- Dunkles Design-System (`src/theme/tokens.ts`)
- Dashboard mit **echten** Gerätedaten: Modell, Android-Version, RAM, Speicher frei/gesamt, Akku, Ladezustand, Energiesparmodus (Pull-to-Refresh)
- Übersicht der 10 Module mit ehrlichen Android-Grenzen je Modul (`src/data/modules.ts`)
- Keine Berechtigungen angefordert (`android.permissions: []`)

## Struktur

```
src/app/            Screens (Expo Router)
  index.tsx         Dashboard
  module/[id].tsx   Moduldetail
src/components/     UI-Bausteine
src/hooks/          Gerätedaten
src/data/           Module, Etappe, Formatierung
src/theme/          Design-Tokens
```

## Arbeiten nur mit dem Handy

1. **Codespace öffnen** (Chrome → GitHub → Code → Codespaces). Die `.devcontainer`-Konfiguration installiert Node 22 und die Abhängigkeiten.
   Hinweis: Codespaces liest `.devcontainer/` nur im Wurzelverzeichnis des Repos. Solange das Projekt in einem Unterordner liegt, Terminal öffnen und `cd phone-command-center && npm ci` ausführen.
2. Prüfen: `npm run typecheck` und `npx expo-doctor`
3. Expo-Konto verbinden (einmalig): `npx eas-cli@latest login`, dann `npx eas-cli@latest init` (trägt die Projekt-ID in `app.json` ein)
4. **APK bauen:** `npm run build:apk` → EAS baut in der Cloud, am Ende kommt ein Link/QR-Code zur APK. Auf dem Samsung öffnen und installieren („Unbekannte Apps installieren“ für Chrome erlauben).

Build-Profile (`eas.json`):
- `preview` – normale APK zum Installieren
- `development` – Development Build (für schnelles Testen mit `npx expo start --tunnel`)
- `production` – AAB für Google Play

## Regeln

- Nichts wird ohne Bestätigung gelöscht.
- API-Schlüssel nie im App-Code; Claude-API später nur über eigenen Server-Proxy.
- Native Ordner `android/` werden generiert (CNG) und nicht eingecheckt.
