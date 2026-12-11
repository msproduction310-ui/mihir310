/* =========================================================
   MS Production — shared page behaviour (header, menu, cards,
   project player, contact links). Safe on any page: every lookup
   is guarded.
   ========================================================= */
(function () {
  "use strict";

  var SITE = window.SITE || {};
  var MS = window.MS;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function addProtectionWatermark(container) {
    if (!container || container.querySelector(".protection-watermark")) return;
    var watermark = el("span", { "class": "protection-watermark", "aria-hidden": "true" });
    watermark.appendChild(el("img", { src: "/assets/img/logo-white.webp", alt: "", width: 818, height: 900, draggable: "false" }));
    watermark.appendChild(el("span", null, "MS Production"));
    container.appendChild(watermark);
  }

  function installContentProtection() {
    document.body.classList.add("content-protected");
    document.querySelectorAll("img").forEach(function (image) { image.setAttribute("draggable", "false"); });
    document.addEventListener("contextmenu", function (event) {
      if (event.target instanceof Element && event.target.closest("img, video, .work-card__media, .case__media, .reel__slides")) event.preventDefault();
    });
    document.addEventListener("dragstart", function (event) {
      if (event.target instanceof Element && event.target.closest("img, video")) event.preventDefault();
    });
    document.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && ["s", "p"].includes(String(event.key).toLowerCase())) event.preventDefault();
    });
  }
  installContentProtection();

  /* ---------- Header + mobile menu ---------- */
  var header = $(".site-header");
  function onScroll() { if (header) header.classList.toggle("is-scrolled", window.scrollY > 24); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var toggle = $(".nav-toggle");
  var nav = $("#site-nav");
  function setNav(open) {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", String(open));
    var label = toggle.querySelector(".nav-toggle__label");
    if (label) label.textContent = open ? "Close" : "Menu";
    nav.classList.toggle("is-open", open);
    if (header) header.classList.toggle("nav-is-open", open);
    document.body.classList.toggle("nav-open", open);
    [$("#main"), $(".site-footer")].forEach(function (n) {
      if (!n) return;
      if (open) n.setAttribute("inert", ""); else n.removeAttribute("inert");
    });
  }
  if (toggle && nav) {
    toggle.addEventListener("click", function () { setNav(toggle.getAttribute("aria-expanded") !== "true"); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setNav(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") { setNav(false); toggle.focus(); }
    });
    window.matchMedia("(min-width: 901px)").addEventListener("change", function (m) { if (m.matches) setNav(false); });
  }

  /* ---------- Current section in the nav (home page) ---------- */
  function trackSections(ids) {
    if (!("IntersectionObserver" in window)) return;
    var links = $$(".site-nav a:not(.btn)");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (l) {
          var href = l.getAttribute("href") || "";
          if (href.slice(href.indexOf("#")) === "#" + en.target.id && en.target.id) l.setAttribute("aria-current", "true");
          else if (l.getAttribute("aria-current") === "true") l.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    var hero = $(".hero");
    if (hero) io.observe(hero);
    ids.forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- Contact details ---------- */
  var contact = {};
  function applyContact(settings) {
    // Once Supabase is set up, contact details come only from the admin panel,
    // so the placeholder in site-config.js can never reach the live site.
    var intendedLive = MS.configured || MS.secretKey;
    var c = intendedLive ? {} : Object.assign({}, SITE);
    var s = (settings && settings.contact) || {};
    Object.keys(s).forEach(function (k) { if (s[k]) c[k] = s[k]; });
    contact = c;
    var urls = {
      email: c.email ? "mailto:" + c.email : "",
      instagram: c.instagram || "",
      youtube: c.youtube || "",
      linkedin: c.linkedin || "",
      whatsapp: c.whatsapp ? "https://wa.me/" + String(c.whatsapp).replace(/\D/g, "") : ""
    };
    $$("[data-site]").forEach(function (a) {
      var k = a.getAttribute("data-site");
      if (urls[k]) {
        a.href = urls[k];
        if (k === "email") a.textContent = c.email;
      } else if (intendedLive) {
        a.removeAttribute("href");
        if (k === "email") a.textContent = "";
      }
    });
    $$("[data-site-wrap]").forEach(function (w) { w.hidden = !urls[w.getAttribute("data-site-wrap")]; });
    $$(".socials").forEach(function (list) {
      list.hidden = !$$("li", list).some(function (li) { return !li.hidden; });
    });
  }

  function applySeo(settings) {
    var seo = settings && settings.seo;
    if (!seo) return;
    if (seo.title && document.body.hasAttribute("data-home")) document.title = seo.title;
    var d = $('meta[name="description"]');
    if (seo.description && d && document.body.hasAttribute("data-home")) d.setAttribute("content", seo.description);
  }

  /* ---------- Work cards ---------- */
  function playable(item) { return !!(item.src || item.embed); }

  function buildCard(item, idx, opts) {
    opts = opts || {};
    var f = MS.FORMATS[item.format] || MS.FORMATS.reel;
    var li = el("li", { "class": "work-item", "data-category": item.category });
    var btn = el("button", { "class": "work-card", type: "button", "data-index": idx, "aria-haspopup": "dialog" });
    var media = el("span", { "class": "work-card__media" + (opts.crop ? " is-cropped" : "") });
    media.style.aspectRatio = opts.crop ? "3 / 4" : (f.w + " / " + f.h);
    media.appendChild(el("span", { "class": "work-card__ratio", "aria-hidden": "true" }, f.label));

    if (item.poster) {
      media.appendChild(el("img", { src: item.poster, alt: item.alt || "", width: f.w, height: f.h, loading: "lazy", decoding: "async" }));
      if (item.tone) media.appendChild(el("img", { "class": "tone", src: item.tone, alt: "", width: f.w, height: f.h, loading: "lazy", decoding: "async" }));
    } else {
      var ph = el("span", { "class": "work-card__placeholder", "aria-hidden": "true" });
      ph.appendChild(el("img", { src: opts.logo || "assets/img/logo-white.webp", alt: "", width: 818, height: 900 }));
      media.appendChild(ph);
    }
    if (playable(item)) {
      var play = el("span", { "class": "work-card__play", "aria-hidden": "true" });
      play.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>';
      media.appendChild(play);
    }
    addProtectionWatermark(media);

    var text = el("span", { "class": "work-card__text" });
    text.appendChild(el("span", { "class": "work-card__title" }, item.title));
    text.appendChild(el("span", { "class": "work-card__cat" }, item.category));
    btn.appendChild(media);
    btn.appendChild(text);
    btn.appendChild(el("span", { "class": "sr-only" }, ", " + f.noun + " in " + f.label + (playable(item) ? ". Play video" : ". Open project details")));
    li.appendChild(btn);
    return li;
  }

  /* ---------- Project player dialog ---------- */
  var dialog = $("#case");
  var current = { list: [], index: 0, trigger: null };

  function renderCase() {
    var p = current.list[current.index];
    if (!p) return;
    var f = MS.FORMATS[p.format] || MS.FORMATS.reel;
    var media = $("#case-media");
    media.innerHTML = "";
    media.setAttribute("data-format", p.format);
    if (p.image) {
      media.appendChild(el("img", { src: p.image, alt: p.alt || p.title, width: f.w, height: f.h }));
    } else if (p.embed) {
      media.appendChild(el("iframe", {
        src: p.embed, title: p.title, loading: "lazy",
        allow: "autoplay; fullscreen; picture-in-picture; encrypted-media",
        allowfullscreen: "", referrerpolicy: "strict-origin-when-cross-origin"
      }));
    } else if (p.src) {
      var v = el("video", { src: p.src, controls: "", controlslist: "nodownload noremoteplayback", playsinline: "", preload: "metadata", poster: p.tone || p.poster || null, width: f.w, height: f.h });
      v.disablePictureInPicture = true;
      v.disableRemotePlayback = true;
      media.appendChild(v);
      var tryPlay = v.play();
      if (tryPlay && tryPlay.catch) tryPlay.catch(function () {});
    } else if (p.poster) {
      media.appendChild(el("img", { src: p.tone || p.poster, alt: p.alt || "", width: f.w, height: f.h }));
    }
    if (media.childElementCount) addProtectionWatermark(media);
    $("#case-meta").textContent = (p.category ? p.category + ", " : "") + f.noun.toLowerCase() + " in " + f.label;
    $("#case-title").textContent = p.title;
    var summary = $("#case-summary");
    summary.textContent = p.summary || "";
    summary.hidden = !p.summary;

    var list = $("#case-deliverables");
    list.innerHTML = "";
    (p.deliverables || []).forEach(function (d) { list.appendChild(el("li", null, d)); });
    $("#case-deliverables-wrap").hidden = !(p.deliverables && p.deliverables.length);
    $("#case-role").textContent = p.role || "";
    $("#case-role-wrap").hidden = !p.role;

    var link = $("#case-link");
    link.parentElement.hidden = !p.link;
    if (p.link) { link.href = p.link; link.textContent = p.linkLabel || "View the post"; }

    var multi = current.list.length > 1;
    $$(".case__nav").forEach(function (b) { b.hidden = !multi; });
    var pos = $("#case-pos");
    if (pos) pos.textContent = multi ? (current.index + 1) + " of " + current.list.length : "";
  }

  function openCase(list, index, trigger) {
    if (!dialog) return;
    current = { list: list, index: index, trigger: trigger || null };
    cleaned = false;
    renderCase();
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    dialog.scrollTop = 0;
  }
  function step(d) {
    if (current.list.length < 2) return;
    current.index = (current.index + d + current.list.length) % current.list.length;
    renderCase();
  }
  var cleaned = true;
  function afterClose() {
    if (cleaned || dialog.open) return; // a late "close" event after reopening
    cleaned = true;
    $("#case-media").innerHTML = ""; // stops video and embeds
    var t = current.trigger;
    if (t && document.contains(t)) {
      t.focus();
      // and again after the browser's own focus restore, which can land on <body>
      setTimeout(function () { if (!dialog.open) t.focus(); }, 0);
    }
  }
  function closeCase() {
    if (!dialog) return;
    if (dialog.open) { if (dialog.close) dialog.close(); else dialog.removeAttribute("open"); }
    afterClose();
  }
  if (dialog) {
    $(".case__close", dialog).addEventListener("click", closeCase);
    var prev = $(".case__nav--prev", dialog), next = $(".case__nav--next", dialog);
    if (prev) prev.addEventListener("click", function () { step(-1); });
    if (next) next.addEventListener("click", function () { step(1); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) closeCase(); });
    dialog.addEventListener("keydown", function (e) {
      if (e.target.closest("input, textarea, video, iframe")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    });
    dialog.addEventListener("cancel", function (e) { e.preventDefault(); closeCase(); }); // Esc key
    dialog.addEventListener("close", afterClose);
  }

  /* ---------- Filters ---------- */
  function buildFilters(container, categories, onChange) {
    if (!container) return;
    container.innerHTML = "";
    if (categories.length < 2) { container.hidden = true; return; }
    container.hidden = false;
    ["All"].concat(categories).forEach(function (c, i) {
      var b = el("button", { type: "button", "class": "filter", "data-filter": i === 0 ? "all" : c, "aria-pressed": i === 0 ? "true" : "false" }, c);
      b.addEventListener("click", function () {
        $$(".filter", container).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        onChange(i === 0 ? "all" : c);
      });
      container.appendChild(b);
    });
  }

  var y = $("#year");
  if (y) y.textContent = new Date().getFullYear();

  window.MSUI = {
    $: $, $$: $$, el: el,
    trackSections: trackSections,
    applyContact: applyContact,
    applySeo: applySeo,
    contact: function () { return contact; },
    buildCard: buildCard,
    buildFilters: buildFilters,
    openCase: openCase,
    closeCase: closeCase
  };
  applyContact(null);
})();
