(function() {

  const sidebar = document.querySelector("details.ev-sidebar");
  const panel = document.getElementById("navtree-panel");
  if (!sidebar || !panel) {
    return;
  }

  const desktop = window.matchMedia("(min-width: 1200px)");
  const supported = window.CSS && CSS.supports && CSS.supports("selector(::details-content)");

  function openOnDesktop() {
    if (desktop.matches && !sidebar.open) {
      sidebar.open = true;
    }
  }

  if (!supported) {
    openOnDesktop();
    desktop.addEventListener("change", openOnDesktop);
  }

  const current = panel.querySelector('[aria-current="page"]');
  if (current && desktop.matches) {
    const top = current.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (top + current.offsetHeight > panel.clientHeight) {
      panel.scrollTop += top - panel.clientHeight / 3;
    }
  }

})();
