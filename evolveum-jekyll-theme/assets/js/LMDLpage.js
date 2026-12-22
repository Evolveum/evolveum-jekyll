---
---
(function() {

    const endpoint = "https://{{ site.environment.searchUrl }}/api/v1/commits/{% if site.environment.name contains "docs" %}docs{% else %}guide{% endif %}";
    const pageSize = 30;
    const maxOffset = 9970;
    const statusLabels = ["obsolete", "deprecated", "experimental", "planned", "outdated"];
    const upkeepLabels = {
        green: "Up to date",
        yellow: "Needs small updates",
        orange: "Needs updates",
        red: "Needs urgent updates",
    };

    let activeRequest = null;
    let requestGeneration = 0;
    let nextOffset = 0;
    let total = 0;
    let hasMore = true;
    let currentQuery = {};
    let observer = null;

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[char]);
    }

    function safeUrl(value) {
        if (!value) return '#';
        try {
            const url = new URL(value, window.location.origin);
            return ['http:', 'https:'].includes(url.protocol) ? escapeHtml(url.href) : '#';
        } catch {
            return '#';
        }
    }

    function icon(name, classes, options) {
        return window.evIcons ? window.evIcons.svg(name, classes, options) : '';
    }

    function serviceRequest(method, url, query, signal) {
        return fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                {% if site.environment.name contains "guide" %}
                Authorization: 'Bearer ' + {{ site.environment.searchApiKey | jsonify }},
                {% endif %}
            },
            body: query === undefined ? undefined : JSON.stringify(query),
            signal: signal,
        }).then(function(response) {
            if (!response.ok) throw new Error(response.status);
            return response.json();
        });
    }

    function setStatus(message) {
        document.getElementById('LMDLstatus').textContent = message;
    }

    function first(fields, key) {
        const value = fields[key];
        if (value === undefined || value === null) return '';
        return Array.isArray(value) ? (value[0] ?? '') : value;
    }

    function versionName(branch) {
        if (!branch || branch === 'Not versioned') return 'Not versioned';
        const name = branch.replace('docs/', '');
        return (typeof DOCSBRANCHMAP !== 'undefined' && DOCSBRANCHMAP[name]) || name;
    }

    function renderRow(result) {
        const fields = result.fields || {};
        const title = escapeHtml(first(fields, 'title'));
        const url = safeUrl(first(fields, 'url'));
        const gitUrl = safeUrl(first(fields, 'gitUrl'));
        const category = escapeHtml(first(fields, 'contentType'));
        const impact = escapeHtml(first(fields, 'importance'));
        const author = escapeHtml(String(first(fields, 'author')).replace(/<.*?>/g, '').trim());
        const message = escapeHtml(first(fields, 'commitMessage'));
        const rawDate = first(fields, 'date');
        const parsedDate = Date.parse(rawDate);
        const date = Number.isNaN(parsedDate) ? '' :
            `<time datetime="${new Date(parsedDate).toISOString().slice(0, 10)}">${new Date(parsedDate).toLocaleDateString('en-GB', { timeZone: 'UTC' })}</time>`;

        const upkeep = String(first(fields, 'upkeep-status'));
        const upkeepHtml = Object.hasOwn(upkeepLabels, upkeep) ?
            `<span class="ev-changes__upkeep">${icon('circle', 'upkeep-' + upkeep, { filled: true })}<span class="ev-visually-hidden">Upkeep: ${upkeepLabels[upkeep]}</span></span>` :
            `<span class="ev-changes__upkeep">${icon('circle', 'upkeep-unknown')}<span class="ev-visually-hidden">Upkeep: Not rated</span></span>`;

        const status = statusLabels.find(label => String(first(fields, label)) === 'true');
        const statusHtml = status ?
            `<span class="ev-changes__flag">${icon('alert-triangle')}${status.charAt(0).toUpperCase() + status.slice(1)}</span>` : '';

        return `<tr>
            <td class="ev-changes__title"><a href="${url}">${title}</a><span class="ev-changes__meta">${upkeepHtml}${statusHtml}<a class="ev-changes__history" href="${gitUrl}">${icon('brand-github')}History<span class="ev-visually-hidden"> of ${title}</span></a></span></td>
            <td>${escapeHtml(versionName(first(fields, 'branch')))}</td>
            <td class="ev-changes__label">${category}</td>
            <td class="ev-changes__label">${impact}</td>
            <td>${author}</td>
            <td>${date}</td>
            <td>${message}</td>
        </tr>`;
    }

    function checked(container) {
        return container ? Array.from(container.querySelectorAll('input[type=checkbox]:checked'), input => input.value) : [];
    }

    function filterValues(name) {
        return checked(document.querySelector(`[data-lmdl-filter="${name}"] .ev-changes__panel`));
    }

    function buildQuery() {
        const query = {
            query: document.getElementById('LMDLsearchbar').value.trim(),
            search_in: checked(document.getElementById('LMDLsearchInPanel')),
            categories: filterValues('categories'),
            importance: filterValues('importance'),
            authors: filterValues('authors'),
        };
        {% if site.environment.name contains "docs" %}
        query.branches = filterValues('branches');
        {% endif %}
        const from = document.getElementById('LMDLdateFrom').value;
        const to = document.getElementById('LMDLdateTo').value;
        if (from || to) {
            query.date_from = from || to;
            query.date_to = to || from;
        }
        return query;
    }

    function updateStatus() {
        const shown = document.getElementById('listOfUpdatedPages').rows.length;
        if (!total) {
            setStatus('No changes match these filters.');
        } else {
            setStatus(`Showing ${shown} of ${total} changes.`);
        }
    }

    function search(append) {
        if (append && (activeRequest || !hasMore)) return;
        if (!append) {
            requestGeneration++;
            if (activeRequest) activeRequest.abort();
            nextOffset = 0;
            total = 0;
            hasMore = true;
            document.getElementById('listOfUpdatedPages').innerHTML = '';
            currentQuery = buildQuery();
            setStatus('Loading changes…');
        }
        const generation = requestGeneration;
        const controller = new AbortController();
        activeRequest = controller;
        serviceRequest('POST', endpoint, { ...currentQuery, offset: nextOffset, size: pageSize }, controller.signal)
            .then(function(data) {
                if (generation !== requestGeneration) return;
                const results = data.results || [];
                total = data.total || 0;
                document.getElementById('listOfUpdatedPages').insertAdjacentHTML('beforeend', results.map(renderRow).join(''));
                nextOffset += results.length;
                hasMore = results.length > 0 && nextOffset < total && nextOffset <= maxOffset;
                updateStatus();
            })
            .catch(function(error) {
                if (generation !== requestGeneration || error.name === 'AbortError') return;
                setStatus('Unable to load changes. Please try again.');
            })
            .finally(function() {
                if (generation !== requestGeneration) return;
                activeRequest = null;
                const sentinel = document.getElementById('LMDLsentinel');
                if (observer && sentinel && hasMore) {
                    observer.unobserve(sentinel);
                    observer.observe(sentinel);
                }
            });
    }

    function updateToggle(picker) {
        const toggle = picker.querySelector('[data-ev-toggle]');
        const names = Array.from(picker.querySelectorAll('.ev-changes__panel input[type=checkbox]:checked'), input => input.parentElement.textContent.trim());
        if (!toggle.dataset.label) toggle.dataset.label = toggle.textContent.trim();
        if (!names.length) {
            toggle.textContent = toggle.dataset.label;
        } else if (names.length > 2) {
            toggle.textContent = `${names.length} selected`;
        } else {
            toggle.textContent = names.join(', ');
        }
    }

    function formatDate(value) {
        return value ? value.split('-').reverse().join('/') : '';
    }

    function updateDateLabel() {
        const from = document.getElementById('LMDLdateFrom').value;
        const to = document.getElementById('LMDLdateTo').value;
        const label = document.getElementById('LMDLdateLabel');
        if (!from && !to) {
            label.textContent = 'Pick a date range';
        } else {
            label.textContent = `${formatDate(from || to)} - ${formatDate(to || from)}`;
        }
    }

    function checkbox(value, label) {
        return `<label><input type="checkbox" value="${escapeHtml(value)}"> ${escapeHtml(label)}</label>`;
    }

    {% if site.environment.name contains "docs" %}
    function setVersions() {
        const panel = document.getElementById('LMDLversionPanel');
        if (!panel || typeof DOCSBRANCHESDISPLAYNAMES === 'undefined') return;
        panel.innerHTML = DOCSBRANCHESDISPLAYNAMES.map(name => checkbox(DOCSBRANCHMAP[name], name)).join('');
    }
    {% endif %}

    function setAuthors(data) {
        const list = document.getElementById('LMDLauthorList');
        if (!list) return;
        list.innerHTML = (data.authors || []).map(author => checkbox(author, author)).join('');
    }

    function filterAuthors() {
        const term = document.getElementById('LMDLauthorFilter').value.trim().toLowerCase();
        document.querySelectorAll('#LMDLauthorList label').forEach(function(label) {
            label.hidden = term !== '' && !label.textContent.toLowerCase().includes(term);
        });
    }

    function closePickers(except) {
        document.querySelectorAll('.ev-changes__picker [data-ev-toggle][aria-expanded="true"]').forEach(function(toggle) {
            if (toggle.closest('.ev-changes__picker') === except) return;
            toggle.setAttribute('aria-expanded', 'false');
            document.getElementById(toggle.getAttribute('aria-controls')).classList.remove('show');
        });
    }

    function init() {
        const form = document.getElementById('LMDLform');
        if (!form) return;

        form.addEventListener('submit', function(event) {
            event.preventDefault();
            search(false);
        });

        document.querySelectorAll('.ev-changes__picker').forEach(function(picker) {
            picker.addEventListener('change', function(event) {
                if (event.target.type !== 'checkbox') return;
                updateToggle(picker);
                if (picker.dataset.lmdlFilter) search(false);
            });
        });

        document.addEventListener('click', function(event) {
            closePickers(event.target.closest('.ev-changes__picker'));
        });

        const authorFilter = document.getElementById('LMDLauthorFilter');
        if (authorFilter) authorFilter.addEventListener('input', filterAuthors);

        ['LMDLdateFrom', 'LMDLdateTo'].forEach(function(id) {
            document.getElementById(id).addEventListener('change', function() {
                updateDateLabel();
                search(false);
            });
        });

        document.getElementById('LMDLdateClear').addEventListener('click', function() {
            document.getElementById('LMDLdateFrom').value = '';
            document.getElementById('LMDLdateTo').value = '';
            updateDateLabel();
            search(false);
        });

        {% if site.environment.name contains "docs" %}
        if (document.readyState === 'complete') {
            setVersions();
        } else {
            window.addEventListener('load', setVersions, { once: true });
        }
        {% endif %}

        serviceRequest('GET', endpoint + '/authors').then(setAuthors).catch(function() {
            const list = document.getElementById('LMDLauthorList');
            if (list) list.textContent = 'Unable to load authors.';
        });

        const sentinel = document.getElementById('LMDLsentinel');
        if (sentinel && 'IntersectionObserver' in window) {
            observer = new IntersectionObserver(function(entries) {
                if (entries[0].isIntersecting) search(true);
            }, { rootMargin: '200px' });
            observer.observe(sentinel);
        }

        search(false);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
