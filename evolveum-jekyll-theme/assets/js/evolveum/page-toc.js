(function() {
  if (!("IntersectionObserver" in window)) {
    return;
  }

  const entries = [];
  document.querySelectorAll('.ev-page-toc a[href^="#"]').forEach(function(link) {
    const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if (heading) {
      entries.push({ link: link, heading: heading });
    }
  });
  if (!entries.length) {
    return;
  }

  const visible = new Set();

  function keepVisible(link) {
    const list = link.closest(".ev-aside .ev-page-toc > ul");
    if (!list || list.scrollHeight <= list.clientHeight) {
      return;
    }
    const linkBox = link.getBoundingClientRect();
    const listBox = list.getBoundingClientRect();
    if (linkBox.top < listBox.top || linkBox.bottom > listBox.bottom) {
      list.scrollTop += linkBox.top - listBox.top - list.clientHeight / 3;
    }
  }

  function setCurrent(heading) {
    entries.forEach(function(entry) {
      if (entry.heading === heading) {
        entry.link.setAttribute("aria-current", "true");
        keepVisible(entry.link);
      } else {
        entry.link.removeAttribute("aria-current");
      }
    });
  }

  const header = document.querySelector(".ev-header");
  const headerHeight = header ? header.offsetHeight : 69;
  const observer = new IntersectionObserver(function(changes) {
    changes.forEach(function(change) {
      if (change.isIntersecting) {
        visible.add(change.target);
      } else {
        visible.delete(change.target);
      }
    });
    const current = entries.find(function(entry) {
      return visible.has(entry.heading);
    });
    if (current) {
      setCurrent(current.heading);
    }
  }, { rootMargin: "-" + headerHeight + "px 0px -70% 0px" });

  new Set(entries.map(function(entry) {
    return entry.heading;
  })).forEach(function(heading) {
    observer.observe(heading);
  });
})();
