(function (global) {
  const { qs, qsa } = global.DOM || {
    qs: (s, c) => (c || document).querySelector(s),
    qsa: (s, c) => Array.from((c || document).querySelectorAll(s)),
  };
  const basePath = global.location.pathname.includes("/projects/") ? "../" : "";
  const SITE = {
    name: "Edoardo Vicentini",
    role: "Postdoctoral Researcher",
    affiliation: "CIC nanoGUNE, Nanooptics Group",
    location: "San Sebastián, Spain",
    email: "e.vicentini@nanogune.eu",
    orcid: "0000-0003-1850-2327",
    cvScientific: `${basePath}CV/CV_Edoardo%20Vicentini.pdf`,
  };

  function applySiteConfig() {
    const setText = (key, value) => {
      qsa(`[data-site="${key}"]`).forEach((el) => {
        el.textContent = value;
        if (key === "email" && el.tagName === "A") {
          el.setAttribute("href", `mailto:${value}`);
        }
      });
    };

    setText("name", SITE.name);
    setText("role", SITE.role);
    setText("affiliation", SITE.affiliation);
    setText("location", SITE.location);
    setText("email", SITE.email);
    setText("orcid", SITE.orcid);

    qsa('[data-site="cv-scientific"]').forEach((el) => {
      el.setAttribute("href", SITE.cvScientific);
    });

    qsa('[data-site="copy-email"]').forEach((el) => {
      el.setAttribute("data-copy-email", SITE.email);
    });
  }

  function initThemeToggle() {
    const root = document.documentElement;
    if (!root.getAttribute("data-theme")) {
      root.setAttribute("data-theme", "dark");
    }
  }

  function initHeaderOffset() {
    const root = document.documentElement;
    const update = () => {
      const header = qs(".site-header");
      if (!header) return;
      const height = Math.ceil(header.getBoundingClientRect().height);
      if (!height) return;
      root.style.setProperty("--site-header-height", `${height}px`);
    };
    update();
    global.addEventListener("resize", update, { passive: true });
    if (global.requestAnimationFrame) {
      global.requestAnimationFrame(update);
    }
  }

  function initActiveNav() {
    const navLinks = qsa(".nav a, .nav-list .nav-link");
    const currentPath = global.location.pathname.replace(/\/$/, "/index.html");
    navLinks.forEach((link) => {
      link.classList.remove("active");
      link.classList.remove("is-active");
      link.removeAttribute("aria-current");
      const href = link.getAttribute("href");
      if (!href) return;
      if (href.startsWith("#")) return;
      const linkPath = new URL(href, global.location.href).pathname;
      if (currentPath === linkPath) {
        link.classList.add("active");
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }
    });
  }

  function initSelectedPublications() {
    const selectedList = qs("#selected-publications");
    if (!selectedList) return;

    const normalizeDoi = (doi) => {
      if (!doi) return "";
      return String(doi)
        .replace(/^https?:\/\/doi\.org\//i, "")
        .trim()
        .toLowerCase();
    };

    const escapeHtml = (value) =>
      String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const fetchJson = (url, timeoutMs = 10000) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      return fetch(url, { signal: controller.signal })
        .then((r) => r.json())
        .catch(() => [])
        .finally(() => clearTimeout(timeoutId));
    };

    Promise.all([
      fetchJson("assets/data/publications.json"),
      fetchJson("assets/data/publications.selected.json"),
      fetchJson("assets/data/publication_overrides.json"),
    ])
      .then(([pubData, selectedData, overrides]) => {
        const publications = global.FormatUtil.preparePublications(
          Array.isArray(pubData) ? pubData : pubData.publications,
          overrides,
        );
        const selectedDois = Array.isArray(selectedData)
          ? selectedData.map((d) => normalizeDoi(d)).filter(Boolean)
          : [];
        const sorted = publications.slice().sort((a, b) => {
          const yearA = a.year || 0;
          const yearB = b.year || 0;
          if (yearA !== yearB) return yearB - yearA;
          return (a.title || "").localeCompare(b.title || "");
        });
        let items = [];
        if (selectedDois.length) {
          items = sorted.filter((pub) =>
            selectedDois.includes(normalizeDoi(pub.doi)),
          );
        } else {
          items = sorted.filter((pub) => pub.selected);
        }
        if (!items.length) {
          selectedList.innerHTML =
            "<p>Selected publications are not available yet.</p>";
          return;
        }
        selectedList.innerHTML = items
          .map((pub) => {
            const authors = global.FormatUtil.formatAuthorsHtml(pub.authors);
            const journal = escapeHtml(pub.journal || pub.venue || "");
            const year = pub.year ? ` (${escapeHtml(String(pub.year))})` : "";
            return `
              <div class="list-item">
                <h3 class="home-selected__title"><a href="https://doi.org/${escapeHtml(pub.doi)}" target="_blank" rel="noopener">${escapeHtml(pub.title)}</a></h3>
                ${authors ? `<div class="meta">${authors}</div>` : ""}
                <small><em>${journal}</em>${year}</small>
              </div>`;
          })
          .join("");
      })
      .catch(() => {
        selectedList.innerHTML =
          "<p>Selected publications will appear here once the data file is available.</p>";
      });
  }

  function fallbackCopy(text, onSuccess) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      if (document.execCommand("copy")) onSuccess();
    } catch (err) {}
    document.body.removeChild(textarea);
  }

  function initCopyEmail() {
    const copyButton = qs("[data-copy-email]");
    if (!copyButton) return;
    copyButton.addEventListener("click", () => {
      const email = copyButton.getAttribute("data-copy-email");
      if (!email) return;
      const showCopied = () => {
        copyButton.textContent = "Copied";
        setTimeout(() => {
          copyButton.textContent = "Copy email";
        }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(email)
          .then(showCopied)
          .catch(() => fallbackCopy(email, showCopied));
      } else {
        fallbackCopy(email, showCopied);
      }
    });
  }

  function initMarkdownBlocks() {
    if (!global.ContentLoader) return;
    const blocks = qsa(".md-block[data-md]");
    if (!blocks.length) return;
    blocks.forEach((block) => {
      const path = block.getAttribute("data-md");
      if (!path) return;
      global.ContentLoader.renderMarkdownInto(block, path);
    });
  }

  function initNavToggle() {
    const button = qs(".nav-toggle");
    const nav = qs(".primary-nav");
    if (!button || !nav) return;
    const setOpen = (open) => {
      nav.classList.toggle("is-open", open);
      button.setAttribute("aria-expanded", String(open));
    };
    button.addEventListener("click", () =>
      setOpen(!nav.classList.contains("is-open")),
    );
    nav.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !nav.classList.contains("is-open")) return;
      setOpen(false);
      button.focus();
    });
  }

  function initPageModules() {
    const modules = global.PageModules || {};
    if (qs("#research-page") && modules.research) modules.research();
    if (qs("#awards-content") && modules.awards) modules.awards();
    if (qs("#funding-content") && modules.funding) modules.funding();
    if (qs("#projects-grid") && modules.projects) modules.projects();
    if (qs("#publications-list") && modules.publications)
      modules.publications();
    if (qs("#conference-content") && modules.conference) modules.conference();
    if (qs("#cv-page-body") && modules.cv) modules.cv();
    if (qs("#github-projects-grid") && modules.githubProjects) modules.githubProjects();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (global.LayoutLoader && global.LayoutLoader.initLayout) {
      global.LayoutLoader.initLayout();
    }

    applySiteConfig();
    initThemeToggle();
    initHeaderOffset();
    initActiveNav();
    initSelectedPublications();
    initCopyEmail();
    initMarkdownBlocks();
    initPageModules();
    global.HeroWaves?.init();
  });

  document.addEventListener("layout:ready", () => {
    initNavToggle();
    applySiteConfig();
    initHeaderOffset();
    initActiveNav();
  });
})(window);
