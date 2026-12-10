(function() {

    function svg(name, classes, options) {
        const opts = options || {};
        const css = ['ev-icon', 'ev-icon--' + name];
        if (opts.filled) {
            css.push('ev-icon--filled');
        }
        if (classes) {
            css.push(classes);
        }
        const style = opts.style ? ' style="' + opts.style + '"' : '';
        return '<svg class="' + css.join(' ') + '"' + style + ' aria-hidden="true" focusable="false"><use href="#ev-icon-' + name + '"></use></svg>';
    }

    window.evIcons = { svg: svg };

})();
