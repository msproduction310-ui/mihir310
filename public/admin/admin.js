/* MS Production — admin panel */
(function () {
  "use strict";

  var MS = window.MS;
  var api = window.AdminAPI;
  var MAX_BYTES = 5 * 1024 * 1024 * 1024;
  var MATTE = "#1a1a19", CHALK = "#ededE9";
  var TYPES = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
  var IMAGE_TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
  var SIZES = { reel: [540, 960], film: [1080, 608], post: [800, 800] };

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function show(id) { ["boot", "login", "denied", "broken", "app"].forEach(function (x) { $("#" + x).hidden = x !== id; }); }
  function mb(bytes) {
    if (bytes >= 1024 * 1048576) return (bytes / (1024 * 1048576)).toFixed(2) + " GB";
    return (bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0) + " MB";
  }
  function errMsg(e) { return (e && (e.message || e.error_description)) || String(e); }

  var toastTimer;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-on"); }, 3200);
  }

  var state = { videos: [], services: [], removedServices: [], settings: null, enquiries: [] };

  function categories() {
    var list = (state.settings && state.settings.categories && state.settings.categories.length) ? state.settings.categories.slice() : MS.DEFAULT_CATEGORIES.slice();
    state.videos.forEach(function (v) { if (v.category && list.indexOf(v.category) === -1) list.push(v.category); });
    return list;
  }
  function defaultCategory(fmt) {
    var cats = categories();
    var want = fmt === "film" ? "Brand films" : fmt === "post" ? "Photography" : "Reels";
    return cats.indexOf(want) !== -1 ? want : cats[0] || "Reels";
  }

  /* =========================================================
     Thumbnails: grab a frame, make halftone + greyscale versions
     ========================================================= */
  function probeVideo(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var v = document.createElement("video");
      var done = false;
      v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
      function finish(err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (err || !v.videoWidth) { URL.revokeObjectURL(url); reject(err || new Error("unreadable")); return; }
        var c = document.createElement("canvas");
        c.width = v.videoWidth; c.height = v.videoHeight;
        c.getContext("2d").drawImage(v, 0, 0);
        var duration = isFinite(v.duration) ? v.duration : null;
        URL.revokeObjectURL(url);
        resolve({ canvas: c, width: v.videoWidth, height: v.videoHeight, duration: duration });
      }
      var timer = setTimeout(function () { finish(v.videoWidth && v.readyState >= 2 ? null : new Error("timeout")); }, 15000);
      v.addEventListener("error", function () { finish(new Error("decode")); });
      v.addEventListener("loadeddata", function () {
        if (!v.videoWidth) { finish(new Error("no picture")); return; }
        if (isFinite(v.duration) && v.duration > 0.5) {
          v.addEventListener("seeked", function () { finish(); }, { once: true });
          v.currentTime = Math.min(1.5, v.duration * 0.15);
          setTimeout(function () { finish(); }, 3000); // some files never fire "seeked"
        } else {
          finish();
        }
      }, { once: true });
    });
  }

  function guessFormat(w, h) {
    var r = w / h;
    if (r < 0.8) return "reel";
    if (r > 1.25) return "film";
    return "post";
  }

  function canvasToBlob(canvas, quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (b) {
        if (b && b.type === "image/webp") { resolve({ blob: b, ext: "webp", type: "image/webp" }); return; }
        canvas.toBlob(function (j) { resolve({ blob: j, ext: "jpg", type: "image/jpeg" }); }, "image/jpeg", 0.85);
      }, "image/webp", quality);
    });
  }

  // Same look as tools/halftone.py: brightness -> dot size on a 45° grid.
  function makeThumbs(source, sw, sh, fmt) {
    var W = SIZES[fmt][0], H = SIZES[fmt][1];
    var base = document.createElement("canvas");
    base.width = W; base.height = H;
    var bx = base.getContext("2d");
    var s = Math.max(W / sw, H / sh);
    bx.drawImage(source, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    var img = bx.getImageData(0, 0, W, H);
    var d = img.data, n = W * H, grey = new Float32Array(n), hist = new Uint32Array(256), i;
    for (i = 0; i < n; i++) {
      var g = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
      grey[i] = g; hist[g | 0]++;
    }
    var lo = 0, hi = 255, acc = 0, cut = n * 0.01;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc > cut) { lo = i; break; } }
    acc = 0;
    for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc > cut) { hi = i; break; } }
    var span = Math.max(1, hi - lo);
    for (i = 0; i < n; i++) {
      var v = Math.max(0, Math.min(255, (grey[i] - lo) * 255 / span));
      grey[i] = v;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
    }
    bx.putImageData(img, 0, 0);

    var dots = document.createElement("canvas");
    dots.width = W; dots.height = H;
    var dx = dots.getContext("2d");
    dx.fillStyle = MATTE; dx.fillRect(0, 0, W, H);
    dx.fillStyle = CHALK;
    var cell = fmt === "reel" ? 8 : 9, rmax = cell * 0.72;
    var ca = Math.cos(Math.PI / 4), sa = Math.sin(Math.PI / 4);
    var diag = Math.ceil(Math.hypot(W, H) / cell) + 2, cx = W / 2, cy = H / 2;
    function sample(x, y) {
      var sum = 0, cnt = 0;
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        var px = Math.min(W - 1, Math.max(0, (x | 0) + ox * 2)), py = Math.min(H - 1, Math.max(0, (y | 0) + oy * 2));
        sum += grey[py * W + px]; cnt++;
      }
      return sum / cnt / 255;
    }
    for (var a = -diag; a < diag; a++) {
      for (var b = -diag; b < diag; b++) {
        var u = a * cell, w = b * cell;
        var x = cx + u * ca - w * sa, y = cy + u * sa + w * ca;
        if (x < -cell || y < -cell || x > W + cell || y > H + cell) continue;
        var r = rmax * Math.sqrt(sample(x, y));
        if (r < 0.6) continue;
        dx.beginPath(); dx.arc(x, y, r, 0, Math.PI * 2); dx.fill();
      }
    }
    return Promise.all([canvasToBlob(dots, 0.7), canvasToBlob(base, 0.8)]).then(function (r) {
      return { poster: r[0], tone: r[1] };
    });
  }

  function loadImage(src, cors) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      if (cors) im.crossOrigin = "anonymous";
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error("image failed")); };
      im.src = src;
    });
  }

  function uploadThumbs(id, thumbs) {
    var stamp = Date.now().toString(36);
    var p = "r2/posters/" + id + "-" + stamp + "." + thumbs.poster.ext;
    var t = "r2/tones/" + id + "-" + stamp + "." + thumbs.tone.ext;
    return api.upload(p, thumbs.poster.blob, thumbs.poster.type)
      .then(function () { return api.upload(t, thumbs.tone.blob, thumbs.tone.type); })
      .then(function () { return { poster_path: p, tone_path: t }; });
  }

  /* =========================================================
     Upload queue
     ========================================================= */
  var queue = [], busy = false;

  function queueItem(name, size) {
    var li = el("li", { "class": "a-qitem" });
    var top = el("div", { "class": "a-qitem__top" });
    top.appendChild(el("span", { "class": "a-qitem__name" }, name));
    if (size) top.appendChild(el("span", { "class": "a-muted" }, mb(size)));
    var bar = el("progress", { max: "100", value: "0", "aria-label": "Upload progress for " + name });
    var status = el("p", { "class": "a-qitem__status" }, "Waiting…");
    li.appendChild(top); li.appendChild(bar); li.appendChild(status);
    $("#queue").prepend(li);
    return {
      progress: function (p) { bar.value = Math.round(p * 100); },
      status: function (s) { status.textContent = s; },
      fail: function (s) { li.classList.add("is-error"); bar.hidden = true; status.textContent = s; },
      done: function (s) {
        li.classList.add("is-done"); bar.value = 100; status.textContent = s;
        setTimeout(function () { li.classList.add("is-leaving"); setTimeout(function () { li.remove(); }, 400); }, 4000);
      }
    };
  }

  function addFiles(files, kind) {
    Array.prototype.forEach.call(files, function (f) {
      var ext = (f.name.split(".").pop() || "").toLowerCase();
      var isImage = !!IMAGE_TYPES[ext] || /^image\/(jpeg|png|webp)$/.test(f.type);
      var type = kind === "auto" ? (isImage ? "image" : "video") : kind;
      queue.push({ file: f, type: type || "video", ui: queueItem(f.name, f.size) });
    });
    runQueue();
  }

  function runQueue() {
    if (busy || !queue.length) return;
    busy = true;
    var job = queue.shift();
    var upload = job.type === "image" ? uploadImage : uploadVideo;
    upload(job.file, job.ui).catch(function (e) { job.ui.fail(errMsg(e)); })
      .then(function () { busy = false; runQueue(); });
  }

  function prettyTitle(name) {
    var t = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Untitled video";
  }

  function uploadVideo(file, ui) {
    var ext = (file.name.split(".").pop() || "").toLowerCase();
    var type = TYPES[ext] || file.type;
    if (!type || !/^video\/(mp4|quicktime|webm)$/.test(type)) {
      return Promise.reject(new Error("Not added: use an MP4, MOV or WebM video file."));
    }
    if (file.size > MAX_BYTES) {
      return Promise.reject(new Error("Not added: this file is " + mb(file.size) + ". Cloudflare R2's single-upload limit is 5 GiB."));
    }
    ui.status("Reading video…");
    var id = api.uuid(), info, thumbs, uploaded = [];
    return probeVideo(file).catch(function () {
      throw new Error("Not added: this browser can't play the file, so most visitors couldn't either. Export it as MP4 (H.264) and try again.");
    }).then(function (p) {
      info = p;
      info.format = guessFormat(p.width, p.height);
      ui.status("Making thumbnail…");
      return makeThumbs(p.canvas, p.width, p.height, info.format);
    }).then(function (t) {
      thumbs = t;
      ui.status("Uploading… (keep this tab open)");
      var vpath = "r2/videos/" + id + "." + (ext === "m4v" ? "mp4" : ext);
      return api.upload(vpath, file, type, function (x) { ui.progress(x * 0.9); ui.status("Uploading… " + Math.round(x * 100) + "%"); })
        .then(function () { uploaded.push(vpath); info.video_path = vpath; });
    }).then(function () {
      ui.status("Saving…");
      return uploadThumbs(id, thumbs);
    }).then(function (paths) {
      uploaded.push(paths.poster_path, paths.tone_path);
      ui.progress(0.97);
      var minOrder = state.videos.reduce(function (m, v) { return Math.min(m, v.sort_order); }, 0);
      return api.createVideo({
        id: id, title: prettyTitle(file.name), category: defaultCategory(info.format), format: info.format,
        video_path: info.video_path, poster_path: paths.poster_path, tone_path: paths.tone_path,
        duration: info.duration, sort_order: minOrder - 1, published: true, featured: false
      });
    }).then(function (row) {
      state.videos.unshift(row);
      renderLibrary();
      var f = MS.FORMATS[row.format];
      ui.done("Added as " + f.noun.toLowerCase() + " (" + f.label + "). Click it in the library to add a title and details.");
    }).catch(function (e) {
      if (uploaded.length) api.removeFiles(uploaded);
      throw e;
    });
  }

  function uploadImage(file, ui) {
    var ext = (file.name.split(".").pop() || "").toLowerCase();
    var type = IMAGE_TYPES[ext] || file.type;
    if (!type || !/^image\/(jpeg|png|webp)$/.test(type)) {
      return Promise.reject(new Error("Not added: use a JPG, PNG or WebP image."));
    }
    if (file.size > MAX_BYTES) {
      return Promise.reject(new Error("Not added: this file is " + mb(file.size) + ". Cloudflare R2's single-upload limit is 5 GiB."));
    }
    if (!IMAGE_TYPES[ext]) ext = type === "image/jpeg" ? "jpg" : type === "image/png" ? "png" : "webp";

    var id = api.uuid();
    var imagePath = "r2/images/" + id + "." + (ext === "jpeg" ? "jpg" : ext);
    var uploaded = [];
    ui.status("Uploading image…");
    return api.upload(imagePath, file, type, function (x) {
      ui.progress(x);
      ui.status("Uploading image… " + Math.round(x * 100) + "%");
    }).then(function () {
      uploaded.push(imagePath);
      ui.status("Saving image…");
      var minOrder = state.videos.reduce(function (m, v) { return Math.min(m, v.sort_order); }, 0);
      return api.createVideo({
        id: id, title: prettyTitle(file.name), category: defaultCategory("post"), format: "post",
        image_path: imagePath, video_path: null, video_url: null, poster_path: null, tone_path: null,
        sort_order: minOrder - 1, published: true, featured: false
      });
    }).then(function (row) {
      state.videos.unshift(row);
      renderLibrary();
      ui.done("Image added to the portfolio. Click it in the library to edit the title and details.");
    }).catch(function (e) {
      if (uploaded.length) api.removeFiles(uploaded);
      throw e;
    });
  }

  /* ---------- Add by link ---------- */
  function addLink(raw) {
    var err = $("#link-error");
    err.textContent = "";
    var link = MS.parseLink(raw);
    if (!link) { err.textContent = "Enter the full link, starting with https://"; return Promise.resolve(); }
    var fmt = link.short ? "reel" : (link.type === "youtube" || link.type === "vimeo") ? "film" : "reel";
    var id = api.uuid();
    var ui = queueItem(link.url);
    ui.status("Adding link…");
    var thumbP = link.thumb
      ? loadImage(link.thumb, true).then(function (im) { return makeThumbs(im, im.naturalWidth, im.naturalHeight, fmt); })
        .then(function (t) { return uploadThumbs(id, t); }).catch(function () { return {}; })
      : Promise.resolve({});
    return thumbP.then(function (paths) {
      var minOrder = state.videos.reduce(function (m, v) { return Math.min(m, v.sort_order); }, 0);
      return api.createVideo({
        id: id, title: "New video", category: defaultCategory(fmt), format: fmt, video_url: link.url,
        poster_path: paths.poster_path || null, tone_path: paths.tone_path || null,
        sort_order: minOrder - 1, published: true, featured: false
      });
    }).then(function (row) {
      state.videos.unshift(row);
      renderLibrary();
      $("#link-url").value = "";
      ui.done("Link added. Give it a title.");
      openEditor(row.id);
    }).catch(function (e) { ui.fail(errMsg(e)); });
  }

  /* =========================================================
     Library
     ========================================================= */
  function thumbUrl(v) {
    if (v.poster_path) return api.publicUrl(v.poster_path);
    if (v.image_path) return api.publicUrl(v.image_path);
    var l = v.video_url && MS.parseLink(v.video_url);
    return l && l.thumb ? l.thumb : null;
  }

  function renderLibrary() {
    var lib = $("#library");
    lib.innerHTML = "";
    $("#lib-empty").hidden = state.videos.length > 0;
    $("#lib-hint").hidden = state.videos.length < 2;
    $("#count-videos").textContent = state.videos.length ? String(state.videos.length) : "";
    state.videos.forEach(function (v, i) {
      var f = MS.FORMATS[v.format] || MS.FORMATS.reel;
      var li = el("li", { "class": "a-card" + (v.published ? "" : " is-hidden"), draggable: "true", "data-id": v.id });
      var media = el("div", { "class": "a-card__media" });
      var src = thumbUrl(v);
      if (src) media.appendChild(el("img", { src: src, alt: "", loading: "lazy" }));
      else media.appendChild(el("span", { "class": "a-card__noimg" }, v.image_path ? "Image" : v.video_url ? "Link" : "No thumbnail"));
      var badges = el("div", { "class": "a-card__badges" });
      badges.appendChild(el("span", null, f.label));
      if (v.image_path) badges.appendChild(el("span", null, "Image"));
      if (v.featured) badges.appendChild(el("span", { "class": "is-strong" }, "Home"));
      if (!v.published) badges.appendChild(el("span", { "class": "is-warn" }, "Hidden"));
      media.appendChild(badges);
      li.appendChild(media);

      var body = el("div", { "class": "a-card__body" });
      body.appendChild(el("p", { "class": "a-card__title" }, v.title));
      body.appendChild(el("p", { "class": "a-muted a-small" }, v.category + (v.video_url ? ", link" : v.image_path ? ", image" : "")));
      li.appendChild(body);

      var tools = el("div", { "class": "a-card__tools" });
      var edit = el("button", { type: "button", "class": "btn btn--line btn--sm", "data-act": "edit" }, "Edit");
      edit.setAttribute("aria-label", "Edit " + v.title);
      var up = el("button", { type: "button", "class": "a-icon", "data-act": "up", "aria-label": "Move " + v.title + " earlier" }, "↑");
      var down = el("button", { type: "button", "class": "a-icon", "data-act": "down", "aria-label": "Move " + v.title + " later" }, "↓");
      if (i === 0) up.disabled = true;
      if (i === state.videos.length - 1) down.disabled = true;
      tools.appendChild(edit); tools.appendChild(up); tools.appendChild(down);
      li.appendChild(tools);
      lib.appendChild(li);
    });
  }

  function saveOrder(focusId, focusAct) {
    renderLibrary();
    if (focusId) {
      var b = $('.a-card[data-id="' + focusId + '"] [data-act="' + focusAct + '"]');
      if (b && !b.disabled) b.focus();
      else { b = $('.a-card[data-id="' + focusId + '"] [data-act="edit"]'); if (b) b.focus(); }
    }
    var ids = state.videos.map(function (v) { return v.id; });
    state.videos.forEach(function (v, i) { v.sort_order = i; });
    api.reorder(ids).then(function () { toast("Order saved"); }, function (e) { toast(errMsg(e)); });
  }

  function initLibrary() {
    var lib = $("#library");
    lib.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-act]");
      if (!btn) return;
      var id = btn.closest(".a-card").getAttribute("data-id");
      var idx = state.videos.findIndex(function (v) { return v.id === id; });
      var act = btn.getAttribute("data-act");
      if (act === "edit") { openEditor(id); return; }
      var to = act === "up" ? idx - 1 : idx + 1;
      if (to < 0 || to >= state.videos.length) return;
      var moved = state.videos.splice(idx, 1)[0];
      state.videos.splice(to, 0, moved);
      saveOrder(id, act);
    });

    var dragId = null;
    lib.addEventListener("dragstart", function (e) {
      var card = e.target.closest(".a-card");
      if (!card) return;
      dragId = card.getAttribute("data-id");
      card.classList.add("is-dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/x-ms-card", dragId);
    });
    lib.addEventListener("dragend", function () {
      dragId = null;
      $$(".a-card", lib).forEach(function (c) { c.classList.remove("is-dragging", "drop-before", "drop-after"); });
    });
    lib.addEventListener("dragover", function (e) {
      if (!dragId) return;
      var card = e.target.closest(".a-card");
      e.preventDefault();
      $$(".a-card", lib).forEach(function (c) { c.classList.remove("drop-before", "drop-after"); });
      if (!card || card.getAttribute("data-id") === dragId) return;
      var r = card.getBoundingClientRect();
      card.classList.add(e.clientX < r.left + r.width / 2 ? "drop-before" : "drop-after");
    });
    lib.addEventListener("drop", function (e) {
      if (!dragId) return;
      e.preventDefault();
      e.stopPropagation();
      var card = e.target.closest(".a-card");
      if (!card || card.getAttribute("data-id") === dragId) return;
      var before = card.classList.contains("drop-before");
      var from = state.videos.findIndex(function (v) { return v.id === dragId; });
      var moved = state.videos.splice(from, 1)[0];
      var to = state.videos.findIndex(function (v) { return v.id === card.getAttribute("data-id"); });
      state.videos.splice(before ? to : to + 1, 0, moved);
      saveOrder();
    });
  }

  /* ---------- Files dropped anywhere ---------- */
  function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], "Files") !== -1; }
  function initDrop() {
    var depths = { dropzone: 0, "image-dropzone": 0 };
    function getZone(target) { return target instanceof Element ? target.closest("#dropzone, #image-dropzone") : null; }
    window.addEventListener("dragover", function (e) { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener("dragenter", function (e) {
      if (!hasFiles(e) || $("#panel-videos").hidden) return;
      var zone = getZone(e.target);
      if (!zone) return;
      depths[zone.id]++;
      zone.classList.add("is-over");
    });
    window.addEventListener("dragleave", function (e) {
      if (!hasFiles(e)) return;
      var zone = getZone(e.target);
      if (!zone) return;
      depths[zone.id] = Math.max(0, depths[zone.id] - 1);
      if (!depths[zone.id]) zone.classList.remove("is-over");
    });
    window.addEventListener("drop", function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault(); // never let the browser open the file and lose the admin
      depths.dropzone = 0; depths["image-dropzone"] = 0;
      $("#dropzone").classList.remove("is-over");
      $("#image-dropzone").classList.remove("is-over");
      if ($("#app").hidden || $("#editor").open) return;
      if ($("#panel-videos").hidden) { toast("Open the Videos section to upload."); return; }
      addFiles(e.dataTransfer.files, "auto");
    });
    $("#file-input").addEventListener("change", function (e) { addFiles(e.target.files, "video"); e.target.value = ""; });
    $("#image-input").addEventListener("change", function (e) { addFiles(e.target.files, "image"); e.target.value = ""; });
    $("#link-form").addEventListener("submit", function (e) { e.preventDefault(); addLink($("#link-url").value); });
  }

  /* =========================================================
     Editor
     ========================================================= */
  var editing = null;

  function setThumbPreview(v) {
    var box = $("#ed-thumb");
    box.innerHTML = "";
    var src = thumbUrl(v);
    if (src) box.appendChild(el("img", { src: src, alt: "Current thumbnail" }));
    else box.appendChild(el("span", { "class": "a-card__noimg" }, "No thumbnail yet"));
    box.style.aspectRatio = { reel: "9 / 16", film: "16 / 9", post: "1 / 1" }[v.format] || "9 / 16";
  }

  function openEditor(id) {
    var v = state.videos.filter(function (x) { return x.id === id; })[0];
    if (!v) return;
    editing = v;
    $("#ed-error").textContent = "";
    $("#ed-thumb-status").textContent = "";
    $("#ed-name").value = v.title;
    var sel = $("#ed-category");
    sel.innerHTML = "";
    categories().forEach(function (c) { sel.appendChild(el("option", { value: c }, c)); });
    sel.value = v.category;
    $("#ed-format").value = v.format;
    $("#ed-url-field").hidden = !v.video_url;
    $("#ed-url").value = v.video_url || "";
    $("#ed-summary").value = v.summary || "";
    $("#ed-deliverables").value = (v.deliverables || []).join("\n");
    $("#ed-role").value = v.role || "";
    $("#ed-published").checked = !!v.published;
    $("#ed-featured").checked = !!v.featured;
    setThumbPreview(v);

    var video = $("#ed-video");
    if (v.video_path) {
      video.hidden = false;
      video.src = api.publicUrl(v.video_path);
      $("#ed-frame").hidden = false;
      $("#ed-source").textContent = "Uploaded file" + (v.duration ? ", " + Math.round(v.duration) + " seconds" : "") + ". Pause on a moment you like to use it as the thumbnail.";
    } else {
      video.hidden = true;
      video.removeAttribute("src"); video.load();
      $("#ed-frame").hidden = true;
      $("#ed-source").textContent = v.image_path ? "Uploaded image. It appears as a still in the portfolio." : v.video_url ? "Plays from the link below." : "";
    }
    $("#editor").showModal();
    $("#ed-name").focus();
  }

  function refocusCard() {
    var card = editing && $('.a-card[data-id="' + editing.id + '"] [data-act="edit"]');
    if (card) { card.focus(); setTimeout(function () { card.focus(); }, 0); }
  }
  function closeEditor() {
    var video = $("#ed-video");
    video.pause();
    video.removeAttribute("src"); video.load();
    if ($("#editor").open) $("#editor").close();
    refocusCard();
  }

  function replaceThumb(source, w, h) {
    var v = editing;
    var status = $("#ed-thumb-status");
    var oldFiles = [v.poster_path, v.tone_path];
    status.textContent = "Making thumbnail…";
    return makeThumbs(source, w, h, $("#ed-format").value)
      .then(function (t) { status.textContent = "Uploading thumbnail…"; return uploadThumbs(v.id, t); })
      .then(function (paths) { return api.updateVideo(v.id, paths); })
      .then(function (row) {
        Object.assign(v, row);
        api.removeFiles(oldFiles);
        setThumbPreview(v);
        renderLibrary();
        status.textContent = "Thumbnail updated.";
      })
      .catch(function (e) { status.textContent = "Thumbnail not changed: " + errMsg(e); });
  }

  function initEditor() {
    var dlg = $("#editor");
    $("#ed-close").addEventListener("click", closeEditor);
    $("#ed-cancel").addEventListener("click", closeEditor);
    dlg.addEventListener("cancel", function (e) { e.preventDefault(); closeEditor(); });
    dlg.addEventListener("close", function () {
      var video = $("#ed-video"); video.pause();
      refocusCard();
    });

    $("#ed-frame").addEventListener("click", function () {
      var video = $("#ed-video");
      if (!video.videoWidth) { $("#ed-thumb-status").textContent = "Play the video for a moment first, then pause on the frame you want."; return; }
      try {
        var c = document.createElement("canvas");
        c.width = video.videoWidth; c.height = video.videoHeight;
        c.getContext("2d").drawImage(video, 0, 0);
        c.getContext("2d").getImageData(0, 0, 1, 1);
        replaceThumb(c, c.width, c.height);
      } catch (e) {
        $("#ed-thumb-status").textContent = "This frame can't be read by the browser. Upload a thumbnail image instead.";
      }
    });
    $("#ed-image").addEventListener("change", function (e) {
      var file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      var url = URL.createObjectURL(file);
      loadImage(url).then(function (im) { return replaceThumb(im, im.naturalWidth, im.naturalHeight); })
        .catch(function () { $("#ed-thumb-status").textContent = "That image couldn't be opened. Try a JPG or PNG."; })
        .then(function () { URL.revokeObjectURL(url); });
    });

    $("#editor-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = editing;
      var err = $("#ed-error");
      err.textContent = "";
      var title = $("#ed-name").value.trim();
      if (!title) { err.textContent = "Enter a title."; $("#ed-name").focus(); return; }
      var patch = {
        title: title,
        category: $("#ed-category").value,
        format: $("#ed-format").value,
        summary: $("#ed-summary").value.trim(),
        deliverables: $("#ed-deliverables").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean),
        role: $("#ed-role").value.trim(),
        published: $("#ed-published").checked,
        featured: $("#ed-featured").checked
      };
      if (v.video_url) {
        var link = MS.parseLink($("#ed-url").value);
        if (!link) { err.textContent = "Enter the full video link, starting with https://"; $("#ed-url").focus(); return; }
        patch.video_url = link.url;
      }
      var btn = $("#ed-save");
      btn.disabled = true;
      api.updateVideo(v.id, patch).then(function (row) {
        Object.assign(v, row);
        renderLibrary();
        closeEditor();
        toast("Saved “" + v.title + "”");
      }).catch(function (e2) { err.textContent = errMsg(e2); })
        .then(function () { btn.disabled = false; });
    });

    $("#ed-delete").addEventListener("click", function () {
      var v = editing;
      if (!window.confirm("Delete “" + v.title + "”?\n\nIt will disappear from the website" + (v.video_path || v.image_path ? " and the media file will be removed" : "") + ". This can't be undone.")) return;
      api.deleteVideo(v).then(function () {
        state.videos = state.videos.filter(function (x) { return x.id !== v.id; });
        editing = null;
        closeEditor();
        renderLibrary();
        toast("Deleted “" + v.title + "”");
      }).catch(function (e) { $("#ed-error").textContent = errMsg(e); });
    });
  }

  /* =========================================================
     Services
     ========================================================= */
  function renderServices() {
    var list = $("#services-list");
    list.innerHTML = "";
    state.services.forEach(function (s, i) {
      var li = el("li", { "class": "a-service", "data-i": i });
      var n = i + 1;
      li.innerHTML =
        '<div class="field"><label for="s-title-' + n + '">Name</label><input id="s-title-' + n + '" data-f="title" maxlength="80"></div>' +
        '<div class="field"><label for="s-desc-' + n + '">Description</label><textarea id="s-desc-' + n + '" data-f="description" rows="2" maxlength="300"></textarea></div>' +
        '<div class="field"><label for="s-tags-' + n + '">Examples line <span class="optional">(optional)</span></label><input id="s-tags-' + n + '" data-f="tags" maxlength="120"></div>' +
        '<div class="a-service__tools">' +
        '<button type="button" class="a-icon" data-act="up" aria-label="Move service ' + n + ' up">↑</button>' +
        '<button type="button" class="a-icon" data-act="down" aria-label="Move service ' + n + ' down">↓</button>' +
        '<button type="button" class="btn btn--line btn--sm a-danger" data-act="remove">Remove</button></div>';
      $("[data-f=title]", li).value = s.title || "";
      $("[data-f=description]", li).value = s.description || "";
      $("[data-f=tags]", li).value = s.tags || "";
      if (i === 0) $("[data-act=up]", li).disabled = true;
      if (i === state.services.length - 1) $("[data-act=down]", li).disabled = true;
      list.appendChild(li);
    });
  }
  function readServices() {
    $$(".a-service").forEach(function (li) {
      var s = state.services[Number(li.getAttribute("data-i"))];
      ["title", "description", "tags"].forEach(function (f) { s[f] = $("[data-f=" + f + "]", li).value.trim(); });
    });
  }
  function initServices() {
    var status = $("#services-status");
    $("#services-list").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-act]");
      if (!b) return;
      readServices();
      var i = Number(b.closest(".a-service").getAttribute("data-i"));
      var act = b.getAttribute("data-act");
      if (act === "remove") {
        var s = state.services.splice(i, 1)[0];
        if (s.id) state.removedServices.push(s.id);
        status.textContent = "Removed. Save to update the website.";
      } else {
        var to = act === "up" ? i - 1 : i + 1;
        var m = state.services.splice(i, 1)[0];
        state.services.splice(to, 0, m);
      }
      renderServices();
      var target = act === "remove" ? $("#service-add") : $('.a-service[data-i="' + (act === "up" ? i - 1 : i + 1) + '"] [data-act="' + act + '"]');
      if (target && !target.disabled) target.focus();
    });
    $("#service-add").addEventListener("click", function () {
      readServices();
      state.services.push({ title: "", description: "", tags: "" });
      renderServices();
      $(".a-service:last-child input").focus();
    });
    $("#services-save").addEventListener("click", function () {
      readServices();
      var blank = state.services.findIndex(function (s) { return !s.title; });
      if (blank !== -1) { status.textContent = "Give service " + (blank + 1) + " a name, or remove it."; $('.a-service[data-i="' + blank + '"] input').focus(); return; }
      status.textContent = "Saving…";
      api.saveServices(state.services, state.removedServices).then(function (saved) {
        state.services = saved; state.removedServices = [];
        renderServices();
        status.textContent = "Saved. The website now shows these services.";
      }).catch(function (e) { status.textContent = errMsg(e); });
    });
  }

  /* =========================================================
     Site content
     ========================================================= */
  function getPath(o, path) { return path.split(".").reduce(function (a, k) { return a && a[k]; }, o); }
  function setPath(o, path, v) {
    var keys = path.split("."), last = keys.pop();
    var t = keys.reduce(function (a, k) { a[k] = a[k] || {}; return a[k]; }, o);
    t[last] = v;
  }
  function renderContent() {
    $$("#content-form [data-key]").forEach(function (f) { f.value = getPath(state.settings, f.getAttribute("data-key")) || ""; });
    $("#c-categories").value = (state.settings.categories || []).join("\n");
  }
  function initContent() {
    $("#content-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var status = $("#content-status");
      var data = JSON.parse(JSON.stringify(state.settings));
      var bad = null;
      $$("#content-form [data-key]").forEach(function (f) {
        var v = f.value.trim();
        if (f.type === "url" && v && !/^https:\/\//i.test(v) && !bad) bad = f;
        if (f.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && !bad) bad = f;
        setPath(data, f.getAttribute("data-key"), v);
      });
      if (bad) {
        status.textContent = bad.type === "email" ? "Check the email address." : "Links must start with https://";
        bad.focus();
        return;
      }
      data.categories = $("#c-categories").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      if (!data.categories.length) data.categories = MS.DEFAULT_CATEGORIES.slice();
      status.textContent = "Saving…";
      api.saveSettings(data).then(function (saved) {
        state.settings = Object.assign({}, data, saved || {});
        renderContent();
        status.textContent = "Saved. Refresh the website to see the changes.";
      }).catch(function (err) { status.textContent = errMsg(err); });
    });
  }

  /* =========================================================
     Enquiries
     ========================================================= */
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); }
    catch (e) { return iso; }
  }
  function renderInbox() {
    var list = $("#inbox");
    list.innerHTML = "";
    $("#inbox-empty").hidden = state.enquiries.length > 0;
    var unread = state.enquiries.filter(function (q) { return !q.is_read; }).length;
    var badge = $("#count-unread");
    badge.hidden = !unread;
    badge.textContent = unread ? unread + " new" : "";
    state.enquiries.forEach(function (q) {
      var li = el("li", { "class": "a-enq" + (q.is_read ? "" : " is-unread"), "data-id": q.id });
      var det = el("details");
      var sum = el("summary");
      sum.appendChild(el("span", { "class": "a-enq__who" }, q.name + (q.brand ? ", " + q.brand : "")));
      sum.appendChild(el("span", { "class": "a-enq__svc a-muted" }, q.service));
      sum.appendChild(el("span", { "class": "a-enq__date a-muted" }, fmtDate(q.created_at)));
      if (!q.is_read) sum.appendChild(el("span", { "class": "a-enq__new" }, "New"));
      det.appendChild(sum);
      var body = el("div", { "class": "a-enq__body" });
      var meta = el("dl", { "class": "a-enq__meta" });
      [["Email", q.email], ["Brand", q.brand || "Not given"], ["Needs", q.service], ["Start", q.timeline]].forEach(function (p) {
        var d = el("div"); d.appendChild(el("dt", null, p[0])); d.appendChild(el("dd", null, p[1])); meta.appendChild(d);
      });
      body.appendChild(meta);
      body.appendChild(el("p", { "class": "a-enq__msg" }, q.message));
      var tools = el("div", { "class": "a-actions" });
      var reply = el("a", { "class": "btn btn--solid btn--sm", href: "mailto:" + encodeURIComponent(q.email).replace(/%40/g, "@") + "?subject=" + encodeURIComponent("Re: your enquiry to MS Production") }, "Reply by email");
      var toggle = el("button", { type: "button", "class": "btn btn--line btn--sm", "data-act": "read" }, q.is_read ? "Mark as unread" : "Mark as read");
      var del = el("button", { type: "button", "class": "btn btn--line btn--sm a-danger", "data-act": "delete" }, "Delete");
      tools.appendChild(reply); tools.appendChild(toggle); tools.appendChild(del);
      body.appendChild(tools);
      det.appendChild(body);
      li.appendChild(det);
      det.addEventListener("toggle", function () { if (det.open && !q.is_read) setRead(q, true); });
      list.appendChild(li);
    });
  }
  function setRead(q, val) {
    api.updateEnquiry(q.id, { is_read: val }).then(function (row) {
      Object.assign(q, row);
      var open = $('.a-enq[data-id="' + q.id + '"] details');
      var wasOpen = open && open.open;
      renderInbox();
      if (wasOpen) $('.a-enq[data-id="' + q.id + '"] details').open = true;
    }).catch(function (e) { toast(errMsg(e)); });
  }
  function initInbox() {
    $("#inbox").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-act]");
      if (!b) return;
      var id = b.closest(".a-enq").getAttribute("data-id");
      var q = state.enquiries.filter(function (x) { return x.id === id; })[0];
      if (b.getAttribute("data-act") === "read") { setRead(q, !q.is_read); return; }
      if (!window.confirm("Delete the enquiry from " + q.name + "? This can't be undone.")) return;
      api.deleteEnquiry(id).then(function () {
        state.enquiries = state.enquiries.filter(function (x) { return x.id !== id; });
        renderInbox();
        toast("Enquiry deleted");
      }).catch(function (err) { toast(errMsg(err)); });
    });
  }

  /* =========================================================
     Navigation + boot
     ========================================================= */
  function openPanel(name) {
    $$(".a-nav__btn").forEach(function (b) {
      if (b.getAttribute("data-panel") === name) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    $$(".a-panel").forEach(function (p) { p.hidden = p.id !== "panel-" + name; });
    if (history.replaceState) history.replaceState(null, "", "#" + name);
  }

  function loadAll() {
    return Promise.all([api.listVideos(), api.listServices(), api.getSettings(), api.listEnquiries()]).then(function (r) {
      state.videos = r[0]; state.services = r[1]; state.settings = r[2]; state.enquiries = r[3];
      renderLibrary(); renderServices(); renderContent(); renderInbox();
    });
  }

  function enterApp() {
    return api.isAdmin().then(function (ok) {
      if (!ok) { $("#denied-email").textContent = api.userEmail(); show("denied"); return; }
      $("#user-email").textContent = api.userEmail();
      $("#demo-banner").hidden = api.mode !== "demo";
      $("#signout").hidden = api.mode === "demo";
      return loadAll().then(function () {
        show("app");
        var start = (location.hash || "").slice(1);
        openPanel(["videos", "services", "content", "enquiries"].indexOf(start) !== -1 ? start : "videos");
      });
    });
  }

  function signOut() { api.signOut().then(function () { location.reload(); }); }

  function boot() {
    $$(".a-nav__btn").forEach(function (b) { b.addEventListener("click", function () { openPanel(b.getAttribute("data-panel")); }); });
    $("#signout").addEventListener("click", signOut);
    $("#denied-signout").addEventListener("click", signOut);
    initDrop(); initLibrary(); initEditor(); initServices(); initContent(); initInbox();

    $("#login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("#login-error");
      var email = $("#l-email").value.trim(), pass = $("#l-pass").value;
      if (!email || !pass) { err.textContent = "Enter your email and password."; return; }
      err.textContent = "";
      var btn = $("button[type=submit]", e.target);
      btn.disabled = true;
      api.signIn(email, pass).then(enterApp).catch(function (x) {
        var m = errMsg(x);
        err.textContent = /invalid/i.test(m) ? "That email and password don't match. Try again."
          : /fetch|network|abort/i.test(m) ? "Can't reach the database. Check your internet connection, and that the Supabase project isn't paused."
          : m;
      }).then(function () { btn.disabled = false; });
    });

    api.init().then(function (session) {
      if (!session) { show("login"); $("#l-email").focus(); return; }
      return enterApp();
    }).catch(function (e) {
      $("#broken-msg").textContent = "Error: " + errMsg(e) + ". Check the URL and key in assets/js/supabase-config.js, and that your Supabase project isn't paused.";
      show("broken");
    });
  }

  window.MSAdmin = { makeThumbs: makeThumbs, probeVideo: probeVideo, addFiles: addFiles, state: state };
  boot();
})();

