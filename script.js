function getPreferredTheme() {
  const saved = localStorage.getItem("theme");
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const text = document.querySelector("[data-theme-text]");
  const icon = document.querySelector("[data-theme-icon]");
  if (text) text.textContent = theme === "dark" ? "Light" : "Dark";
  if (icon) {
    icon.style.transform = theme === "dark" ? "translateY(0)" : "translateY(0)";
  }
}

function setupThemeToggle() {
  const btn = document.querySelector("[data-theme-toggle]");
  if (!btn) return;

  let theme = getPreferredTheme();
  applyTheme(theme);

  btn.addEventListener("click", () => {
    theme = theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", theme);
    applyTheme(theme);
  });
}

function setupMobileNav() {
  const toggle = document.querySelector(".nav__toggle");
  const linksWrap = document.querySelector("[data-nav-links]");
  if (!toggle || !linksWrap) return;

  const close = () => {
    document.body.classList.remove("nav-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  };

  toggle.addEventListener("click", () => {
    const open = document.body.classList.toggle("nav-open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });

  linksWrap.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    close();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });

  document.addEventListener("click", (e) => {
    if (!document.body.classList.contains("nav-open")) return;
    const nav = e.target.closest(".nav");
    const links = e.target.closest("[data-nav-links]");
    if (!nav && !links) close();
  });
}

function setupScrollReveal() {
  const els = Array.from(document.querySelectorAll("[data-reveal]"));
  if (els.length === 0) return;

  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    els.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const delay = Number(el.getAttribute("data-reveal-delay") || "0");
        if (delay) el.style.transitionDelay = `${delay}ms`;
        el.classList.add("is-visible");
        io.unobserve(el);
      });
    },
    { threshold: 0.14 }
  );

  els.forEach((el) => io.observe(el));
}

function setupActiveNavLink() {
  const links = Array.from(document.querySelectorAll(".nav__link"));
  const sections = links
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);

  if (links.length === 0 || sections.length === 0) return;

  const setActive = (id) => {
    links.forEach((a) => {
      const isActive = a.getAttribute("href") === `#${id}`;
      a.style.color = isActive ? "var(--text)" : "";
      a.style.background = isActive ? "rgba(255,255,255,0.06)" : "";
      a.style.border = isActive ? "1px solid var(--border)" : "";
    });
  };

  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      setActive(visible.target.id);
    },
    { rootMargin: "-35% 0px -55% 0px", threshold: [0.1, 0.2, 0.35, 0.5] }
  );

  sections.forEach((s) => io.observe(s));
}

function setupContactFormMailto() {
  const form = document.getElementById("contactForm");
  if (!form) return;
  const status = document.getElementById("formStatus");
  const submitBtn = form.querySelector('button[type="submit"]');

  const detectApiBase = async () => {
    // If you opened the site from the backend itself, same-origin will work.
    try {
      const r = await fetch("/api/health", { cache: "no-store" });
      if (r.ok) return "";
    } catch {
      // ignore
    }

    // If you opened the site from Live Server / python server / file://, use localhost backend.
    try {
      const r = await fetch("http://localhost:8080/api/health", { cache: "no-store" });
      if (r.ok) return "http://localhost:8080";
    } catch {
      // ignore
    }

    // Some setups prefer 127.0.0.1 over localhost.
    try {
      const r = await fetch("http://127.0.0.1:8080/api/health", { cache: "no-store" });
      if (r.ok) return "http://127.0.0.1:8080";
    } catch {
      // ignore
    }

    return null;
  };

  const setStatus = (msg, type) => {
    if (!status) return;
    status.textContent = msg;
    status.style.color = type === "error" ? "var(--text)" : "var(--muted)";
    status.style.border = msg ? "1px solid var(--border)" : "";
    status.style.background = msg ? "rgba(255,255,255,0.04)" : "";
    status.style.padding = msg ? "10px 12px" : "";
    status.style.borderRadius = msg ? "14px" : "";
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();

    setStatus("Sending…", "info");
    if (submitBtn) submitBtn.disabled = true;

    try {
      const base = await detectApiBase();
      if (base === null) throw new Error("Backend not reachable");

      const res = await fetch(`${base}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
        mode: "cors",
      });

      const raw = await res.text();
      let json = null;
      try {
        json = raw ? JSON.parse(raw) : null;
      } catch {
        json = null;
      }

      if (!res.ok) {
        const issues = Array.isArray(json?.issues)
          ? json.issues
              .map((x) => {
                const p = x?.path ? String(x.path) : "field";
                const m = x?.message ? String(x.message) : "invalid";
                return `${p}: ${m}`;
              })
              .join(" | ")
          : "";
        const detail = issues || json?.error || json?.message || `HTTP ${res.status}`;
        const err = new Error(detail);
        err.name = `HTTP_${res.status}`;
        throw err;
      }

      setStatus("Message sent successfully. Thank you!", "info");
      form.reset();
      return;
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Unknown error";
      // If backend responds with validation errors (400), don't fall back to mailto.
      if (err instanceof Error && err.name === "HTTP_400") {
        setStatus(
          `Please fix the form and try again. (${detail})`,
          "error"
        );
        return;
      }

      setStatus(`Backend not reachable (${detail}). Opening email instead…`, "error");
      const subject = encodeURIComponent(`Portfolio Contact — ${name}`);
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
      window.location.href = `mailto:esuryaprakash14042001@gmail.com?subject=${subject}&body=${body}`;
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

function setYear() {
  const y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
}

document.addEventListener("DOMContentLoaded", () => {
  setupThemeToggle();
  setupMobileNav();
  setupScrollReveal();
  setupActiveNavLink();
  setupContactFormMailto();
  setYear();
});

