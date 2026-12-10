(function() {
    const root = document.documentElement;
    const toggle = document.querySelector('.ev-theme__toggle');
    if (!toggle) return;
    const menu = document.getElementById(toggle.getAttribute('aria-controls'));
    const buttons = menu.querySelectorAll('[data-ev-theme]');

    function sync() {
        const choice = root.dataset.themeChoice || 'system';
        buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.evTheme === choice)));
    }

    function close() {
        menu.classList.remove('show');
        toggle.setAttribute('aria-expanded', 'false');
    }

    function choose(choice) {
        try {
            if (choice === 'system') {
                localStorage.removeItem('ev-theme');
            } else {
                localStorage.setItem('ev-theme', choice);
            }
        } catch (error) {}
        if (window.evTheme) window.evTheme.apply();
        if (root.dataset.themeChoice !== choice) {
            root.dataset.themeChoice = choice;
            if (choice !== 'system') root.dataset.theme = choice;
        }
        sync();
    }

    buttons.forEach((button) => {
        button.addEventListener('click', () => {
            choose(button.dataset.evTheme);
            close();
            toggle.focus();
        });
    });

    document.addEventListener('click', (event) => {
        if (!event.target.closest('.ev-theme')) close();
    });

    sync();
})();
