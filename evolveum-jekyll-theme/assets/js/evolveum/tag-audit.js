(function() {

    const search = document.querySelector('[data-tag-audit-search]');
    const buttons = document.querySelectorAll('[data-tag-audit-filter]');
    const count = document.querySelector('[data-tag-audit-count]');
    const rows = document.querySelectorAll('.ev-tag-audit__all tbody tr');
    let filter = 'all';

    if (!search || !rows.length) {
        return;
    }

    function update() {
        const query = search.value.trim().toLowerCase();
        let shown = 0;
        rows.forEach(function(row) {
            const groups = row.dataset.groups.split(' ');
            const match = (filter === 'all' || groups.includes(filter)) && (!query || row.dataset.tag.includes(query));
            row.hidden = !match;
            if (match) {
                shown++;
            }
        });
        count.textContent = shown + ' of ' + rows.length + ' keywords';
    }

    buttons.forEach(function(button) {
        button.addEventListener('click', function() {
            filter = button.dataset.tagAuditFilter;
            buttons.forEach(function(other) {
                other.setAttribute('aria-pressed', String(other === button));
            });
            update();
        });
    });

    search.addEventListener('input', update);
    update();

})();
