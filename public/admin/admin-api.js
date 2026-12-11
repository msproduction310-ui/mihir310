/* =========================================================
   Admin data layer. One interface, two backends:
     live  Supabase (when supabase-config.js is filled in)
     demo  in-memory copy of the samples; nothing is saved
   Every write checks that a row actually changed, because row
   level security turns a blocked write into "0 rows", not an error.
   ========================================================= */
(function () {
  "use strict";

  var MS = window.MS;

  var DEFAULT_SETTINGS = {
    hero: {
      headline: "Content that stops the scroll.",
      lede: "MS Production plans, shoots and edits social media content for brands. Reels, brand films and photography, made for the feed and delivered ready to post."
    },
    about: {
      heading: "A production studio built for the feed.",
      p1: "MS Production started with a simple idea: social content deserves the same care as a film set. Light it properly, plan every shot, and edit with the platform in mind.",
      p2: "We work with brands, founders and local businesses who want a channel that looks considered, not rushed. One team handles the idea, the camera and the edit, so nothing gets lost between them."
    },
    contact: { email: "", whatsapp: "", instagram: "", youtube: "", linkedin: "" },
    categories: MS.DEFAULT_CATEGORIES.slice(),
    seo: {
      title: "MS Production | Social media content studio",
      description: "MS Production plans, shoots and edits social media content for brands: reels, brand films, photography and campaigns, delivered ready to post."
    }
  };

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function notSaved(what) { return new Error(what + " wasn't saved. Your account may not have admin access."); }

  /* ---------- Live backend ---------- */
  function LiveBackend() {
    var c = null;
    var session = null;

    function rows(res, what) {
      if (res.error) throw res.error;
      if (!res.data || (Array.isArray(res.data) && !res.data.length)) throw notSaved(what);
      return res.data;
    }

    function requestError(response) {
      return response.text().then(function (text) {
        var message = "Storage request failed (" + response.status + ").";
        try { var data = JSON.parse(text); if (data.message) message = data.message; } catch (e) {}
        throw new Error(message);
      });
    }
    function r2Request(method, data) {
      var token = session && session.access_token;
      if (!token) return Promise.reject(new Error("You are signed out. Sign in again and retry."));
      var headers = { Authorization: "Bearer " + token };
      var options = { method: method, headers: headers };
      if (data) { headers["Content-Type"] = "application/json"; options.body = JSON.stringify(data); }
      return fetch("/api/r2/objects", options).then(function (response) {
        if (!response.ok) return requestError(response);
        return response;
      });
    }
    function removeFiles(paths) {
      paths = (paths || []).filter(Boolean);
      var r2Paths = paths.filter(function (p) { return p.indexOf("r2/") === 0; });
      var legacyPaths = paths.filter(function (p) { return p.indexOf("r2/") !== 0; });
      var tasks = [];
      if (r2Paths.length) tasks.push(r2Request("DELETE", { paths: r2Paths }));
      if (legacyPaths.length) tasks.push(c.storage.from(MS.BUCKET).remove(legacyPaths));
      return Promise.all(tasks.map(function (task) { return task.catch(function () {}); })).then(function () {});
    }

    return {
      mode: "live",
      init: function () {
        return MS.loadLib().then(function () {
          c = window.supabase.createClient(MS.url, MS.key, { auth: { persistSession: true, autoRefreshToken: true } });
          c.auth.onAuthStateChange(function (_e, s) { session = s; });
          return c.auth.getSession();
        }).then(function (r) { session = r.data.session; return session; });
      },
      signIn: function (email, password) {
        return c.auth.signInWithPassword({ email: email, password: password }).then(function (r) {
          if (r.error) throw r.error;
          session = r.data.session;
          return session;
        });
      },
      signOut: function () { return c.auth.signOut(); },
      userEmail: function () { return session && session.user ? session.user.email : ""; },
      isAdmin: function () {
        return c.rpc("ms_is_admin").then(function (r) { if (r.error) throw r.error; return r.data === true; });
      },

      listVideos: function () {
        return c.from("ms_videos").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false })
          .then(function (r) { if (r.error) throw r.error; return r.data; });
      },
      createVideo: function (row) {
        return c.from("ms_videos").insert(row).select().then(function (r) { return rows(r, "The video")[0]; });
      },
      updateVideo: function (id, patch) {
        return c.from("ms_videos").update(patch).eq("id", id).select().then(function (r) { return rows(r, "The change")[0]; });
      },
      deleteVideo: function (row) {
        return c.from("ms_videos").delete().eq("id", row.id).select("id").then(function (r) {
          rows(r, "The delete");
          var files = [row.video_path, row.image_path, row.poster_path, row.tone_path].filter(Boolean);
          if (files.length) return removeFiles(files);
        });
      },
      reorder: function (ids) {
        return Promise.all(ids.map(function (id, i) {
          return c.from("ms_videos").update({ sort_order: i }).eq("id", id).select("id").then(function (r) { rows(r, "The new order"); });
        }));
      },

      // XHR so we can show upload progress.
      upload: function (path, blob, contentType, onProgress) {
        return new Promise(function (resolve, reject) {
          var token = session && session.access_token;
          if (!token) { reject(new Error("You are signed out. Sign in again and retry.")); return; }
          var xhr = new XMLHttpRequest();
          var encodedPath = path.split("/").map(encodeURIComponent).join("/");
          xhr.open("POST", "/api/r2/objects/" + encodedPath);
          xhr.setRequestHeader("Authorization", "Bearer " + token);
          xhr.setRequestHeader("Content-Type", contentType);
          xhr.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
          xhr.onload = function () {
            if (xhr.status >= 200 && xhr.status < 300) { resolve(path); return; }
            var message = "Upload failed (" + xhr.status + ").";
            try { var data = JSON.parse(xhr.responseText); if (data.message) message = data.message; } catch (e) {}
            if (xhr.status === 413) message = "This file exceeds Cloudflare R2's 5 GiB single-upload limit.";
            reject(new Error(message));
          };
          xhr.onerror = function () { reject(new Error("Upload failed: check your internet connection.")); };
          xhr.send(blob);
        });
      },
      removeFiles: function (paths) { return removeFiles(paths); },
      publicUrl: function (p) { return MS.publicUrl(p); },

      listServices: function () {
        return c.from("ms_services").select("*").order("sort_order", { ascending: true })
          .then(function (r) { if (r.error) throw r.error; return r.data; });
      },
      saveServices: function (list, removedIds) {
        var payload = list.map(function (s, i) { return { id: s.id || uuid(), title: s.title, description: s.description, tags: s.tags, sort_order: i }; });
        var p = payload.length
          ? c.from("ms_services").upsert(payload).select().then(function (r) { return rows(r, "Services"); })
          : Promise.resolve([]);
        return p.then(function (saved) {
          if (!removedIds.length) return saved;
          return c.from("ms_services").delete().in("id", removedIds).select("id").then(function (r) { rows(r, "Removing a service"); return saved; });
        }).then(function (saved) {
          return saved.sort(function (a, b) { return a.sort_order - b.sort_order; });
        });
      },

      getSettings: function () {
        return c.from("ms_settings").select("data").eq("id", 1).maybeSingle().then(function (r) {
          if (r.error) throw r.error;
          return Object.assign(clone(DEFAULT_SETTINGS), (r.data && r.data.data) || {});
        });
      },
      saveSettings: function (data) {
        return c.from("ms_settings").upsert({ id: 1, data: data, updated_at: new Date().toISOString() }).select("data")
          .then(function (r) { return rows(r, "Site content")[0].data; });
      },

      listEnquiries: function () {
        return c.from("ms_enquiries").select("*").order("created_at", { ascending: false })
          .then(function (r) { if (r.error) throw r.error; return r.data; });
      },
      updateEnquiry: function (id, patch) {
        return c.from("ms_enquiries").update(patch).eq("id", id).select().then(function (r) { return rows(r, "The enquiry")[0]; });
      },
      deleteEnquiry: function (id) {
        return c.from("ms_enquiries").delete().eq("id", id).select("id").then(function (r) { rows(r, "The delete"); });
      }
    };
  }

  /* ---------- Demo backend ---------- */
  function DemoBackend() {
    var blobs = {};
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var videos = (window.PROJECTS || []).map(function (p, i) {
      return {
        id: uuid(), title: p.title, category: p.category, format: p.format,
        video_path: null, video_url: p.link || "https://www.instagram.com/reel/SAMPLE" + i + "/",
        poster_path: "../" + p.image, tone_path: p.tone ? "../" + p.tone : null,
        summary: p.summary || "", deliverables: p.deliverables || [], role: p.role || "",
        featured: true, published: true, sort_order: i, duration: null,
        created_at: new Date(Date.now() - i * 864e5).toISOString()
      };
    });
    var services = [
      ["Reels and short-form video", "Hooks in the first second, captions that read without sound, cut to the length each platform rewards.", "Instagram Reels, YouTube Shorts, TikTok"],
      ["Brand films", "Longer stories about who you are and what you make, for your website, launches and paid campaigns.", "Launch films, founder stories, product films"],
      ["Photography", "Product, people and spaces, lit and styled to sit together on your grid and across your site.", "Product stills, portraits, interiors, events"],
      ["Content strategy", "Content pillars, a monthly calendar and shot lists, so every shoot day produces weeks of posts.", "Audits, calendars, creative direction"],
      ["Social media management", "We post, caption and keep the channel moving, then report what worked each month.", "Posting, captions, monthly reports"],
      ["Campaigns and ad creative", "Seasonal pushes and paid ads built as a set: one idea, cut into every size you need.", "Festive campaigns, launches, paid social"]
    ].map(function (s, i) { return { id: uuid(), title: s[0], description: s[1], tags: s[2], sort_order: i }; });
    var settings = clone(DEFAULT_SETTINGS);
    var enquiries = [
      { id: uuid(), name: "Sample enquiry", email: "someone@example.com", brand: "Example Café", service: "Reels and short-form video", timeline: "Within a month", message: "This is a sample enquiry so you can see how the inbox works. Real ones arrive here once Supabase is connected.", is_read: false, created_at: new Date().toISOString() },
      { id: uuid(), name: "Another sample", email: "hello@example.org", brand: "", service: "Brand film", timeline: "Just exploring", message: "Sample message: we're planning a launch film next quarter.", is_read: true, created_at: new Date(Date.now() - 3 * 864e5).toISOString() }
    ];

    return {
      mode: "demo",
      init: function () { return Promise.resolve({ user: { email: "demo" } }); },
      signIn: function () { return Promise.resolve({}); },
      signOut: function () { return Promise.resolve(); },
      userEmail: function () { return "Demo mode"; },
      isAdmin: function () { return Promise.resolve(true); },

      listVideos: function () { return wait(150).then(function () { return clone(videos).sort(function (a, b) { return a.sort_order - b.sort_order; }); }); },
      createVideo: function (row) {
        var r = Object.assign({ id: uuid(), created_at: new Date().toISOString(), deliverables: [], summary: "", role: "", featured: false, published: true }, row);
        videos.push(r);
        return wait(200).then(function () { return clone(r); });
      },
      updateVideo: function (id, patch) {
        var v = videos.filter(function (x) { return x.id === id; })[0];
        if (!v) return Promise.reject(notSaved("The change"));
        Object.assign(v, patch);
        return wait(200).then(function () { return clone(v); });
      },
      deleteVideo: function (row) {
        videos = videos.filter(function (x) { return x.id !== row.id; });
        [row.video_path, row.image_path, row.poster_path, row.tone_path].forEach(function (path) {
          if (blobs[path]) { URL.revokeObjectURL(blobs[path]); delete blobs[path]; }
        });
        return wait(200);
      },
      reorder: function (ids) {
        ids.forEach(function (id, i) { videos.forEach(function (v) { if (v.id === id) v.sort_order = i; }); });
        return wait(150);
      },
      upload: function (path, blob, contentType, onProgress) {
        blobs[path] = URL.createObjectURL(blob);
        var steps = 10;
        return new Promise(function (resolve) {
          var n = 0;
          var t = setInterval(function () {
            n++;
            if (onProgress) onProgress(n / steps);
            if (n >= steps) { clearInterval(t); resolve(path); }
          }, 70);
        });
      },
      removeFiles: function () { return Promise.resolve(); },
      publicUrl: function (p) { return p ? (blobs[p] || p) : null; },

      listServices: function () { return wait(100).then(function () { return clone(services); }); },
      saveServices: function (list) {
        services = list.map(function (s, i) { return { id: s.id || uuid(), title: s.title, description: s.description, tags: s.tags, sort_order: i }; });
        return wait(250).then(function () { return clone(services); });
      },
      getSettings: function () { return wait(100).then(function () { return clone(settings); }); },
      saveSettings: function (data) { settings = clone(data); return wait(250).then(function () { return clone(settings); }); },

      listEnquiries: function () { return wait(100).then(function () { return clone(enquiries); }); },
      updateEnquiry: function (id, patch) {
        var e = enquiries.filter(function (x) { return x.id === id; })[0];
        Object.assign(e, patch);
        return wait(100).then(function () { return clone(e); });
      },
      deleteEnquiry: function (id) {
        enquiries = enquiries.filter(function (x) { return x.id !== id; });
        return wait(100);
      }
    };
  }

  window.AdminAPI = MS.configured ? LiveBackend() : DemoBackend();
  window.AdminAPI.uuid = uuid;
  window.AdminAPI.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
})();
