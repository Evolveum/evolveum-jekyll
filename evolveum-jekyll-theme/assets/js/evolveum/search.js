---
---
(function() {

    // This is not entirely neccessary because we trust the content from our own search service,
    // but it is a last resort. Main problem may be community integration catalog.

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[char]);
    }

    function removeDoubleEncoding(escapedHtml) {
        return escapedHtml.replace(/&amp;((?:#\d+|#x[\da-f]+|[a-z][a-z\d]+);)/gi, '&$1');
    }

    function escapeSearchText(value) {
        return removeDoubleEncoding(escapeHtml(value));
    }

    function safeHighlight(value) {
        return removeDoubleEncoding(escapeHtml(value)
            .replaceAll('&lt;strong&gt;', '<strong>')
            .replaceAll('&lt;/strong&gt;', '</strong>'));
    }

    function safeUrl(value) {
        if (typeof value !== 'string' || !value.trim()) return null;
        try {
            const url = new URL(value, window.location.origin);
            return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
        } catch {
            return null;
        }
    }

    function on(id, type, handler) {
        const element = document.getElementById(id);
        if (element) element.addEventListener(type, handler);
    }

    {% if site.environment.name contains "docs" %}
    let letters = new Set(["Guide", "Book", "Reference", "Other", "Integrations"]);
    let branches = new Set([])

    const versionToggle = document.getElementById('version-search-toggle');
    const versionPanel = document.getElementById('version-search-panel');

    function closeVersionPanel() {
        versionPanel.classList.remove('show');
        versionToggle.setAttribute('aria-expanded', 'false');
    }

    versionPanel.addEventListener('change', function(event) {
        if (!event.target.matches('input')) return;
        const input = event.target;
        let newVersionEdited = DOCSBRANCHMAP[input.value]
        if (input.checked) {
            branches.add(newVersionEdited)
        } else {
            branches.delete(newVersionEdited)
        }
        if (branches.size == 0 && "branches" in searchQuery) {
            delete searchQuery.branches
        } else if (branches.size > 0) {
            searchQuery.branches = Array.from(branches)
        }
        const selected = Array.from(versionPanel.querySelectorAll('input:checked'), input => input.value);
        document.getElementById('version-search-label').textContent = selected.length ? selected.join(', ') : 'Versions';
        searchForPhrase()
    });

    document.getElementById('version-search-select').addEventListener('keydown', function(event) {
        if (event.key !== 'Escape' || !versionPanel.classList.contains('show')) return;
        event.preventDefault();
        event.stopPropagation();
        closeVersionPanel();
        versionToggle.focus();
    });

    document.getElementById('search-modal').addEventListener('click', function(event) {
        if (!event.target.closest('#version-search-select')) closeVersionPanel();
    });

    document.querySelectorAll('.ev-search-filter').forEach(button => button.addEventListener('click', function() {
        const name = this.id.replace('oval', '');
        const selected = !letters.has(name);
        if (selected) {
            letters.add(name);
        } else {
            letters.delete(name);
        }
        this.setAttribute('aria-pressed', String(selected));
        searchForPhrase();
    }));

    {% endif %}

    on('docssearchbutton', 'click', function() {
        searchForPhrase();
    });

    on('search-ddg', 'submit', function(event) {
        event.preventDefault();
        searchForPhrase();
    });

    var typingTimer = null;
    let activeSearchRequest = null;
    let searchRequestId = 0;
    let navigationItems = [];
    let navigationIndex = 0;
    let focusBeforeSearch = null;
    const searchModal = document.getElementById('search-modal');
    const searchReport = document.getElementById('search-report');

    function setSearchStatus(text) {
        document.getElementById('search-status').textContent = text;
    }

    function invalidateSearch() {
        searchRequestId++;
        if (activeSearchRequest) {
            activeSearchRequest.abort();
            activeSearchRequest = null;
        }
    }

    function clearSearchResults() {
        const suggestionBox = document.getElementById('autocombox');
        suggestionBox.innerHTML = '';
        suggestionBox.style.display = 'none';
        navigationItems = [];
        navigationIndex = 0;
        setSearchStatus('');
    }

    function hasSearchText(query) {
        return Boolean(query.trim());
    }

    // Input covers typing, paste, mobile keyboards, and composition completion.
    function onSearchInput(event) {
        invalidateSearch();
        clearTimeout(typingTimer);
        typingTimer = null;
        const query = document.getElementById('searchbar').value;
        if (!hasSearchText(query)) {
            clearSearchResults();
            return;
        }
        if (event.isComposing) return;
        typingTimer = setTimeout(searchForPhrase, 200);
    }

    on('searchbar', 'input', onSearchInput);
    on('searchbar', 'compositionend', onSearchInput);

    document.addEventListener('keydown', function(e) {
        if (e.key !== '/' || e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
        if (e.isComposing) return;
        if (searchModal.open) return;
        e.preventDefault();
        openSearch();
    });

    function openSearch() {
        focusBeforeSearch = document.activeElement;
        searchModal.showModal();
        document.getElementById('searchbar').focus()
    }

    on('searchToggle', 'click', openSearch);

    // Esc in a search input only clears the text, so the dialog never gets it.
    on('searchbar', 'keydown', function(event) {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        searchModal.close();
    });

    on('search-modal-close', 'click', function() {
        searchModal.close();
    });

    searchModal.addEventListener('click', function(event) {
        if (event.target === searchModal) searchModal.close();
    });

    on('reportSearchProblemPopover', 'click', function() {
        searchReport.showModal();
    });

    if (searchReport) searchReport.addEventListener('close', function() {
        this.querySelector('form').reset();
    });

    on('search-report-send', 'click', function() {
        let details = document.getElementById("search-report-details").value
        if (details == undefined || details == "") {
            details = "No details provided"
        }

        let reportSearchQuery = {
            category: document.getElementById("search-report-type").value || "Not defined",
            details: details,
            query: document.getElementById('searchbar').value,
            width: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
            height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)
        }
        OSrequest("POST", "https://{{ site.environment.docsUrl }}/webhooks/report/search", reportSearchQuery)
        searchReport.close();
    });

    function hideResultDetails() {
        document.querySelectorAll('.ev-search-details').forEach(details => details.hidden = true);
    }

    function showResultDetails(result) {
        hideResultDetails();
        const details = result.querySelector('.ev-search-details');
        details.hidden = false;
        const box = result.getBoundingClientRect();
        const fitsLeft = box.left >= details.offsetWidth;
        const top = fitsLeft ? box.top : box.bottom;
        details.style.left = (fitsLeft ? box.left - details.offsetWidth : box.left) + 'px';
        details.style.top = Math.max(0, Math.min(top, window.innerHeight - details.offsetHeight)) + 'px';
    }

    function bindResultDetails() {
        document.querySelectorAll('#autocombox .searchResult').forEach(result => {
            const show = () => showResultDetails(result);
            result.addEventListener('mouseenter', show);
            result.addEventListener('focusin', show);
            result.addEventListener('mouseleave', hideResultDetails);
            result.addEventListener('focusout', hideResultDetails);
        });
    }

    searchModal.addEventListener('scroll', hideResultDetails);

    searchModal.addEventListener('close', function() {
        invalidateSearch();
        clearTimeout(typingTimer);
        typingTimer = null;
        navigationItems = [];
        navigationIndex = 0;
        document.getElementById("autocombox").innerHTML = "";
        document.getElementById("autocombox").style.display = "none";
        document.getElementById('searchbar').value = "";
        setSearchStatus('');
        if (focusBeforeSearch && document.body.contains(focusBeforeSearch) && focusBeforeSearch !== document.body) {
            focusBeforeSearch.focus();
        } else {
            document.getElementById('searchToggle').focus();
        }
        focusBeforeSearch = null;
    });

    function OSrequest(method, url, query, callback, errorCallback) {
        const headers = { 'Content-Type': 'application/json' };
        {% if site.environment.name contains "guide" %}
        const requestUrl = new URL(url, window.location.origin);
        const guidePaths = ['/api/v1/guide-search', '/api/v1/likes/guide', '/api/v1/likes/search/guide'];
        if (requestUrl.origin === 'https://{{ site.environment.searchUrl }}'
            && guidePaths.includes(requestUrl.pathname.replace(/\/$/, ''))) {
            headers['Authorization'] = 'Bearer ' + {{ site.environment.searchApiKey | jsonify }};
        }
        {% endif %}
        const controller = new AbortController();
        fetch(url, {
            method: method,
            headers: headers,
            body: JSON.stringify(query),
            signal: controller.signal,
        }).then(function(response) {
            if (!response.ok) throw response;
            return response.text().then(function(text) {
                return text ? JSON.parse(text) : undefined;
            });
        }).then(function(data) {
            if (typeof callback === 'function') callback(data, false);
        }).catch(function(error) {
            if (error && error.name === 'AbortError') return;
            console.log(error);
            if (typeof errorCallback === 'function') errorCallback();
        });
        return { abort: () => controller.abort() };
    }

    // Object sent to search api service, not the actual opensearch query
    let searchQuery = {
        query: "query",
        {% if site.environment.name contains "docs" %}
        categories: Array.from(letters),
        {% endif %}
        type: "basic",
        size: 7
    }

    const catalogUrl = {{ site.environment.catalogUrl | default: "https://integrations.evolveum.com" | jsonify }};

    function makeAnchor(text) {
        if (!text) return '';
  
        let slug = text.toLowerCase().trim();
        
        slug = slug.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        
        slug = slug.replace(/[^a-z0-9\s-]/g, ' ').trim();
        
        slug = slug.replace(/[\s-]+/g, '-');
        
        return slug;
    }

    function searchForPhrase(pagesShown = 7) {

        invalidateSearch();
        const requestId = searchRequestId;
        clearTimeout(typingTimer);
        typingTimer = null;
        const actQuery = JSON.parse(JSON.stringify(searchQuery))

        let query = document.getElementById('searchbar').value
        if (!hasSearchText(query)) {
            clearSearchResults();
            return;
        }
        
        {% if site.environment.name contains "docs" %}
        actQuery.categories = Array.from(letters)
        actQuery.default_branch = DEFAULTDOCSBRANCH;
        {% endif %}

        actQuery.type = "basic";
        const searchType = actQuery.type;
        const headingQuery = query.trim().toLowerCase();

        actQuery.query = query
        actQuery.size = pagesShown;

        const showResults = function(data) {
            if (requestId !== searchRequestId) return;
            activeSearchRequest = null;
            console.log(data)
            const showItems = []
            let numberOfItems = data.total
            const suggestionBox = document.getElementById("autocombox")
            if (numberOfItems > 0) {

                const countText = numberOfItems === 1 ? '1 search result' : numberOfItems + ' search results';

                for (let i = 0; i < pagesShown && i < numberOfItems && i < data.results.length; i++) {
                    const fields = data.results[i].fields;
                    const isCatalog = data.results[i].source === "catalog";
                    let text = undefined
                    let title = undefined
                    {% if site.environment.name contains "docs" %}
                    let branch = data.results[i].fields.branch
                    let branchClass = "searchResultNotBranched"
                    let branchLabel = ""
                    let displayBranch = ""
                    let tooltipVer = "not versioned"

                    if (branch != null && branch != "notBranched") {
                        branchClass = "searchResultBranched"
                        displayBranch = DOCSBRANCHMAP[branch]
                        tooltipVer = displayBranch
                        branchLabel = `<span id="branch${escapeHtml(branch)}" class="typeLabel branchLabel">${escapeHtml(displayBranch)}</span>`
                    } else {
                        branch = "notBranched"
                    }
                    {% endif %}

                    if (data.results[i].highlight != undefined) {
                        const highlight = data.results[i].highlight;
                        text = isCatalog
                            ? highlight.description ?? highlight["integrations.description"]
                                ?? highlight["integrations.connectors.description"]
                                ?? highlight["integrations.name"] ?? highlight["integrations.connectors.name"]
                            : highlight.text;
                        title = isCatalog ? highlight.name : highlight.title;
                    }
                    let preview = ""
                    if (typeof text !== 'undefined' && text) {
                        const textArray = text.toString().replace(/([.?!])\s*(?=[A-Z])/g, "$1|").split("|")
                        for (const sentence of textArray) {
                            if (sentence.includes("<strong>")) {
                                preview = preview.concat(" ", sentence)
                                if (preview.length > 115) {
                                    break;
                                }
                            }
                        }
                    } else {
                        preview = isCatalog
                            ? (fields.description?.[0] ?? '').slice(0, 240)
                            : fields.alternative_text?.[0] ?? ''
                    }

                    preview = safeHighlight(preview);

                    let cleanTitle = "" // Title without highlighting used for setSearchItemOnclick

                    if (isCatalog) {
                        cleanTitle = fields.name?.[0] ?? "Integration application";
                    } else if (data.results[i].fields.title != undefined) {
                        cleanTitle = data.results[i].fields.title[0]
                    } else if (data.results[i].fields.second_titles != undefined) {
                        cleanTitle = data.results[i].fields.second_titles[0]
                    } else {
                        cleanTitle = "Not defined"
                    }

                    if (title == undefined || !title) {
                        title = escapeSearchText(cleanTitle);
                    } else {
                        title = safeHighlight(title);
                    }

                    setTimeout(function() {
                        if (requestId !== searchRequestId) return;
                        setSearchItemOnclick(data.results[i].id, cleanTitle, i, query, searchType, pagesShown, data.results[i].source);
                    }, 130);

                    let displayDate = "Not defined"

                    const modifiedDate = isCatalog ? fields.updated?.[0] : fields.lastModificationDate?.[0];
                    if (modifiedDate != undefined) {
                        const parsedDate = Date.parse(modifiedDate)
                        const date = new Date(parsedDate)
                        displayDate = date.toLocaleDateString('en-GB', { timeZone: 'UTC' })
                    }

                    let authorRaw = data.results[i].fields.author
                    let author = ""
                    if (typeof authorRaw == 'undefined' || !authorRaw) {
                        authorRaw = data.results[i].fields["wiki-metadata-create-user"]
                        author = "unknown"
                        if (typeof authorRaw != 'undefined' && authorRaw) {
                            author = authorRaw[0]
                        }
                    } else {
                        author = authorRaw[0]
                    }

                    let searchUpvotesRaw = data.results[i].fields.upvotes
                    let searchUpvotes = 0
                    if (typeof searchUpvotesRaw != 'undefined' && searchUpvotesRaw) {
                        searchUpvotes = searchUpvotesRaw[0]
                    }

                    let docsUpvotesRaw = data.results[i].fields.docslikes
                    let docsUpvotes = 0
                    if (typeof docsUpvotesRaw != 'undefined' && docsUpvotesRaw) {
                        docsUpvotes = docsUpvotesRaw[0]
                    }

                    let upkeepStatusRaw = data.results[i].fields["upkeep-status"]
                    let upkeepStatus = "unknown"
                    if (typeof upkeepStatusRaw != 'undefined' && upkeepStatusRaw) {
                        upkeepStatus = upkeepStatusRaw[0]
                    }
                    const upkeepColor = ["orange", "red", "green", "yellow"].includes(upkeepStatus)
                        ? upkeepStatus : "unknown";

                    contentTriangleIcon = evIcons.svg("alert-triangle", "conditionTriangle")
                    contentStatusArray = [data.results[i].fields.obsolete, data.results[i].fields.deprecated, data.results[i].fields.experimental, data.results[i].fields.planned, data.results[i].fields.outdated]
                    contentStatusValuesArray = ["obsolete", "deprecated", "experimental", "planned", "outdated"]
                    contentStatus = "" // TODO as array
                    filtredArray = contentStatusArray.filter(function(element, index) {
                        if (element != undefined && element == "true") {
                            contentStatus = contentStatusValuesArray[index]
                            return true;
                        } else {
                            return false;
                        }
                    });

                    if (contentStatus == "") {
                        contentStatus = "up-to-date"
                        contentTriangleIcon = ""
                    }

                    let pageUrl = isCatalog
                        ? safeUrl(catalogUrl.replace(/\/+$/, '') + '/applications/' + encodeURIComponent(data.results[i].id))
                        : safeUrl(fields.url?.[0]);

                    {% if site.environment.name contains "docs" %}
                    let typeRaw = data.results[i].fields.type
                    let type = isCatalog ? "Integrations" : "other"
                    if (!isCatalog && typeRaw != undefined && typeRaw) {
                        type = typeRaw[0]
                    }
                    {% endif %}
                    
                    const cleanTitleLower = cleanTitle.toLowerCase()
                    if (!isCatalog && headingQuery && !cleanTitleLower.includes(headingQuery)) {
                        let titleArr = data.results[i].fields.second_titles != undefined ? data.results[i].fields.second_titles : []
                        if (data.results[i].fields.third_titles != undefined) {
                            titleArr = titleArr.concat(data.results[i].fields.third_titles)
                        }
                        if (data.results[i].fields.fourth_titles != undefined) {
                            titleArr = titleArr.concat(data.results[i].fields.fourth_titles)
                        }
                        for (const titleOption of titleArr) {
                            if (typeof titleOption != 'undefined' && titleOption.toLowerCase().includes(headingQuery)) {
                                if (pageUrl) pageUrl = pageUrl + "#" + makeAnchor(titleOption)
                                break;
                            }
                        }
                    }
                    const tooltip = isCatalog
                        ? `<span class="tooltip-preview"><p>Integration application</p><p>Last modification date: ${escapeHtml(displayDate)}</p><p>Search likes: ${escapeHtml(searchUpvotes)}</p></span>`
                        : `<span class="tooltip-preview"><p>Last modification date: ${escapeHtml(displayDate)}</p>
                    <p>Upkeep status: ${escapeHtml(upkeepStatus)} ${evIcons.svg("circle", "upkeep-" + upkeepColor, { filled: true })}
                    </p><p>Search likes: ${escapeHtml(searchUpvotes)}</p><p>Docs likes: ${escapeHtml(docsUpvotes)}</p>{% if site.environment.name contains "docs" %}<p>Version: ${escapeHtml(tooltipVer)}</p>{% endif %}<p>Author: ${escapeHtml(author)}</p><p>Content: ${escapeHtml(contentStatus)} ${contentTriangleIcon ? evIcons.svg("alert-triangle", "conditionTriangle", { style: "margin-left: 5px;" }) : ""}</p></span>`;
                    const resultTag = pageUrl ? 'a' : 'span';
                    const linkAttribute = pageUrl ? ` href="${escapeHtml(pageUrl)}"` : '';
                    const vote = `<button type="button" class="vote" id="${escapeHtml(data.results[i].id)}up" aria-pressed="false" aria-label="Like: ${escapeHtml(cleanTitle)}">${evIcons.svg("thumb-up")}</button>`;
                    showItems.push(`<li class="ev-search-result"><span class="trigger-details searchResult"><${resultTag} aria-describedby="${escapeHtml(data.results[i].id)}details" class="aWithoutUnderline ev-search-item search-list-item"${linkAttribute}
                    id="${escapeHtml(data.results[i].id)}site">${evIcons.svg("align-left")}
                    <span class="font1 searchResultTitle {% if site.environment.name contains "docs" %}${branchClass}{% endif %}">&nbsp;${title}</span>{% if site.environment.name contains "docs" %}<span class="typeLabel typeLabel${escapeHtml(type)}">${escapeHtml(String(type).toUpperCase())}</span>${branchLabel}{% endif %}${contentTriangleIcon}<br><span class="font2">${preview}</span></${resultTag}><span class="ev-search-details" id="${escapeHtml(data.results[i].id)}details" role="tooltip" hidden>${tooltip}</span></span>
                    ${vote}</li>`);
                }

                const numberOfNotShown = numberOfItems - pagesShown
                let moreButton = '';

                if (numberOfNotShown === 1) {
                    moreButton = '<button type="button" class="ev-search-more" id="moreResults">Additional 1 result not shown. Show more results</button>'
                } else if (numberOfNotShown > 0) {
                    moreButton = '<button type="button" class="ev-search-more" id="moreResults">Additional ' + numberOfNotShown + ' results not shown. Show more results</button>'
                }

                suggestionBox.innerHTML = '<p class="ev-search-count">' + countText + '</p>'
                    + '<ul class="ev-search-results">' + showItems.join("") + '</ul>'
                    + moreButton;
                suggestionBox.style.display = "table";
                setSearchStatus(countText);
                bindResultDetails();

                const moreResults = document.getElementById("moreResults");
                if (moreResults) moreResults.addEventListener('click', function() {
                    {% if site.environment.name contains "docs" %}
                    const moreClick = {
                        "search_query": query,
                        "num_results": pagesShown + 7,
                        "categories": Array.from(letters),
                        "type": searchType
                    }
                    if (branches.size > 0) {
                        moreClick.branches = Array.from(branches)
                    } else {
                        moreClick.default_branch = DEFAULTDOCSBRANCH
                    }
                    OSrequest("POST", "https://{{ site.environment.searchUrl }}/api/v1/logs/more_results", moreClick)
                    {% endif %}
                    searchForPhrase(pagesShown + 7)
                });

            } else {
                suggestionBox.innerHTML = '<p class="ev-search-count">No results found.</p>';
                suggestionBox.style.display = 'table';
                setSearchStatus('No results found.');
            }

            setHighlighting();

        }

        const showError = function() {
            if (requestId !== searchRequestId) return;
            activeSearchRequest = null;
            clearSearchResults();
            const suggestionBox = document.getElementById('autocombox');
            suggestionBox.innerHTML = '<p class="ev-search-count">Search is currently unavailable. Please try again.</p>';
            suggestionBox.style.display = 'table';
            setSearchStatus('Search is currently unavailable. Please try again.');
        };

        activeSearchRequest = OSrequest("POST", "https://{{ site.environment.searchUrl }}/api/v1/{% if site.environment.name contains "docs" %}search{% else %}guide-search{% endif %}", actQuery, showResults, showError)
    }

    function setHighlighting() {
        navigationItems = Array.from(document.querySelectorAll('#search-modal #searchbar, #search-modal a.aWithoutUnderline'));
        navigationIndex = 0;
        for (const item of navigationItems) {
            item.classList.remove('highlightSearch');
            if (item.id !== 'searchbar') {
                item.parentElement.parentElement.classList.remove('highlightParentSearch');
            }
        }
        if (navigationItems.length) {
            navigationItems[0].classList.add('highlightSearch');
        }
    }

    document.addEventListener('keydown', function(event) {
        if (!searchModal.open || !navigationItems.length) return;
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        if (!navigationItems.includes(document.activeElement)) return;

        event.preventDefault();
        navigationIndex = navigationItems.indexOf(document.activeElement);
        const previous = navigationItems[navigationIndex];
        previous.classList.remove('highlightSearch');
        if (previous.id !== 'searchbar') {
            previous.parentElement.parentElement.classList.remove('highlightParentSearch');
        }

        const direction = event.key === 'ArrowUp' ? -1 : 1;
        navigationIndex = Math.max(0, Math.min(navigationItems.length - 1, navigationIndex + direction));
        const current = navigationItems[navigationIndex];
        current.classList.add('highlightSearch');
        if (current.id !== 'searchbar') {
            current.parentElement.parentElement.classList.add('highlightParentSearch');
        }
        current.focus({ focusVisible: true });
    });

    function setSearchItemOnclick(id, title, position, query, searchType, pagesShown, source) {

        let up = document.getElementById(id + "up")
        if (up) up.onclick = function() {
            let modify = true

            if (this.classList.contains('on')) {
                modify = false
            }

            const queryUpvote = {
                {% if site.environment.name contains "docs" %}
                "result_source": source === "catalog" ? "catalog" : "docs",
                "type": searchType,
                "search_query": query,
                "position": position,
                "title": title,
                "num_results": pagesShown,
                {% endif %}
                "id": id,
                "like": modify
            }

            {% if site.environment.name contains "docs" %}
            if (branches.size > 0) {
                queryUpvote.branches = Array.from(branches)
            } else {
                queryUpvote.default_branch = DEFAULTDOCSBRANCH
            }
            queryUpvote.categories = Array.from(letters)
            {% endif %}

            OSrequest("POST", "https://{{ site.environment.searchUrl }}/api/v1/likes/search/{% if site.environment.name contains "docs" %}docs{% else %}guide{% endif %}", queryUpvote)

            this.classList.toggle('on');
            this.setAttribute('aria-pressed', String(modify));
        };

        {% if site.environment.name contains "docs" %}
        const site = document.getElementById(id + "site");

        const recordActivation = function() {
            // Disabled/invalid links do not navigate and should not count as clicks.
            if (!site.hasAttribute('href')) return;

            const queryClick = {
                "categories": Array.from(letters),
                "type": searchType,
                "search_query": query,
                "position": position,
                "title": title,
                "num_results": pagesShown,
                "result_id": id,
                "result_source": source,
                "result_url": site.href,
            };
            if (branches.size > 0) {
                queryClick.branches = Array.from(branches);
            } else {
                queryClick.default_branch = DEFAULTDOCSBRANCH;
            }

            // Keep logging alive when keyboard or primary-click navigation unloads the page.
            fetch("https://{{ site.environment.searchUrl }}/api/v1/logs/clicks", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(queryClick),
                keepalive: true,
            }).catch(function(error) {
                console.log(error);
            });
        };

        site.addEventListener('click', function(event) {
            if (event.button === 0) recordActivation();
        });
        site.addEventListener('auxclick', function(event) {
            if (event.button === 1) recordActivation();
        });

        site.addEventListener("contextmenu", (event) => {
            // This isn't a perfect solution, right click may be anything other than open in new tab, but I think
            // it is better to have false positives than false negatives.
            recordActivation();
        });
        {% endif %}
    }

})();
