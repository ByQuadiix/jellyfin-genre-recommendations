/**
 * Genre Recommendations – Jellyfin Web Plugin
 * Zeigt eine einzelne horizontale Reihe aus Genre-Ordner-Karten auf der
 * Startseite (VOR "Weiterschauen"). Beim Klick auf einen Genre-Ordner öffnet
 * sich ein Modal mit den empfohlenen Serien und Filmen dieses Genres.
 */
(function () {
    'use strict';

    var CACHE = null;
    var INJECT_TIMER = null;
    var RETRY_COUNT = 0;
    var MAX_RETRIES = 25;
    var OBSERVER = null;
    var ACTIVE_MODAL = null;
    var ESC_HANDLER = null;

    function waitForApiClient(fn) {
        if (typeof ApiClient !== 'undefined' && typeof ApiClient.getUrl === 'function') {
            fn();
        } else {
            setTimeout(function () { waitForApiClient(fn); }, 150);
        }
    }

    function ensureStyles() {
        if (document.getElementById('gr-styles')) return;
        var style = document.createElement('style');
        style.id = 'gr-styles';
        style.textContent = [
            '.gr-row-section { margin-bottom: 1.5em; }',
            '.gr-folder-row { display: flex; gap: 14px; overflow-x: auto; padding-top: 4px; padding-bottom: 12px; scrollbar-width: none; }',
            '.gr-folder-row::-webkit-scrollbar { display: none; }',
            '.gr-folder-card { flex: 0 0 auto; width: 170px; cursor: pointer; background: transparent; border: none; padding: 0; color: inherit; text-align: left; font: inherit; }',
            '.gr-folder-card:focus-visible { outline: 2px solid #00a4dc; outline-offset: 4px; border-radius: 10px; }',
            '.gr-folder-thumb { position: relative; aspect-ratio: 16 / 10; border-radius: 10px; overflow: hidden; background: #1c1f26; border: 1px solid rgba(255,255,255,0.08); transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease; }',
            '.gr-folder-card:hover .gr-folder-thumb { transform: translateY(-2px) scale(1.02); border-color: rgba(0,164,220,0.65); box-shadow: 0 10px 24px rgba(0,0,0,0.45); }',
            '.gr-folder-collage { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; width: 100%; height: 100%; gap: 2px; background: #111318; }',
            '.gr-folder-collage img { width: 100%; height: 100%; object-fit: cover; display: block; background: #1c1f26; }',
            '.gr-folder-collage-single { display: block; width: 100%; height: 100%; }',
            '.gr-folder-collage-single img { width: 100%; height: 100%; object-fit: cover; display: block; }',
            '.gr-folder-overlay { position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.35) 55%, rgba(0,0,0,0.12) 100%); display: flex; flex-direction: column; justify-content: flex-end; padding: 10px 11px; }',
            '.gr-folder-icon { position: absolute; top: 8px; left: 9px; font-size: 0.78em; padding: 2px 7px; border-radius: 999px; background: rgba(0,0,0,0.6); color: rgba(255,255,255,0.9); border: 1px solid rgba(255,255,255,0.15); backdrop-filter: blur(4px); }',
            '.gr-folder-name { font-size: 0.96em; font-weight: 700; color: #fff; line-height: 1.2; text-shadow: 0 1px 4px rgba(0,0,0,0.8); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
            '.gr-folder-count { font-size: 0.74em; color: rgba(255,255,255,0.78); margin-top: 2px; text-shadow: 0 1px 3px rgba(0,0,0,0.8); }',
            '.gr-modal-backdrop { position: fixed; inset: 0; z-index: 10000; background: rgba(0,0,0,0.78); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box; }',
            '.gr-modal { width: 100%; max-width: 1040px; max-height: 86vh; background: #14171f; border: 1px solid rgba(255,255,255,0.12); border-radius: 14px; box-shadow: 0 24px 64px rgba(0,0,0,0.7); display: flex; flex-direction: column; overflow: hidden; color: #fff; }',
            '.gr-modal-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border-bottom: 1px solid rgba(255,255,255,0.08); }',
            '.gr-modal-title-wrap { display: flex; flex-direction: column; min-width: 0; }',
            '.gr-modal-title { margin: 0; font-size: 1.25em; font-weight: 700; color: #fff; }',
            '.gr-modal-subtitle { font-size: 0.82em; color: rgba(255,255,255,0.65); margin-top: 2px; }',
            '.gr-modal-close { background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); color: #fff; width: 34px; height: 34px; border-radius: 50%; cursor: pointer; font-size: 1.15em; line-height: 1; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: background 0.15s ease; }',
            '.gr-modal-close:hover { background: rgba(255,255,255,0.2); }',
            '.gr-modal-tabs { display: flex; gap: 6px; padding: 10px 20px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid rgba(255,255,255,0.06); }',
            '.gr-modal-tabs::-webkit-scrollbar { display: none; }',
            '.gr-modal-tab { flex: 0 0 auto; padding: 5px 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.04); color: rgba(255,255,255,0.8); font-size: 0.82em; cursor: pointer; transition: all 0.15s ease; font-family: inherit; }',
            '.gr-modal-tab:hover { background: rgba(255,255,255,0.12); color: #fff; }',
            '.gr-modal-tab.active { background: #00a4dc; border-color: #00a4dc; color: #fff; font-weight: 600; }',
            '.gr-modal-body { padding: 18px 20px 22px; overflow-y: auto; }',
            '.gr-modal-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 16px; }',
            '.gr-item-card { display: block; text-decoration: none; color: inherit; cursor: pointer; }',
            '.gr-item-poster { position: relative; padding-bottom: 150%; background: #1f2430; border-radius: 8px; overflow: hidden; transition: transform 0.2s ease, box-shadow 0.2s ease; }',
            '.gr-item-card:hover .gr-item-poster { transform: scale(1.03); box-shadow: 0 8px 20px rgba(0,0,0,0.5); }',
            '.gr-item-poster img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }',
            '.gr-item-fallback { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-align: center; padding: 10px; font-size: 0.8em; color: #aaa; background: #232834; }',
            '.gr-item-title { font-size: 0.84em; margin-top: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #fff; }',
            '.gr-item-meta { font-size: 0.75em; color: rgba(255,255,255,0.6); margin-top: 1px; }',
            '@media (max-width: 640px) {',
            '  .gr-folder-card { width: 150px; }',
            '  .gr-modal-backdrop { padding: 10px; }',
            '  .gr-modal { max-height: 92vh; }',
            '  .gr-modal-grid { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 12px; }',
            '}'
        ].join('\n');
        document.head.appendChild(style);
    }

    function init() {
        ensureStyles();
        document.addEventListener('viewshow', onRouteChange);
        window.addEventListener('hashchange', onRouteChange);
        window.addEventListener('popstate', onRouteChange);

        scheduleInject(400, true);
    }

    function isLoggedIn() {
        if (typeof ApiClient === 'undefined') return false;
        if (typeof ApiClient.getCurrentUserId === 'function' && ApiClient.getCurrentUserId()) return true;
        if (typeof ApiClient.isLoggedIn === 'function' && ApiClient.isLoggedIn()) return true;
        return false;
    }

    function onRouteChange() {
        if (isHomePage()) {
            CACHE = null;
            RETRY_COUNT = 0;
            scheduleInject(500, true);
        } else {
            stopObserver();
            closeModal();
        }
    }

    function isHomePage() {
        var rawHash = (window.location.hash || '').split('?')[0].toLowerCase();
        var hash = rawHash.replace(/^#!?/, '');
        return hash === '' || hash === '/' || hash === '/home' || hash === '/home.html' || hash === 'home' || hash === 'home.html';
    }

    function scheduleInject(delay, resetRetries) {
        if (resetRetries) {
            RETRY_COUNT = 0;
        }
        if (INJECT_TIMER) clearTimeout(INJECT_TIMER);
        INJECT_TIMER = setTimeout(tryInject, delay || 500);
    }

    function startObserver() {
        if (OBSERVER || !document.body) return;
        OBSERVER = new MutationObserver(function () {
            if (!isHomePage()) {
                stopObserver();
                return;
            }
            if (document.querySelector('.gr-genre-section')) {
                return;
            }
            if (findHomeContainer()) {
                scheduleInject(150, false);
            }
        });
        OBSERVER.observe(document.body, { childList: true, subtree: true });
    }

    function stopObserver() {
        if (OBSERVER) {
            OBSERVER.disconnect();
            OBSERVER = null;
        }
    }

    function getGenres(data) {
        return data ? (data.genres || data.Genres || []) : [];
    }

    function getItems(genre) {
        return genre ? (genre.items || genre.Items || []) : [];
    }

    function getDisplayName(genre) {
        return genre ? (genre.displayName || genre.DisplayName || '') : '';
    }

    function getGenreKey(genre, index) {
        return (genre && (genre.key || genre.Key)) || String(index);
    }

    function getItemId(item) {
        return item.id || item.Id || '';
    }

    function getItemName(item) {
        return item.name || item.Name || '';
    }

    function getItemYear(item) {
        return item.year != null ? item.year : item.Year;
    }

    function getItemRating(item) {
        var r = item.communityRating != null ? item.communityRating : item.CommunityRating;
        return (typeof r === 'number' && !isNaN(r) && r > 0) ? r.toFixed(1) : null;
    }

    async function tryInject() {
        if (!isHomePage()) {
            stopObserver();
            return;
        }

        if (!isLoggedIn()) {
            CACHE = null;
            return;
        }

        try {
            if (!CACHE) {
                CACHE = await fetchSections();
            }

            var genres = getGenres(CACHE).filter(function (g) {
                return getItems(g).length > 0;
            });

            if (!genres.length) {
                return;
            }

            removeInjected();
            var injected = inject(genres);

            if (!injected) {
                RETRY_COUNT++;
                if (RETRY_COUNT <= MAX_RETRIES) {
                    startObserver();
                    scheduleInject(500, false);
                }
            } else {
                RETRY_COUNT = 0;
                startObserver();
            }
        } catch (err) {
            console.error('[GenreRec] Fehler:', err);
        }
    }

    async function fetchSections() {
        var url = ApiClient.getUrl('GenreRecommendations/Sections');
        return await ApiClient.getJSON(url);
    }

    function removeInjected() {
        document.querySelectorAll('.gr-genre-section').forEach(function (el) {
            if (el.parentNode) el.parentNode.removeChild(el);
        });
    }

    function findHomeContainer() {
        return (
            document.querySelector('.homeSectionsContainer') ||
            document.querySelector('[data-type="home"] .sections') ||
            document.querySelector('#indexPage .sections') ||
            document.querySelector('[data-type="home"] .padded-top-focusscale')
        );
    }

    function findContinueWatchingSection(container) {
        var sections = container.querySelectorAll(':scope > .homeSection, :scope > .verticalSection, :scope > [data-section]');
        for (var i = 0; i < sections.length; i++) {
            var el = sections[i];
            var text = el.querySelector('h2, h3, .sectionTitle');
            if (text) {
                var t = (text.textContent || '').toLowerCase();
                if (t.indexOf('weiterschauen') !== -1 ||
                    t.indexOf('continue') !== -1 ||
                    t.indexOf('resume') !== -1) {
                    return el;
                }
            }
            var attr = (el.getAttribute('data-section') || '').toLowerCase();
            if (attr.indexOf('continue') !== -1 || attr.indexOf('resume') !== -1) {
                return el;
            }
        }
        return sections[0] || null;
    }

    function inject(genres) {
        var container = findHomeContainer();
        if (!container) return false;

        ensureStyles();

        var insertBefore = findContinueWatchingSection(container);
        var serverId = ApiClient.serverId();
        var section = buildFolderRowSection(genres, serverId);

        if (insertBefore && insertBefore.parentNode === container) {
            container.insertBefore(section, insertBefore);
        } else {
            container.insertBefore(section, container.firstChild);
        }

        return true;
    }

    function buildFolderRowSection(genres, serverId) {
        var section = document.createElement('div');
        section.className = 'gr-genre-section gr-row-section verticalSection';

        var titleDiv = document.createElement('div');
        titleDiv.className = 'sectionTitleContainer sectionTitleContainer-cards padded-left';
        var h2 = document.createElement('h2');
        h2.className = 'sectionTitle sectionTitle-cards';
        h2.textContent = 'Genre-Empfehlungen';
        titleDiv.appendChild(h2);
        section.appendChild(titleDiv);

        var row = document.createElement('div');
        row.className = 'gr-folder-row scrollX hiddenScrollX padded-left padded-right';

        genres.forEach(function (genre, idx) {
            row.appendChild(buildFolderCard(genre, idx, genres, serverId));
        });

        section.appendChild(row);
        return section;
    }

    function buildFolderCard(genre, idx, allGenres, serverId) {
        var items = getItems(genre);
        var name = getDisplayName(genre);

        var card = document.createElement('button');
        card.type = 'button';
        card.className = 'gr-folder-card';
        card.setAttribute('aria-label', name + ' (' + items.length + ' Titel)');

        var thumb = document.createElement('div');
        thumb.className = 'gr-folder-thumb';

        var previewItems = items.slice(0, 4);
        var collage = document.createElement('div');
        collage.className = previewItems.length >= 4 ? 'gr-folder-collage' : 'gr-folder-collage-single';

        var toRender = previewItems.length >= 4 ? previewItems : previewItems.slice(0, 1);
        toRender.forEach(function (item) {
            var img = document.createElement('img');
            img.src = ApiClient.getUrl('Items/' + getItemId(item) + '/Images/Primary', {
                maxHeight: 240,
                quality: 85
            });
            img.alt = '';
            img.loading = 'lazy';
            img.onerror = function () {
                this.style.visibility = 'hidden';
            };
            collage.appendChild(img);
        });
        thumb.appendChild(collage);

        var badge = document.createElement('div');
        badge.className = 'gr-folder-icon';
        badge.textContent = items.length + ' Titel';
        thumb.appendChild(badge);

        var overlay = document.createElement('div');
        overlay.className = 'gr-folder-overlay';

        var title = document.createElement('div');
        title.className = 'gr-folder-name';
        title.textContent = name;
        overlay.appendChild(title);

        var count = document.createElement('div');
        count.className = 'gr-folder-count';
        count.textContent = 'Ordner öffnen';
        overlay.appendChild(count);

        thumb.appendChild(overlay);
        card.appendChild(thumb);

        card.addEventListener('click', function () {
            openGenreModal(allGenres, idx, serverId);
        });

        return card;
    }

    function openGenreModal(allGenres, initialIndex, serverId) {
        closeModal();
        ensureStyles();

        var backdrop = document.createElement('div');
        backdrop.className = 'gr-modal-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');

        var modal = document.createElement('div');
        modal.className = 'gr-modal';

        var header = document.createElement('div');
        header.className = 'gr-modal-header';

        var titleWrap = document.createElement('div');
        titleWrap.className = 'gr-modal-title-wrap';

        var titleEl = document.createElement('h2');
        titleEl.className = 'gr-modal-title';
        titleWrap.appendChild(titleEl);

        var subtitleEl = document.createElement('div');
        subtitleEl.className = 'gr-modal-subtitle';
        titleWrap.appendChild(subtitleEl);

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'gr-modal-close';
        closeBtn.setAttribute('aria-label', 'Schließen');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', closeModal);

        header.appendChild(titleWrap);
        header.appendChild(closeBtn);
        modal.appendChild(header);

        var tabsBar = document.createElement('div');
        tabsBar.className = 'gr-modal-tabs';
        modal.appendChild(tabsBar);

        var body = document.createElement('div');
        body.className = 'gr-modal-body';
        var grid = document.createElement('div');
        grid.className = 'gr-modal-grid';
        body.appendChild(grid);
        modal.appendChild(body);

        backdrop.appendChild(modal);

        backdrop.addEventListener('click', function (e) {
            if (e.target === backdrop) {
                closeModal();
            }
        });

        var tabButtons = [];

        function renderActiveGenre(index) {
            var genre = allGenres[index];
            var items = getItems(genre);
            var genreName = getDisplayName(genre);

            titleEl.textContent = genreName;
            subtitleEl.textContent = items.length + ' empfohlene Titel diese Woche';

            tabButtons.forEach(function (btn, i) {
                btn.classList.toggle('active', i === index);
            });

            grid.innerHTML = '';
            items.forEach(function (item) {
                grid.appendChild(buildItemCard(item, serverId));
            });

            body.scrollTop = 0;
        }

        allGenres.forEach(function (genre, i) {
            var tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'gr-modal-tab';
            tab.setAttribute('data-genre-key', getGenreKey(genre, i));
            tab.textContent = getDisplayName(genre);
            tab.addEventListener('click', function () {
                renderActiveGenre(i);
            });
            tabsBar.appendChild(tab);
            tabButtons.push(tab);
        });

        renderActiveGenre(initialIndex);

        ESC_HANDLER = function (e) {
            if (e.key === 'Escape') {
                closeModal();
            }
        };
        document.addEventListener('keydown', ESC_HANDLER);

        document.body.appendChild(backdrop);
        ACTIVE_MODAL = backdrop;

        // Aktiven Tab in den sichtbaren Bereich scrollen
        var activeTab = tabButtons[initialIndex];
        if (activeTab && typeof activeTab.scrollIntoView === 'function') {
            activeTab.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
    }

    function closeModal() {
        if (ESC_HANDLER) {
            document.removeEventListener('keydown', ESC_HANDLER);
            ESC_HANDLER = null;
        }
        if (ACTIVE_MODAL && ACTIVE_MODAL.parentNode) {
            ACTIVE_MODAL.parentNode.removeChild(ACTIVE_MODAL);
        }
        ACTIVE_MODAL = null;
    }

    function buildItemCard(item, serverId) {
        var itemId = getItemId(item);
        var itemName = getItemName(item);
        var itemYear = getItemYear(item);
        var itemRating = getItemRating(item);

        var link = document.createElement('a');
        link.className = 'gr-item-card';
        link.href = '#/details?id=' + encodeURIComponent(itemId) + '&serverId=' + encodeURIComponent(serverId);
        link.addEventListener('click', function () {
            closeModal();
        });

        var poster = document.createElement('div');
        poster.className = 'gr-item-poster';

        var img = document.createElement('img');
        img.src = ApiClient.getUrl('Items/' + itemId + '/Images/Primary', {
            maxHeight: 340,
            quality: 90
        });
        img.alt = itemName;
        img.loading = 'lazy';
        img.onerror = function () {
            img.style.display = 'none';
            var fallback = document.createElement('div');
            fallback.className = 'gr-item-fallback';
            fallback.textContent = itemName;
            poster.appendChild(fallback);
        };
        poster.appendChild(img);
        link.appendChild(poster);

        var title = document.createElement('div');
        title.className = 'gr-item-title';
        title.title = itemName;
        title.textContent = itemName;
        link.appendChild(title);

        var metaParts = [];
        if (itemYear) metaParts.push(String(itemYear));
        if (itemRating) metaParts.push('★ ' + itemRating);
        if (metaParts.length > 0) {
            var meta = document.createElement('div');
            meta.className = 'gr-item-meta';
            meta.textContent = metaParts.join(' · ');
            link.appendChild(meta);
        }

        return link;
    }

    waitForApiClient(init);
})();
