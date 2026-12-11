/* =========================================================
   MS Production — content layer shared by every public page.

   Three states:
     demo     Supabase not configured  -> sample projects from projects.js
     live     Supabase configured, reachable -> real content
     offline  Supabase configured, unreachable -> empty states, never samples
   ========================================================= */
(function () {
  "use strict";

  var CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js";
  var BUCKET = "ms-media";
  var TIMEOUT_MS = 7000;

  var cfg = window.SUPABASE_CONFIG || {};
  var url = String(cfg.url || "").replace(/\/+$/, "");
  var key = String(cfg.publishableKey || cfg.anonKey || "");
  var mediaBaseUrl = String(cfg.mediaBaseUrl || "");
  while (mediaBaseUrl.endsWith("/")) mediaBaseUrl = mediaBaseUrl.slice(0, -1);

  // Refuse secret keys: they would give every visitor full control.
  function looksSecret(k) {
    if (/^sb_secret_/i.test(k)) return true;
    var parts = k.split(".");
    if (parts.length === 3) {
      try {
        var payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
        return payload.role === "service_role";
      } catch (e) { return false; }
    }
    return false;
  }
  var secretKey = key && looksSecret(key);
  if (secretKey) {
    console.error("supabase-config.js holds a SECRET key. It has been ignored. Use the publishable (anon) key and rotate the secret one in Supabase.");
  }
  var configured = !!(url && key && !secretKey);
  if (configured || secretKey) document.documentElement.classList.add("ms-live");

  var FORMATS = {
    reel: { label: "9:16", noun: "Reel", w: 540, h: 960 },
    film: { label: "16:9", noun: "Film", w: 1080, h: 608 },
    post: { label: "1:1", noun: "Post", w: 800, h: 800 }
  };
  var DEFAULT_CATEGORIES = ["Reels", "Brand films", "Photography", "Campaigns"];

  /* ---------- Supabase client ---------- */
  function timedFetch(input, init) {
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS);
    init = init || {};
    if (init.signal) init.signal.addEventListener("abort", function () { ctrl.abort(); });
    init.signal = ctrl.signal;
    return fetch(input, init).finally(function () { clearTimeout(t); });
  }

  var clientPromise = null;
  function loadLib() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = CDN;
      s.async = true;
      var t = setTimeout(function () { reject(new Error("Supabase library timed out")); }, TIMEOUT_MS);
      s.onload = function () { clearTimeout(t); resolve(); };
      s.onerror = function () { clearTimeout(t); reject(new Error("Supabase library failed to load")); };
      document.head.appendChild(s);
    });
  }
  function getClient(options) {
    if (!configured) return Promise.resolve(null);
    if (!clientPromise) {
      clientPromise = loadLib().then(function () {
        return window.supabase.createClient(url, key, Object.assign({
          global: { fetch: timedFetch },
          auth: { persistSession: false, autoRefreshToken: false }
        }, options || {}));
      });
    }
    return clientPromise;
  }

  function publicUrl(path) {
    if (!path) return null;
    if (/^(https?:|blob:|data:)/.test(path)) return path;
    var encoded = path.split("/").map(encodeURIComponent).join("/");
    if (mediaBaseUrl && path.indexOf("r2/") === 0) return mediaBaseUrl + "/" + encoded;
    return url + "/storage/v1/object/public/" + BUCKET + "/" + encoded;
  }

  /* ---------- Video links ---------- */
  // Only known providers become iframes, built from a validated id.
  function parseLink(raw) {
    var u;
    try { u = new URL(String(raw || "").trim()); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    var host = u.hostname.replace(/^www\.|^m\./, "");
    var id, m;
    var safe = /^[A-Za-z0-9_-]{4,64}$/;

    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (/(^|\.)youtube\.com$/.test(host)) {
      if (u.searchParams.get("v")) id = u.searchParams.get("v");
      else if ((m = u.pathname.match(/^\/(shorts|embed|live)\/([^/?#]+)/))) id = m[2];
    }
    if (id && safe.test(id)) {
      return {
        type: "youtube", id: id, url: u.href,
        short: /\/shorts\//.test(u.pathname),
        embed: "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&playsinline=1",
        thumb: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
        label: "Watch on YouTube"
      };
    }
    if (/(^|\.)vimeo\.com$/.test(host) && (m = u.pathname.match(/\/(\d{5,12})(?:\/|$)/))) {
      return { type: "vimeo", id: m[1], url: u.href, embed: "https://player.vimeo.com/video/" + m[1] + "?autoplay=1", label: "Watch on Vimeo" };
    }
    if (/(^|\.)instagram\.com$/.test(host) && (m = u.pathname.match(/^\/(p|reel|reels|tv)\/([A-Za-z0-9_-]{4,64})/))) {
      var kind = m[1] === "p" ? "p" : "reel";
      return { type: "instagram", id: m[2], url: u.href, short: kind === "reel", embed: "https://www.instagram.com/" + kind + "/" + m[2] + "/embed", label: "Watch on Instagram" };
    }
    if (/\.(mp4|webm|mov|m4v)$/i.test(u.pathname)) {
      return { type: "file", url: u.href, label: "Open video" };
    }
    return { type: "link", url: u.href, label: "Open link" };
  }

  /* ---------- Normalise to one item shape ---------- */
  function fromRow(r) {
    var link = r.video_url ? parseLink(r.video_url) : null;
    var image = publicUrl(r.image_path);
    var poster = publicUrl(r.poster_path) || image || (link && link.thumb) || null;
    return {
      id: r.id,
      title: r.title || "Untitled",
      category: r.category || "",
      format: FORMATS[r.format] ? r.format : "reel",
      poster: poster,
      image: image,
      tone: publicUrl(r.tone_path),
      src: r.video_path ? publicUrl(r.video_path) : (link && link.type === "file" ? link.url : null),
      embed: link && link.embed ? link.embed : null,
      link: link && link.type !== "file" ? link.url : null,
      linkLabel: link ? link.label : "",
      alt: r.title || "",
      summary: r.summary || "",
      deliverables: r.deliverables || [],
      role: r.role || "",
      featured: !!r.featured
    };
  }
  function fromSample(p, i) {
    var link = p.link ? parseLink(p.link) : null;
    return {
      id: "sample-" + i,
      title: p.title, category: p.category,
      format: FORMATS[p.format] ? p.format : "reel",
      poster: p.image, tone: p.tone || null,
      src: p.video || null, embed: p.embed || null,
      link: p.link || null, linkLabel: p.linkLabel || (link && link.label) || "View the post",
      alt: p.alt || "", summary: p.summary || "",
      deliverables: p.deliverables || [], role: p.role || "",
      featured: true, sample: true
    };
  }

  /* ---------- Public API ---------- */
  var contentPromise = null;
  function getContent() {
    if (contentPromise) return contentPromise;
    if (!configured && secretKey) {
      contentPromise = Promise.resolve({ mode: "offline", videos: [], services: null, settings: null });
      return contentPromise;
    }
    if (!configured) {
      contentPromise = Promise.resolve({
        mode: "demo",
        videos: (window.PROJECTS || []).map(fromSample),
        services: null,
        settings: null
      });
      return contentPromise;
    }
    contentPromise = getClient().then(function (c) {
      return Promise.all([
        c.from("ms_videos").select("*").eq("published", true).order("sort_order", { ascending: true }).order("created_at", { ascending: false }),
        c.from("ms_services").select("title,description,tags,sort_order").order("sort_order", { ascending: true }),
        c.from("ms_settings").select("data").eq("id", 1).maybeSingle()
      ]);
    }).then(function (res) {
      res.forEach(function (r) { if (r.error) throw r.error; });
      return {
        mode: "live",
        videos: (res[0].data || []).map(fromRow),
        services: res[1].data || [],
        settings: (res[2].data && res[2].data.data) || {}
      };
    }).catch(function (err) {
      console.warn("Live content unavailable:", err && err.message ? err.message : err);
      return { mode: "offline", videos: [], services: null, settings: null };
    });
    return contentPromise;
  }

  // Resolves true when stored, rejects when it could not be stored.
  function sendEnquiry(data) {
    return getClient().then(function (c) {
      if (!c) throw new Error("not configured");
      // No .select(): visitors may insert but not read enquiries.
      return c.from("ms_enquiries").insert({
        name: data.name, email: data.email, brand: data.brand || "",
        service: data.service || "", timeline: data.timeline || "", message: data.message
      });
    }).then(function (r) {
      if (r.error) throw r.error;
      return true;
    });
  }

  function categoriesFor(settings, items) {
    var list = (settings && Array.isArray(settings.categories) && settings.categories.length) ? settings.categories.slice() : DEFAULT_CATEGORIES.slice();
    items.forEach(function (it) { if (it.category && list.indexOf(it.category) === -1) list.push(it.category); });
    return list.filter(function (c) { return items.some(function (it) { return it.category === c; }); });
  }

  window.MS = {
    configured: configured,
    secretKey: !!secretKey,
    FORMATS: FORMATS,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    BUCKET: BUCKET,
    url: url,
    key: configured ? key : "",
    loadLib: loadLib,
    getClient: getClient,
    getContent: getContent,
    sendEnquiry: sendEnquiry,
    parseLink: parseLink,
    publicUrl: publicUrl,
    fromRow: fromRow,
    categoriesFor: categoriesFor,
    looksSecret: looksSecret
  };
})();

