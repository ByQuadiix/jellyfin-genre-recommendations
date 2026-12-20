# Jellyfin Genre Recommendations Plugin

[![Build & Release](https://github.com/ByQuadiix/jellyfin-genre-recommendations/actions/workflows/build.yml/badge.svg)](https://github.com/ByQuadiix/jellyfin-genre-recommendations/actions/workflows/build.yml)

Zeigt **wöchentlich wechselnde Genre-Empfehlungen** in **einer kompakten Reihe aus Genre-Ordner-Karten** direkt auf der Jellyfin-Startseite – **vor** der „Weiterschauen“-Sektion. Beim Klick auf einen Genre-Ordner öffnet sich ein Modal mit allen empfohlenen Serien und Filmen (inkl. Schnellwechsel zwischen den Genres).

> **Hinweis zur Startseiten-Injektion:** Das Plugin nutzt automatisch das [**File Transformation**](https://github.com/IAmParadox27/jellyfin-plugin-file-transformation)-Plugin, um sein Skript (`../GenreRecommendations/InjectionScript`) in `index.html` einzubinden. Ist *File Transformation* nicht installiert, versucht es als Fallback die lokale `index.html` direkt zu patchen (funktioniert nur bei beschreibbarem Web-Root).

## Genre-Reihen

| Reihe | Erfasste Genre-Tags (DE & EN) |
|---|---|
| Action | `Action`, `Action & Adventure`, `Aktion` |
| Abenteuer | `Adventure`, `Abenteuer`, `Action & Adventure` |
| Comedy | `Comedy`, `Komödie` |
| Drama | `Drama` |
| Fantasy | `Fantasy`, `Sci-Fi & Fantasy` |
| Horror | `Horror` |
| Mystery | `Mystery`, `Geheimnis` |
| Romance | `Romance`, `Romantik` |
| Thriller | `Thriller`, `Suspense` |
| Science Fiction | `Science Fiction`, `Sci-Fi`, `Sci-Fi & Fantasy` |
| Krimi | `Krimi`, `Crime` |
| Krieg | `War`, `Krieg`, `War & Politics` |
| Romance & Comedy | `Romance`, `Romantik`, `Comedy`, `Komödie` (kombiniert) |

Die Empfehlungen werden zufällig aus der gewählten Bibliothek zusammengestellt und **jeden Montag um 03:00 Uhr** über einen Jellyfin Scheduled Task neu generiert.

## Installation

### Option 1: Über das Jellyfin Plugin-Repository (empfohlen)
1. In Jellyfin unter **Dashboard → Plugins → Repositories** ein neues Repository hinzufügen:
   ```text
   https://raw.githubusercontent.com/ByQuadiix/jellyfin-genre-recommendations/master/manifest.json
   ```
2. Im Katalog **Genre Recommendations** installieren.
3. Empfohlen: **File Transformation** installieren (falls noch nicht vorhanden).
4. Jellyfin neu starten.

### Option 2: Manuell aus GitHub Releases
1. Neuestes ZIP unter [Releases](https://github.com/ByQuadiix/jellyfin-genre-recommendations/releases) herunterladen.
2. In den Jellyfin Plugin-Ordner entpacken:
   - **Linux:** `~/.local/share/jellyfin/plugins/Genre Recommendations_<version>/`
   - **Windows:** `%APPDATA%\jellyfin\plugins\Genre Recommendations_<version>\`
   - **Docker:** `/config/plugins/Genre Recommendations_<version>/`
3. Jellyfin neu starten.

### Option 3: Lokal bauen
Voraussetzung: **.NET 10 SDK**

```bash
git clone https://github.com/ByQuadiix/jellyfin-genre-recommendations.git
cd jellyfin-genre-recommendations
dotnet restore Jellyfin.Plugin.GenreRecommendations/Jellyfin.Plugin.GenreRecommendations.csproj
dotnet build Jellyfin.Plugin.GenreRecommendations/Jellyfin.Plugin.GenreRecommendations.csproj --configuration Release --output ./build-output
```

Die fertige DLL liegt anschließend unter `build-output/Jellyfin.Plugin.GenreRecommendations.dll`.

## Konfiguration

Unter **Dashboard → Plugins → Genre Recommendations**:

1. **Quell-Bibliothek** wählen (z. B. *Anime*, *Filme*, *Serien*)
2. **Anzahl Items pro Genre-Reihe** festlegen (1–20, Standard: 8)
3. **Einstellungen speichern**
4. **Jetzt aktualisieren** klicken (oder auf den wöchentlichen Task am Montag um 03:00 Uhr warten)
5. Startseite neu laden (`Strg+F5`)

## Troubleshooting

- **Auf der Startseite wird nichts angezeigt:**
  1. Prüfen, ob unter **Dashboard → Plugins** tatsächlich **`Genre Recommendations`** geladen ist (und nicht versehentlich nur ein älteres `Anime Recommendations`-Plugin).
  2. Prüfen, ob im Plugin-Setup **Quell-Bibliothek gespeichert** und **„Jetzt aktualisieren“** ausgeführt wurde (`Genre-Reihen im Cache` > 0).
  3. Prüfen, ob **File Transformation** installiert ist oder das Skript `../GenreRecommendations/InjectionScript` im Browser (DevTools → Network/Console) geladen wird.
  4. Browser-Cache leeren (`Strg+F5`).
- **Einige Genre-Reihen fehlen:** Eine Reihe wird nur erzeugt, wenn mindestens ein Titel in der gewählten Bibliothek eines der zugehörigen Genre-Tags besitzt.

## Technische Details

| Komponente | Beschreibung |
|---|---|
| **Server Plugin (C# / .NET 10)** | `BasePlugin`, DI via `MediaBrowser.Controller.Plugins.IPluginServiceRegistrator`, Scheduled Task, REST API |
| **Startseiten-Injektion** | Runtime-Patching über `File Transformation` (Fallback: `index.html`) |
| **Injection Endpoint** | `GET /GenreRecommendations/InjectionScript` (`AllowAnonymous`) |
| **API Endpoints** | `GET /GenreRecommendations/Sections` (`Authorize`), `GET /GenreRecommendations/Libraries`, `POST /GenreRecommendations/Refresh` |
| **Cache** | `genre_recommendations.json` im Jellyfin Data-Verzeichnis |
| **Kompatibilität** | Jellyfin 12+ (.NET 10) |

## GitHub Workflow & Release erstellen

Der Workflow [`.github/workflows/build.yml`](.github/workflows/build.yml) läuft automatisch bei:
- jedem `push` oder `pull_request` auf `master` (Build + ZIP als Artifact)
- jedem `workflow_dispatch` (manueller Start in GitHub Actions)
- jedem gepushten Versions-Tag (`v*.*.*.*`) → baut die Release-ZIP inkl. `meta.json`, erstellt das GitHub Release, berechnet die MD5-Prüfsumme und aktualisiert `manifest.json` sortiert auf `master`.

Neues Release veröffentlichen:
1. `<Version>`, `<AssemblyVersion>` und `<FileVersion>` in `Jellyfin.Plugin.GenreRecommendations/Jellyfin.Plugin.GenreRecommendations.csproj` erhöhen (z. B. `1.1.0.0`) und auf `master` pushen.
2. Tag setzen und pushen:
   ```bash
   git tag v1.1.0.0
   git push origin v1.1.0.0
   ```
