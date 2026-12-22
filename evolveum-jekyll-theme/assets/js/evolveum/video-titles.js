(function() {

    document.querySelectorAll('main iframe:not([title])').forEach(function(frame, index) {
        const block = frame.closest('.videoblock');
        const title = block && block.querySelector(':scope > .title');
        frame.title = title && title.textContent.trim() ? title.textContent.trim() : 'Video ' + (index + 1);
    });

})();
