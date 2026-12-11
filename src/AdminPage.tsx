import { useEffect } from "react";
import { loadLegacyScripts } from "./legacy";

export default function AdminPage() {
  useEffect(() => {
    document.body.classList.add("admin");
    void loadLegacyScripts(["/assets/js/common.js","/admin/admin-api.js","/admin/admin.js"]);
    return () => { document.body.classList.remove("admin"); };
  }, []);

  return (
    <div className="admin">
      
      
        
        <div className="a-boot" id="boot"><img src="../assets/img/logo-white.webp" alt="" width="818" height="900" /><p>Loading admin…</p></div>
      
        
        <main className="a-gate" id="login" hidden>
          <form className="a-gate__card" id="login-form" noValidate>
            <img src="../assets/img/logo-white.webp" alt="MS Production" width="818" height="900" />
            <h1 className="display">Sign in to manage your website</h1>
            <div className="field">
              <label htmlFor="l-email">Email</label>
              <input id="l-email" name="email" type="email" autoComplete="username" required />
            </div>
            <div className="field">
              <label htmlFor="l-pass">Password</label>
              <input id="l-pass" name="password" type="password" autoComplete="current-password" required />
            </div>
            <p className="a-error" id="login-error" role="alert"></p>
            <button className="btn btn--solid" type="submit">Sign in</button>
          </form>
        </main>
      
        
        <main className="a-gate" id="denied" hidden>
          <div className="a-gate__card">
            <img src="../assets/img/logo-white.webp" alt="MS Production" width="818" height="900" />
            <h1 className="display">This account can't edit the site</h1>
            <p>You're signed in as <strong id="denied-email"></strong>, but this account isn't on the admin list. Add it by following "Make yourself the admin" in the README, then sign in again.</p>
            <button className="btn btn--line" type="button" id="denied-signout">Sign out</button>
          </div>
        </main>
      
        
        <main className="a-gate" id="broken" hidden>
          <div className="a-gate__card">
            <img src="../assets/img/logo-white.webp" alt="MS Production" width="818" height="900" />
            <h1 className="display">Can't reach the database</h1>
            <p id="broken-msg">Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the server .env file, and make sure the Supabase project isn't paused.</p>
            <button className="btn btn--line" type="button" onClick={() => window.location.reload()}>Try again</button>
          </div>
        </main>
      
        
        <div className="a-app" id="app" hidden>
          <p className="a-demo" id="demo-banner" hidden><strong>Demo mode:</strong> nothing you do here is saved. Connect Supabase to go live (README, "Connect Supabase").</p>
      
          <header className="a-top">
            <img className="a-top__logo" src="../assets/img/logo-white.webp" alt="MS Production" width="818" height="900" />
            <span className="a-top__title">Website admin</span>
            <span className="a-top__spacer"></span>
            <a className="a-top__link" href="../index.html" target="_blank" rel="noopener">View website</a>
            <span className="a-top__user" id="user-email"></span>
            <button className="btn btn--line btn--sm" type="button" id="signout">Sign out</button>
          </header>
      
          <div className="a-shell">
            <nav className="a-nav" aria-label="Admin sections">
              <button type="button" className="a-nav__btn" data-panel="videos" aria-current="page">Media <span className="a-count" id="count-videos"></span></button>
              <button type="button" className="a-nav__btn" data-panel="services">Services</button>
              <button type="button" className="a-nav__btn" data-panel="content">Site content</button>
              <button type="button" className="a-nav__btn" data-panel="enquiries">Enquiries <span className="a-badge" id="count-unread" hidden></span></button>
            </nav>
      
            <main className="a-main" id="main">
      
              
              <section className="a-panel" id="panel-videos" aria-labelledby="h-videos">
                <div className="a-panel__head">
                  <h1 id="h-videos" className="display">Videos &amp; images</h1>
                  <p>Everything here appears on the Portfolio page. Items marked "Home" also appear in Selected work on the home page.</p>
                </div>
      
                <div className="a-upload">
                  <div className="a-upload__choices">
                    <label className="a-drop" id="dropzone" htmlFor="file-input">
                      <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 31V9M15 18l9-9 9 9M8 30v9h32v-9"/></svg>
                      <span className="a-drop__title">Drag videos here, or <u>choose files</u></span>
                      <span className="a-drop__hint">MP4, MOV or WebM, up to 5 GiB each. Thumbnails and format are made for you.</span>
                      <input type="file" id="file-input" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm" multiple className="sr-only" />
                    </label>
                    <label className="a-drop" id="image-dropzone" htmlFor="image-input">
                      <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="8" width="36" height="32" rx="2"/><circle cx="17" cy="19" r="3"/><path d="m8 35 11-11 7 7 5-5 9 9"/></svg>
                      <span className="a-drop__title">Drag images here, or <u>choose files</u></span>
                      <span className="a-drop__hint">JPG, PNG or WebP, up to 5 GiB each. Added as image posts.</span>
                      <input type="file" id="image-input" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple className="sr-only" />
                    </label>
                  </div>
      
                  <form className="a-link" id="link-form" noValidate>
                    <label htmlFor="link-url">Or add a link to a video that's already online</label>
                    <div className="a-link__row">
                      <input id="link-url" name="url" type="url" inputMode="url" placeholder="https://www.instagram.com/reel/… or YouTube / Vimeo link" aria-describedby="link-error" />
                      <button className="btn btn--line" type="submit">Add link</button>
                    </div>
                    <p className="a-error" id="link-error"></p>
                  </form>
                </div>
      
                <ul className="a-queue" id="queue" aria-label="Uploads"></ul>
      
                <div className="a-libhead">
                  <h2>Library</h2>
                  <p className="a-muted" id="lib-hint">Drag cards to change the order on the website, or use the arrow buttons.</p>
                </div>
                <ul className="a-lib" id="library"></ul>
                <p className="a-empty" id="lib-empty" hidden>No media yet. Add a video, image or link above.</p>
              </section>
      
              
              <section className="a-panel" id="panel-services" aria-labelledby="h-services" hidden>
                <div className="a-panel__head">
                  <h1 id="h-services" className="display">Services</h1>
                  <p>The "What we make" section of the home page, in this order.</p>
                </div>
                <ol className="a-services" id="services-list"></ol>
                <div className="a-actions">
                  <button className="btn btn--line" type="button" id="service-add">Add a service</button>
                  <button className="btn btn--solid" type="button" id="services-save">Save services</button>
                  <span className="a-status" id="services-status" role="status"></span>
                </div>
              </section>
      
              
              <section className="a-panel" id="panel-content" aria-labelledby="h-content" hidden>
                <div className="a-panel__head">
                  <h1 id="h-content" className="display">Site content</h1>
                  <p>Text and contact details shown across the website.</p>
                </div>
                <form className="a-form" id="content-form" noValidate>
                  <fieldset>
                    <legend>Home page headline</legend>
                    <div className="field"><label htmlFor="c-hero-headline">Headline</label><input id="c-hero-headline" data-key="hero.headline" maxLength={80} /></div>
                    <div className="field"><label htmlFor="c-hero-lede">Introduction</label><textarea id="c-hero-lede" data-key="hero.lede" rows={3} maxLength={320}></textarea></div>
                  </fieldset>
                  <fieldset>
                    <legend>About section</legend>
                    <div className="field"><label htmlFor="c-about-heading">Heading</label><input id="c-about-heading" data-key="about.heading" maxLength={90} /></div>
                    <div className="field"><label htmlFor="c-about-p1">First paragraph</label><textarea id="c-about-p1" data-key="about.p1" rows={4} maxLength={600}></textarea></div>
                    <div className="field"><label htmlFor="c-about-p2">Second paragraph</label><textarea id="c-about-p2" data-key="about.p2" rows={4} maxLength={600}></textarea></div>
                  </fieldset>
                  <fieldset>
                    <legend>Contact details</legend>
                    <p className="a-muted">Leave a field empty to hide it on the website.</p>
                    <div className="a-grid2">
                      <div className="field"><label htmlFor="c-email">Email for enquiries</label><input id="c-email" data-key="contact.email" type="email" autoComplete="off" /></div>
                      <div className="field"><label htmlFor="c-whatsapp">WhatsApp number <span className="optional">(with country code)</span></label><input id="c-whatsapp" data-key="contact.whatsapp" inputMode="tel" placeholder="e.g. 919876543210" /></div>
                      <div className="field"><label htmlFor="c-instagram">Instagram profile link</label><input id="c-instagram" data-key="contact.instagram" type="url" placeholder="https://www.instagram.com/…" /></div>
                      <div className="field"><label htmlFor="c-youtube">YouTube channel link</label><input id="c-youtube" data-key="contact.youtube" type="url" placeholder="https://www.youtube.com/@…" /></div>
                      <div className="field"><label htmlFor="c-linkedin">LinkedIn page link</label><input id="c-linkedin" data-key="contact.linkedin" type="url" placeholder="https://www.linkedin.com/company/…" /></div>
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>Portfolio categories</legend>
                    <div className="field">
                      <label htmlFor="c-categories">One per line, in the order the filter buttons should appear</label>
                      <textarea id="c-categories" rows={5}></textarea>
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>Search engines</legend>
                    <div className="field"><label htmlFor="c-seo-title">Page title</label><input id="c-seo-title" data-key="seo.title" maxLength={70} /></div>
                    <div className="field"><label htmlFor="c-seo-desc">Description</label><textarea id="c-seo-desc" data-key="seo.description" rows={3} maxLength={170}></textarea></div>
                  </fieldset>
                  <div className="a-actions">
                    <button className="btn btn--solid" type="submit">Save site content</button>
                    <span className="a-status" id="content-status" role="status"></span>
                  </div>
                </form>
              </section>
      
              
              <section className="a-panel" id="panel-enquiries" aria-labelledby="h-enquiries" hidden>
                <div className="a-panel__head">
                  <h1 id="h-enquiries" className="display">Enquiries</h1>
                  <p>Messages sent through the contact form, newest first.</p>
                </div>
                <ul className="a-inbox" id="inbox"></ul>
                <p className="a-empty" id="inbox-empty" hidden>No enquiries yet. They'll appear here when someone uses the contact form.</p>
              </section>
            </main>
          </div>
        </div>
      
        
        <dialog className="a-editor" id="editor" aria-labelledby="ed-title">
          <form id="editor-form" method="dialog" noValidate>
            <div className="a-editor__head">
              <h2 id="ed-title" className="display">Edit video</h2>
              <button className="case__close" type="button" id="ed-close" aria-label="Close without saving">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
              </button>
            </div>
            <div className="a-editor__body">
              <div className="a-editor__media">
                <div className="a-thumb" id="ed-thumb"></div>
                <video id="ed-video" controls preload="metadata" playsInline crossOrigin="anonymous" hidden></video>
                <div className="a-editor__thumbtools">
                  <button className="btn btn--line btn--sm" type="button" id="ed-frame" hidden>Use this frame as thumbnail</button>
                  <label className="btn btn--line btn--sm" htmlFor="ed-image">Upload a thumbnail image</label>
                  <input type="file" id="ed-image" accept="image/*" className="sr-only" />
                </div>
                <p className="a-muted a-small" id="ed-source"></p>
                <p className="a-status" id="ed-thumb-status" role="status"></p>
              </div>
              <div className="a-editor__fields">
                <div className="field"><label htmlFor="ed-name">Title</label><input id="ed-name" required maxLength={120} /></div>
                <div className="a-grid2">
                  <div className="field"><label htmlFor="ed-category">Category</label><select id="ed-category"></select></div>
                  <div className="field"><label htmlFor="ed-format">Format</label>
                    <select id="ed-format"><option value="reel">Reel (9:16)</option><option value="post">Post (1:1)</option><option value="film">Film (16:9)</option></select>
                  </div>
                </div>
                <div className="field" id="ed-url-field"><label htmlFor="ed-url">Video link</label><input id="ed-url" type="url" /></div>
                <div className="field"><label htmlFor="ed-summary">Description <span className="optional">(optional)</span></label><textarea id="ed-summary" rows={3} maxLength={600}></textarea></div>
                <div className="field"><label htmlFor="ed-deliverables">What you delivered <span className="optional">(one per line, optional)</span></label><textarea id="ed-deliverables" rows={3}></textarea></div>
                <div className="field"><label htmlFor="ed-role">Your role <span className="optional">(optional)</span></label><input id="ed-role" maxLength={200} /></div>
                <label className="a-check"><input type="checkbox" id="ed-published" /> <span>Show on the website</span></label>
                <label className="a-check"><input type="checkbox" id="ed-featured" /> <span>Also show on the home page</span></label>
                <p className="a-error" id="ed-error" role="alert"></p>
              </div>
            </div>
            <div className="a-editor__foot">
              <button className="btn btn--line a-danger" type="button" id="ed-delete">Delete video</button>
              <span className="a-top__spacer"></span>
              <button className="btn btn--line" type="button" id="ed-cancel">Cancel</button>
              <button className="btn btn--solid" type="submit" id="ed-save">Save changes</button>
            </div>
          </form>
        </dialog>
      
        <div className="a-toast" id="toast" role="status" aria-live="polite"></div>
      
        
        
        
        
        
      
    </div>
  );
}




