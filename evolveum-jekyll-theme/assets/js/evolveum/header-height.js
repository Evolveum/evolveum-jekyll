(function() {

    const header = document.querySelector('.ev-header');
    if (!header || !('ResizeObserver' in window)) {
        return;
    }

    const root = document.documentElement;
    const desktop = window.matchMedia('(min-width: 768px)');

    function update() {
        if (desktop.matches) {
            root.style.setProperty('--ev-header-height', header.offsetHeight + 'px');
        } else {
            root.style.removeProperty('--ev-header-height');
        }
    }

    update();
    new ResizeObserver(update).observe(header);
    desktop.addEventListener('change', update);

})();
