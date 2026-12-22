(function() {
    const blocks = Array.from(document.querySelectorAll('.listingblock'));
    let group = [];
    let groupCount = 0;

    function getLanguage(block) {
        const code = block.querySelector('.content .rouge.highlight code');
        if (!code) throw new Error('Listing block without highlighted code');
        return code.getAttribute('data-lang');
    }

    function getColist(block) {
        const next = block.nextElementSibling;
        return next && next.classList.contains('colist') ? next : null;
    }

    function getNextListingBlock(block) {
        for (let sibling = block.nextElementSibling; sibling; sibling = sibling.nextElementSibling) {
            if (sibling.classList.contains('colist')) continue;
            return sibling.classList.contains('listingblock') ? sibling : null;
        }
        return null;
    }

    function buildTabs(items) {
        const groupId = 'ev-code-tabs-' + groupCount++;
        const root = document.createElement('div');
        root.className = 'multilistingblock';
        root.setAttribute('data-ev-tabs', '');
        items[0].block.parentNode.insertBefore(root, items[0].block);

        const list = document.createElement('div');
        list.className = 'ev-tabs';
        list.setAttribute('role', 'tablist');
        list.setAttribute('aria-label', 'Code language');
        root.appendChild(list);

        items.forEach((item, index) => {
            const panelId = groupId + '-' + index;
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'ev-tabs__tab';
            tab.id = panelId + '-tab';
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-controls', panelId);
            tab.setAttribute('aria-selected', String(index === 0));
            tab.tabIndex = index === 0 ? 0 : -1;
            tab.textContent = (item.language || 'Code').toUpperCase();
            list.appendChild(tab);

            const panel = document.createElement('div');
            panel.className = 'ev-tabs__panel';
            panel.id = panelId;
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', tab.id);
            panel.tabIndex = 0;
            panel.hidden = index !== 0;
            panel.appendChild(item.block);
            if (item.colist) panel.appendChild(item.colist);
            root.appendChild(panel);
        });

        if (window.evTabs) window.evTabs.init(root);
    }

    function endGroup() {
        const languages = group.map((item) => item.language);
        if (group.length > 1 && new Set(languages).size === languages.length) buildTabs(group);
        group = [];
    }

    blocks.forEach((block) => {
        try {
            group.push({ block, language: getLanguage(block), colist: getColist(block) });
            if (!getNextListingBlock(block)) endGroup();
        } catch (error) {
            endGroup();
            console.log(error.message);
        }
    });
    endGroup();
})();
