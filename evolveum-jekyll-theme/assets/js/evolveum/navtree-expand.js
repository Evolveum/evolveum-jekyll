(function() {

  const sidebar = document.querySelector("details.ev-sidebar");
  const panel = document.getElementById("navtree-panel");
  if (!sidebar || !panel) {
    return;
  }

  const desktop = window.matchMedia("(min-width: 1200px)");
  const supported = window.CSS && CSS.supports && CSS.supports("selector(::details-content)");
  const tree = panel.querySelector("[data-navtree-src]");
  const buildQuery = tree ? new URL(tree.dataset.navtreeSrc, window.location.href).search : "";

  function openOnDesktop() {
    if (desktop.matches && !sidebar.open) {
      sidebar.open = true;
    }
  }

  if (!supported) {
    openOnDesktop();
    desktop.addEventListener("change", openOnDesktop);
  }

  function scrollToCurrent() {
    const current = panel.querySelector('[aria-current="page"]');
    if (current && desktop.matches) {
      const top = current.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      if (top + current.offsetHeight > panel.clientHeight) {
        panel.scrollTop += top - panel.clientHeight / 3;
      }
    }
  }

  if (!tree) {
    scrollToCurrent();
    return;
  }

  async function fetchFragment(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(response.statusText);
    }
    const template = document.createElement("template");
    template.innerHTML = await response.text();
    return template.content;
  }

  function toggleFor(list) {
    return list.parentElement.querySelector(":scope > div > [data-nav-toggle]");
  }

  async function loadBranch(list) {
    if (!list.dataset.navSrc) {
      return;
    }
    list.setAttribute("aria-busy", "true");
    list.append(await fetchFragment(list.dataset.navSrc + buildQuery));
    delete list.dataset.navSrc;
    list.removeAttribute("aria-busy");
  }

  async function setBranch(list, open) {
    const toggle = toggleFor(list);
    if (open) {
      try {
        await loadBranch(list);
      } catch {
        list.removeAttribute("aria-busy");
        return;
      }
      list.removeAttribute("hidden");
    } else if (list.dataset.navSrc) {
      list.setAttribute("hidden", "");
    } else {
      list.setAttribute("hidden", "until-found");
    }
    if (toggle) {
      toggle.setAttribute("aria-expanded", String(open));
    }
  }

  function currentPaths() {
    const path = window.location.pathname;
    const paths = [path, path.replace(/index\.html$/, "")];
    if (!path.endsWith("/") && !path.endsWith(".html")) {
      paths.push(path + "/");
    }
    return paths;
  }

  function linkOf(list) {
    return list.parentElement.querySelector(":scope > div > a");
  }

  async function loadCurrentBranches(root, paths) {
    const pending = [...root.querySelectorAll("ul[data-nav-src]")].filter((list) => {
      const href = linkOf(list)?.getAttribute("href");
      return href && paths.some((path) => path.startsWith(href));
    });
    for (const list of pending) {
      await loadBranch(list);
      await loadCurrentBranches(list, paths);
    }
  }

  async function openCurrent(root) {
    const paths = currentPaths();
    await loadCurrentBranches(root, paths);
    const links = [...root.querySelectorAll("li a")];
    const link = links.find((item) => paths.includes(item.getAttribute("href")) && !item.closest("li").hasAttribute("data-nav-alias"));
    if (!link) {
      return;
    }
    const item = link.closest("li");
    link.setAttribute("aria-current", "page");
    item.classList.add("active");
    const own = item.querySelector(":scope > ul");
    if (own) {
      await setBranch(own, true);
    }
    let list = item.parentElement.closest("ul[id]");
    while (list) {
      await setBranch(list, true);
      list = list.parentElement.closest("ul[id]");
    }
  }

  async function loadTree() {
    try {
      const content = await fetchFragment(tree.dataset.navtreeSrc);
      const root = document.createElement("div");
      root.append(content);
      await openCurrent(root);
      tree.replaceChildren(...root.childNodes);
      tree.classList.add("ev-navtree--full");
      scrollToCurrent();
    } catch {
      scrollToCurrent();
    }
  }

  tree.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-nav-toggle]");
    if (!toggle) {
      return;
    }
    const list = document.getElementById(toggle.getAttribute("aria-controls"));
    if (!list) {
      return;
    }
    const open = toggle.getAttribute("aria-expanded") !== "true";
    setBranch(list, open);
  });

  tree.addEventListener("beforematch", (event) => {
    const toggle = toggleFor(event.target);
    if (toggle) {
      toggle.setAttribute("aria-expanded", "true");
    }
  });

  if (desktop.matches || sidebar.open) {
    loadTree();
  } else {
    sidebar.addEventListener("toggle", loadTree, { once: true });
  }

})();
