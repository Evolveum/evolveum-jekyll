(function() {

    function setOpen(toggle, open) {
        const target = document.getElementById(toggle.getAttribute('aria-controls'));
        target.classList.toggle('show', open);
        toggle.setAttribute('aria-expanded', String(open));
    }

    $(document).on('click', '[data-ev-toggle]', function() {
        setOpen(this, this.getAttribute('aria-expanded') !== 'true');
    });

    $(document).on('keydown', function(event) {
        if (event.key !== 'Escape') {
            return;
        }
        const active = document.activeElement;
        $('[data-ev-toggle][aria-expanded="true"]').each(function() {
            const target = document.getElementById(this.getAttribute('aria-controls'));
            if (active === this || (target && target.contains(active))) {
                setOpen(this, false);
                this.focus();
            }
        });
    });

})();
