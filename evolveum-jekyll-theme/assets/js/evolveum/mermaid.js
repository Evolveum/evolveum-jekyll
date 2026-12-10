(function() {

    if (typeof mermaid !== 'undefined') {
        mermaid.initialize({ startOnLoad: false, suppressErrorRendering: true });
    }

    async function renderDiagrams() {
        const elements = document.querySelectorAll('.mermaid');
        if (typeof mermaid === 'undefined' || !elements.length) {
            return;
        }
        for (let i = 0; i < elements.length; i++) {
            const element = elements[i];
            if (element.querySelector('svg') || element.tagName.toLowerCase() === 'svg') {
                continue;
            }
            try {
                const { svg } = await mermaid.render('mermaid-svg-' + i, element.textContent);
                element.innerHTML = svg;
                element.setAttribute('data-processed', 'true');
            } catch (error) {
                console.error('Mermaid diagram ' + i + ' failed to render:', error);
                element.classList.remove('mermaid');
                document.querySelectorAll('#dmermaid-svg-' + i + ', #mermaid-svg-' + i).forEach((node) => node.remove());
            }
        }
    }

    window.evMermaidReady = new Promise(function(resolve) {
        document.addEventListener('DOMContentLoaded', function() {
            renderDiagrams().then(resolve, resolve);
        });
    });

})();
