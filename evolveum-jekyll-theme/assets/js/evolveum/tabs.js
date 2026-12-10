(function() {
    function init(root) {
        if (root.dataset.evTabsReady) return;
        root.dataset.evTabsReady = 'true';

        const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
        if (!tabs.length) return;

        function select(tab) {
            tabs.forEach((other) => {
                const selected = other === tab;
                other.setAttribute('aria-selected', String(selected));
                other.tabIndex = selected ? 0 : -1;
                const panel = document.getElementById(other.getAttribute('aria-controls'));
                if (panel) panel.hidden = !selected;
            });
        }

        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => select(tab));
            tab.addEventListener('keydown', (event) => {
                let next = null;
                if (event.key === 'ArrowRight') {
                    next = (index + 1) % tabs.length;
                } else if (event.key === 'ArrowLeft') {
                    next = (index - 1 + tabs.length) % tabs.length;
                } else if (event.key === 'Home') {
                    next = 0;
                } else if (event.key === 'End') {
                    next = tabs.length - 1;
                }
                if (next === null) return;
                event.preventDefault();
                select(tabs[next]);
                tabs[next].focus();
            });
        });

        select(tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') || tabs[0]);
    }

    window.evTabs = { init };

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('[data-ev-tabs]').forEach(init);
    });
})();
