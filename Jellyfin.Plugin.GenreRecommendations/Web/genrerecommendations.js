/**
 * Genre Recommendations – Jellyfin Web Plugin
 * Injiziert wöchentliche Genre-Empfehlungsreihen auf der Startseite,
 * VOR der "Weiterschauen"-Sektion.
 */
(function () {
    'use strict';

    var CACHE = null;
    var INJECT_TIMER = null;
    var RETRY_COUNT = 0;
    var MAX_RETRIES = 25;
    var OBSERVER = null;

    function waitForApiClient(fn) {
        if (typeof ApiClient !== 'undefined' && typeof ApiClient.getUrl === 'function') {
            fn();
        } else {
            setTimeout(function () { waitForApiClient(fn); }, 150);
        }
    }

    function init() {
        document.addEventListener('viewshow', onRouteChange);
        window.addEventListener('hashchange', onRouteChange);
        window.addEventListener('popstate', onRouteChange);

        // Falls die Seite direkt auf der Startseite geladen wird
        scheduleInject(400, true);
    }

    function onRouteChange() {
        if (isHomePage()) {
            CACHE = null;
            RETRY_COUNT = 0;
            scheduleInject(500, true);
        } else {
            stopObserver();
        }
    }

    function isHomePage() {
        var rawHash = (window.location.hash || '').split('?')[0].toLowerCase();
        var hash = rawHash.replace(/^#!?/, '');
        if (hash === '' || hash === '/' || hash === '/home' || hash === '/home.html' || hash === 'home' || hash === 'home.html') {
            return true;
        }
        return false;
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

    async function tryInject() {
        if (!isHomePage()) {
            stopObserver();
            return;
        }

        try {
            if (!CACHE) {
                CACHE = await fetchSections();
            }

            var genres = CACHE ? (CACHE.genres || CACHE.Genres) : null;
            if (!genres || !genres.length) {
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

    function inject(genres) {
        var container = findHomeContainer();
        if (!container) return false;

        var insertBefore = findContinueWatchingSection(container);
        var serverId = ApiClient.serverId();

        // Rückwärts einfügen damit die gewünschte Reihenfolge erhalten bleibt
        var reversed = genres.slice().reverse();
        reversed.forEach(function (genre) {
            var items = genre.items || genre.Items;
            if (!items || !items.length) return;
            var section = buildSection(genre, items, serverId);
            if (insertBefore && insertBefore.parentNode === container) {
                container.insertBefore(section, insertBefore);
            } else {
                container.insertBefore(section, container.firstChild);
            }
        });

        return true;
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

    function buildSection(genre, items, serverId) {
        var section = document.createElement('div');
        section.className = 'gr-genre-section verticalSection homeSection';
        section.style.cssText = 'margin-bottom: 1.5em;';

        var titleDiv = document.createElement('div');
        titleDiv.className = 'sectionTitleContainer sectionTitleContainer-cards padded-left';
        var h2 = document.createElement('h2');
        h2.className = 'sectionTitle sectionTitle-cards';
        h2.textContent = genre.displayName || genre.DisplayName || '';
        titleDiv.appendChild(h2);
        section.appendChild(titleDiv);

        var cardContainer = document.createElement('div');
        cardContainer.className = 'itemsContainer scrollX hiddenScrollX padded-left padded-right';
        cardContainer.style.cssText = [
            'display: flex',
            'gap: 10px',
            'overflow-x: auto',
            'padding-bottom: 12px',
            'padding-top: 4px',
            'scrollbar-width: none'
        ].join(';');

        items.forEach(function (item) {
            cardContainer.appendChild(buildCard(item, serverId));
        });

        section.appendChild(cardContainer);
        return section;
    }

    function buildCard(item, serverId) {
        var itemId = item.id || item.Id;
        var itemName = item.name || item.Name || '';
        var itemYear = item.year != null ? item.year : item.Year;

        var card = document.createElement('div');
        card.className = 'card portraitCard gr-card';
        card.style.cssText = 'min-width:130px;max-width:130px;flex-shrink:0;cursor:pointer;';

        var link = document.createElement('a');
        link.href = '#/details?id=' + encodeURIComponent(itemId) + '&serverId=' + encodeURIComponent(serverId);
        link.style.cssText = 'text-decoration:none;color:inherit;display:block;';

        var imgWrapper = document.createElement('div');
        imgWrapper.style.cssText = [
            'position: relative',
            'padding-bottom: 150%',
            'background: #1c1c1c',
            'border-radius: 6px',
            'overflow: hidden',
            'transition: transform 0.2s ease'
        ].join(';');

        var img = document.createElement('img');
        img.src = ApiClient.getUrl('Items/' + itemId + '/Images/Primary', {
            maxHeight: 300,
            quality: 90
        });
        img.alt = itemName;
        img.loading = 'lazy';
        img.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;';
        img.onerror = function () {
            imgWrapper.style.background = '#2c2c2c';
            img.style.display = 'none';

            var fallback = document.createElement('div');
            fallback.style.cssText = [
                'position:absolute;top:0;left:0;width:100%;height:100%',
                'display:flex;align-items:center;justify-content:center',
                'font-size:0.7em;text-align:center;padding:8px;color:#aaa'
            ].join(';');
            fallback.textContent = itemName;
            imgWrapper.appendChild(fallback);
        };

        card.addEventListener('mouseenter', function () {
            imgWrapper.style.transform = 'scale(1.03)';
        });
        card.addEventListener('mouseleave', function () {
            imgWrapper.style.transform = 'scale(1)';
        });

        imgWrapper.appendChild(img);
        link.appendChild(imgWrapper);

        var footer = document.createElement('div');
        footer.style.cssText = 'padding:5px 0 0;';

        var title = document.createElement('div');
        title.className = 'cardText';
        title.style.cssText = 'font-size:0.78em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        title.title = itemName;
        title.textContent = itemName;
        footer.appendChild(title);

        if (itemYear) {
            var year = document.createElement('div');
            year.className = 'cardText cardText-secondary';
            year.style.cssText = 'font-size:0.72em;color:#aaa;';
            year.textContent = itemYear;
            footer.appendChild(year);
        }

        link.appendChild(footer);
        card.appendChild(link);
        return card;
    }

    waitForApiClient(init);
})();
