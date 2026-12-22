(function() {
    const $notice = document.querySelector('.js-redirect-notice');
    if (!$notice) return;

    const param = $notice.dataset.param;
    const url = new URL(window.location.href);
    const branch = url.searchParams.get(param);
    if (branch === null) return;

    url.searchParams.delete(param);
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);

    let versions = {};
    try {
        versions = JSON.parse($notice.dataset.versions || '{}');
    } catch (error) {}

    const version = versions[branch] || branch.replace(/^support-/, '');
    if (!/^[0-9][0-9A-Za-z.-]{0,19}$/.test(version)) return;

    const $box = $notice.querySelector('.ev-redirect-notice__box');
    const $version = $notice.querySelector('.js-redirect-version');
    const $close = $notice.querySelector('.js-redirect-close');

    $version.textContent = version;
    $box.hidden = false;

    $close.addEventListener('click', () => {
        $box.hidden = true;
        document.getElementById('main-content')?.focus({ preventScroll: true });
    });
})();
