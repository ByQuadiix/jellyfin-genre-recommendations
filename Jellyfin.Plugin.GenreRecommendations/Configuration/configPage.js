export default function (view) {
    var PLUGIN_ID = 'a3b1c5d2-e4f6-4801-b9c7-3d2e8f1a0b5c';

    var elLibrary = view.querySelector('#selectSourceLibrary');
    var elItems = view.querySelector('#inputItemsPerGenre');
    var elStatus = view.querySelector('#statusMessage');
    var elLastRefresh = view.querySelector('#lastRefreshTime');
    var elCachedCount = view.querySelector('#cachedGenreCount');
    var btnSave = view.querySelector('#btnSave');
    var btnRefresh = view.querySelector('#btnRefresh');

    var statusTimer = null;
    function showStatus(msg, type) {
        if (!elStatus) return;
        var colors = { success: '#4caf50', error: '#f44336', info: '#2196f3' };
        elStatus.textContent = msg;
        elStatus.style.background = (type === 'success' ? '#1b3a1b' : type === 'error' ? '#3a1b1b' : '#1b2a3a');
        elStatus.style.color = colors[type] || '#fff';
        elStatus.style.display = 'block';
        if (statusTimer) clearTimeout(statusTimer);
        statusTimer = setTimeout(function () { elStatus.style.display = 'none'; }, 6000);
    }

    function errText(e) {
        if (!e) return 'Unbekannter Fehler';
        if (e.message) return e.message;
        if (e.status) return 'HTTP ' + e.status;
        return 'Server nicht erreichbar';
    }

    async function loadLibraries() {
        try {
            var libs = await ApiClient.getJSON(ApiClient.getUrl('GenreRecommendations/Libraries'));
            elLibrary.innerHTML = '<option value="">-- Bibliothek wählen --</option>';
            if (Array.isArray(libs)) {
                libs.forEach(function (lib) {
                    var opt = document.createElement('option');
                    opt.value = lib.id;
                    opt.textContent = lib.name;
                    elLibrary.appendChild(opt);
                });
            }
            if (!libs || libs.length === 0) {
                showStatus('Keine Bibliotheken gefunden.', 'info');
            }
        } catch (e) {
            showStatus('Fehler beim Laden der Bibliotheken: ' + errText(e), 'error');
        }
    }

    async function loadConfig() {
        try {
            var cfg = await ApiClient.getPluginConfiguration(PLUGIN_ID);
            if (cfg.SourceLibraryId) elLibrary.value = cfg.SourceLibraryId;
            if (cfg.ItemsPerGenre) elItems.value = cfg.ItemsPerGenre;

            if (cfg.LastRefresh && cfg.LastRefresh !== '0001-01-01T00:00:00Z') {
                elLastRefresh.textContent = new Date(cfg.LastRefresh).toLocaleString('de-DE');
            } else {
                elLastRefresh.textContent = 'Noch nicht aktualisiert';
            }
        } catch (e) {
            showStatus('Fehler beim Laden der Konfiguration: ' + errText(e), 'error');
        }

        try {
            var sections = await ApiClient.getJSON(ApiClient.getUrl('GenreRecommendations/Sections'));
            var genres = sections ? (sections.genres || sections.Genres || []) : [];
            elCachedCount.textContent = genres.length + ' Genre-Reihen';
        } catch (e) {
            elCachedCount.textContent = 'Keine Daten';
        }
    }

    async function saveConfig() {
        var libId = elLibrary.value;
        if (!libId) {
            showStatus('Bitte eine Bibliothek auswählen.', 'error');
            return;
        }

        var items = parseInt(elItems.value, 10);
        if (isNaN(items) || items < 1 || items > 20) {
            showStatus('Anzahl muss zwischen 1 und 20 liegen.', 'error');
            return;
        }

        try {
            var cfg = await ApiClient.getPluginConfiguration(PLUGIN_ID);
            cfg.SourceLibraryId = libId;
            cfg.SourceLibraryName = elLibrary.options[elLibrary.selectedIndex].textContent;
            cfg.ItemsPerGenre = items;
            await ApiClient.updatePluginConfiguration(PLUGIN_ID, cfg);
            showStatus('Einstellungen gespeichert!', 'success');
        } catch (e) {
            showStatus('Fehler beim Speichern: ' + errText(e), 'error');
        }
    }

    async function triggerRefresh() {
        var libId = elLibrary.value;
        if (!libId) {
            showStatus('Bitte zuerst eine Bibliothek auswählen und speichern.', 'error');
            return;
        }

        showStatus('Aktualisierung läuft – bitte warten…', 'info');
        try {
            await ApiClient.ajax({ url: ApiClient.getUrl('GenreRecommendations/Refresh'), type: 'POST' });
            showStatus('Empfehlungen wurden erfolgreich aktualisiert!', 'success');
            await loadConfig();
        } catch (e) {
            showStatus('Fehler bei der Aktualisierung: ' + errText(e), 'error');
        }
    }

    var isInitializing = false;
    async function initialize() {
        if (isInitializing) return;
        isInitializing = true;
        try {
            await loadLibraries();
            await loadConfig();
        } finally {
            isInitializing = false;
        }
    }

    btnSave.addEventListener('click', saveConfig);
    btnRefresh.addEventListener('click', triggerRefresh);
    view.addEventListener('viewshow', initialize);

    // Fallback falls viewshow bereits ausgelöst wurde
    initialize();
}
