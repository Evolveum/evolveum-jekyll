(function() {

    function regionName(el, index) {
        if (el.dataset.evLabel) {
            return el.dataset.evLabel;
        }
        const block = el.closest('.listingblock, .tableblock, .table-container');
        const title = block && block.querySelector(':scope > .title, caption');
        if (title && title.textContent.trim()) {
            return title.textContent.trim();
        }
        return (el.tagName === 'PRE' ? 'Code example ' : 'Table ') + index;
    }

    function updateEdges(el) {
        const wrapper = el.parentElement;
        const max = el.scrollWidth - el.clientWidth;
        wrapper.toggleAttribute('data-ev-more-start', el.scrollLeft > 1);
        wrapper.toggleAttribute('data-ev-more-end', el.scrollLeft < max - 1);
    }

    function addShadows(el) {
        if (!el.parentElement.classList.contains('ev-scroll-shadow')) {
            const wrapper = document.createElement('div');
            wrapper.className = 'ev-scroll-shadow';
            el.parentNode.insertBefore(wrapper, el);
            wrapper.appendChild(el);
            el.addEventListener('scroll', function() {
                updateEdges(el);
            }, { passive: true });
        }
        updateEdges(el);
    }

    function removeShadows(el) {
        const wrapper = el.parentElement;
        if (wrapper.classList.contains('ev-scroll-shadow')) {
            wrapper.removeAttribute('data-ev-more-start');
            wrapper.removeAttribute('data-ev-more-end');
        }
    }

    function update() {
        let codeIndex = 0;
        let tableIndex = 0;
        const used = new Set();
        document.querySelectorAll('main pre, main .table-container').forEach(function(el) {
            const index = el.tagName === 'PRE' ? ++codeIndex : ++tableIndex;
            const scrolls = el.scrollWidth > el.clientWidth + 1;
            if (scrolls) {
                el.setAttribute('data-ev-scroll', '');
                el.setAttribute('tabindex', '0');
                el.setAttribute('role', 'region');
                let name = regionName(el, index);
                if (used.has(name)) {
                    name += ' (' + index + ')';
                }
                used.add(name);
                el.setAttribute('aria-label', name);
                if (el.classList.contains('table-container')) {
                    addShadows(el);
                }
            } else if (el.hasAttribute('data-ev-scroll')) {
                removeShadows(el);
                el.removeAttribute('data-ev-scroll');
                el.removeAttribute('tabindex');
                el.removeAttribute('role');
                el.removeAttribute('aria-label');
            }
        });
    }

    let timer;
    function schedule() {
        clearTimeout(timer);
        timer = setTimeout(update, 200);
    }

    function wrapTables() {
        document.querySelectorAll('main table').forEach(function(table) {
            if (table.closest('.table-container, .dataTables_wrapper, .admonitionblock') || table.parentElement.closest('table') || table.classList.contains('dataTable') || table.getAttribute('role') === 'presentation') return;
            const container = document.createElement('div');
            container.className = 'table-container';
            table.parentNode.insertBefore(container, table);
            container.appendChild(table);
        });
    }

    function observe() {
        wrapTables();
        update();
        if (!('ResizeObserver' in window)) return;
        const observer = new ResizeObserver(schedule);
        document.querySelectorAll('main pre, main .table-container').forEach(function(el) {
            observer.observe(el);
            if (el.firstElementChild) observer.observe(el.firstElementChild);
        });
    }

    window.addEventListener('load', observe);
    window.addEventListener('resize', schedule);

})();
