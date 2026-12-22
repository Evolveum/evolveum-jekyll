(function() {

    function setOpen(toggle, open) {
        const target = document.getElementById(toggle.getAttribute('aria-controls'));
        target.classList.toggle('show', open);
        toggle.setAttribute('aria-expanded', String(open));
    }

    document.addEventListener('click', function(event) {
        const toggle = event.target.closest('[data-ev-toggle]');
        if (!toggle) {
            return;
        }
        setOpen(toggle, toggle.getAttribute('aria-expanded') !== 'true');
    });

    document.addEventListener('keydown', function(event) {
        if (event.key !== 'Escape') {
            return;
        }
        const active = document.activeElement;
        document.querySelectorAll('[data-ev-toggle][aria-expanded="true"]').forEach(function(toggle) {
            const target = document.getElementById(toggle.getAttribute('aria-controls'));
            if (active === toggle || (target && target.contains(active))) {
                setOpen(toggle, false);
                toggle.focus();
            }
        });
    });

})();
