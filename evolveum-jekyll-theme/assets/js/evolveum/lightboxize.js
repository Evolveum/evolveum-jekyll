document.addEventListener('DOMContentLoaded', async function() {

    const MIN_ZOOM = 1;
    const MAX_ZOOM = 4;
    const ZOOM_STEP = 0.25;
    const WHEEL_SPEED = 0.002;
    const KEY_PAN = 40;

    if (window.evMermaidReady) {
        await window.evMermaidReady;
    }

    function encode64(bytes) {
        return btoa(Array.from(bytes, (byte) => String.fromCodePoint(byte)).join(''));
    }

    async function convertSvgs() {
        const svgs = document.querySelectorAll('#main-content svg:not([aria-hidden="true"], .ev-icon, .ev-fa)');
        const loads = Array.from(svgs, (svg) => {
            const xml = new XMLSerializer().serializeToString(svg);
            const image = new Image();
            const title = svg.querySelector('title');
            image.alt = (title && title.textContent.trim()) || svg.getAttribute('aria-label') || 'Diagram';
            const box = svg.viewBox && svg.viewBox.baseVal;
            const size = box && box.width ? box : svg.getBoundingClientRect();
            if (size.width && size.height) {
                image.width = Math.round(size.width);
                image.height = Math.round(size.height);
            }
            const loaded = new Promise((resolve) => {
                image.onload = resolve;
                image.onerror = function(error) {
                    console.error('Failed to load SVG image:', error);
                    resolve();
                };
            });
            image.src = 'data:image/svg+xml;base64,' + encode64(new TextEncoder().encode(xml));
            const container = svg.parentElement;
            container.classList.remove('mermaid');
            container.replaceChild(image, svg);
            return loaded;
        });
        await Promise.all(loads);
    }

    function icon(name, fallback) {
        return window.evIcons ? window.evIcons.svg(name) : fallback;
    }

    await convertSvgs();

    const dialog = document.createElement('dialog');
    dialog.id = 'image-lightbox';
    dialog.className = 'ev-lightbox';
    dialog.innerHTML = `
        <div class="ev-lightbox__toolbar">
            <button type="button" id="zoom-in-btn" class="ev-lightbox__button" title="Zoom in" aria-label="Zoom in">${icon('zoom-in', '+')}</button>
            <button type="button" id="zoom-out-btn" class="ev-lightbox__button" title="Zoom out" aria-label="Zoom out">${icon('zoom-out', '−')}</button>
            <button type="button" id="zoom-reset-btn" class="ev-lightbox__button" title="Reset zoom" aria-label="Reset zoom">${icon('zoom-reset', '•')}</button>
            <span class="ev-lightbox__nav" hidden>
                <button type="button" id="image-prev-btn" class="ev-lightbox__button" title="Previous image" aria-label="Previous image">${icon('chevron-left', '‹')}</button>
                <span class="ev-lightbox__count" id="image-lightbox-count" aria-live="polite"></span>
                <button type="button" id="image-next-btn" class="ev-lightbox__button" title="Next image" aria-label="Next image">${icon('chevron-right', '›')}</button>
            </span>
            <span class="ev-lightbox__hint" aria-hidden="true">Scroll or press + and − to zoom</span>
            <button type="button" id="image-lightbox-close-btn" class="ev-lightbox__close" title="Close the image lightbox" aria-label="Close the image lightbox">${icon('x', '×')}</button>
        </div>
        <div class="ev-lightbox__stage"></div>
        <div class="image-in-content-label" hidden></div>`;
    document.body.appendChild(dialog);

    const stage = dialog.querySelector('.ev-lightbox__stage');
    const label = dialog.querySelector('.image-in-content-label');
    const closeButton = document.getElementById('image-lightbox-close-btn');
    const nav = dialog.querySelector('.ev-lightbox__nav');
    const count = document.getElementById('image-lightbox-count');

    let image = null;
    let opener = null;
    let scale = MIN_ZOOM;
    let offsetX = 0;
    let offsetY = 0;
    let drag = null;
    let group = [];
    let current = 0;

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function render() {
        if (!image) return;
        const maxX = image.offsetWidth * (scale - 1) / 2;
        const maxY = image.offsetHeight * (scale - 1) / 2;
        offsetX = clamp(offsetX, -maxX, maxX);
        offsetY = clamp(offsetY, -maxY, maxY);
        image.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
        dialog.classList.toggle('is-zoomed', scale > MIN_ZOOM);
    }

    function zoomTo(value) {
        scale = clamp(value, MIN_ZOOM, MAX_ZOOM);
        if (scale === MIN_ZOOM) {
            offsetX = 0;
            offsetY = 0;
        }
        render();
    }

    function show(item) {
        const source = item.img;
        const text = item.text;
        opener = item.button;
        image = source.cloneNode();
        ['id', 'class', 'width', 'height', 'style', 'title'].forEach((name) => image.removeAttribute(name));
        image.className = 'ev-lightbox__image';
        if (image.src.includes('.svg') || image.src.startsWith('data:image/svg+xml')) {
            image.classList.add('ev-lightbox__image--vector');
        }
        stage.replaceChildren(image);
        label.innerHTML = text;
        label.hidden = !text;
        dialog.setAttribute('aria-label', source.alt || 'Image');
        scale = MIN_ZOOM;
        offsetX = 0;
        offsetY = 0;
        render();
        nav.hidden = group.length < 2;
        count.textContent = group.length < 2 ? '' : `${current + 1} of ${group.length}`;
        if (dialog.open) updateLabelSpace();
    }

    function updateLabelSpace() {
        dialog.style.setProperty('--ev-lightbox-label', label.hidden ? '0px' : `calc(${label.offsetHeight}px + 0.75rem)`);
    }

    function open(item, items) {
        group = items;
        current = items.indexOf(item);
        show(item);
        dialog.showModal();
        updateLabelSpace();
        closeButton.focus();
    }

    function step(delta) {
        if (group.length < 2) return;
        current = (current + delta + group.length) % group.length;
        show(group[current]);
    }

    document.getElementById('zoom-in-btn').addEventListener('click', () => zoomTo(scale + ZOOM_STEP));
    document.getElementById('zoom-out-btn').addEventListener('click', () => zoomTo(scale - ZOOM_STEP));
    document.getElementById('zoom-reset-btn').addEventListener('click', () => zoomTo(MIN_ZOOM));
    closeButton.addEventListener('click', () => dialog.close());
    document.getElementById('image-prev-btn').addEventListener('click', () => step(-1));
    document.getElementById('image-next-btn').addEventListener('click', () => step(1));

    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
    });

    dialog.addEventListener('close', () => {
        drag = null;
        image = null;
        stage.replaceChildren();
        dialog.classList.remove('is-zoomed', 'is-panning');
        if (opener && document.body.contains(opener)) opener.focus();
        opener = null;
        group = [];
    });

    dialog.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === '+' || event.key === '=') {
            zoomTo(scale + ZOOM_STEP);
        } else if (event.key === '-' || event.key === '_') {
            zoomTo(scale - ZOOM_STEP);
        } else if (event.key === '0') {
            zoomTo(MIN_ZOOM);
        } else if (scale === MIN_ZOOM && group.length > 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
            step(event.key === 'ArrowLeft' ? -1 : 1);
        } else if (scale > MIN_ZOOM && event.key.startsWith('Arrow')) {
            offsetX += event.key === 'ArrowLeft' ? KEY_PAN : event.key === 'ArrowRight' ? -KEY_PAN : 0;
            offsetY += event.key === 'ArrowUp' ? KEY_PAN : event.key === 'ArrowDown' ? -KEY_PAN : 0;
            render();
        } else {
            return;
        }
        event.preventDefault();
    });

    stage.addEventListener('wheel', (event) => {
        if (!image) return;
        event.preventDefault();
        zoomTo(scale * Math.exp(-event.deltaY * WHEEL_SPEED));
    }, { passive: false });

    stage.addEventListener('pointerdown', (event) => {
        if (!image || scale === MIN_ZOOM || event.button !== 0) return;
        event.preventDefault();
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        stage.setPointerCapture(event.pointerId);
        dialog.classList.add('is-panning');
    });

    stage.addEventListener('pointermove', (event) => {
        if (!drag || drag.id !== event.pointerId) return;
        offsetX += event.clientX - drag.x;
        offsetY += event.clientY - drag.y;
        drag.x = event.clientX;
        drag.y = event.clientY;
        render();
    });

    function stopDrag(event) {
        if (!drag || drag.id !== event.pointerId) return;
        drag = null;
        dialog.classList.remove('is-panning');
    }

    stage.addEventListener('pointerup', stopDrag);
    stage.addEventListener('pointercancel', stopDrag);

    const items = [];

    document.querySelectorAll('main img').forEach((img) => {
        if (img.closest('a[href], button') || img.classList.contains('personal-photo') || img.getAttribute('alt') === '' || img.closest('.logo-title') || img.classList.contains('ev-funding-logo')) {
            return;
        }

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'image-in-content-link';
        button.setAttribute('aria-label', img.alt ? 'Enlarge image: ' + img.alt : 'Enlarge image');
        button.title = img.alt || '';

        let text = '';
        if (img.parentNode.nextElementSibling) {
            const caption = img.parentNode.nextElementSibling.cloneNode(true);
            caption.removeAttribute('id');
            caption.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
            text = caption.innerHTML;
        }

        img.setAttribute('class', 'image-in-content');
        const item = { img, text, button };
        items.push(item);
        button.addEventListener('click', () => {
            const gallery = img.closest('.ev-gallery');
            open(item, gallery ? items.filter((other) => gallery.contains(other.img)) : [item]);
        });

        img.parentNode.replaceChild(button, img);
        button.appendChild(img);
    });
});
