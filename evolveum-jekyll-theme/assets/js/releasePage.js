document.addEventListener('DOMContentLoaded', function() {
    const releaseNavTables = document.querySelectorAll('.release-nav-table');

    releaseNavTables.forEach(table => {
        if (table.getAttribute('data-type') === 'supported' || table.getAttribute('data-type') === 'EOL') {
            const tbody = table.querySelector('tbody');
            let rows = Array.from(tbody.querySelectorAll('tr'));

            rows.reverse();

            rows.forEach(row => tbody.appendChild(row));
        }
    });
});
