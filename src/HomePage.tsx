import { useEffect } from "react";
import { loadLegacyScripts } from "./legacy";

export default function HomePage() {
  useEffect(() => {
    document.body.setAttribute("data-home", "");
    void loadLegacyScripts(["/assets/js/common.js","/assets/js/main.js"]);
    return () => { document.body.removeAttribute("data-home"); };
  }, []);

  return (
    <div data-home>
      
        <a className="skip-link" href="#main">Skip to content</a>
      
        <header className="site-header" id="top">
          <div className="wrap site-header__inner">
            <a className="brand" href="#top" aria-label="MS Production, back to top">
              <img src="assets/img/logo-white.webp" alt="MS Production" width="818" height="900" />
            </a>
      
            <button className="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">
              <span className="nav-toggle__bars" aria-hidden="true"></span>
              <span className="nav-toggle__label">Menu</span>
            </button>
      
            <nav className="site-nav" id="site-nav" aria-label="Main">
              <ul>
                <li><a href="#work">Work</a></li>
                <li><a href="portfolio.html">Portfolio</a></li>
                <li><a href="#services">Services</a></li>
                <li><a href="#about">About</a></li>
                <li><a className="btn btn--solid btn--sm" href="#contact">Start a project</a></li>
              </ul>
            </nav>
          </div>
        </header>
      
        <main id="main">
      
          
          <section className="hero" aria-labelledby="hero-title">
            <div className="ht ht--hero" aria-hidden="true"></div>
            <div className="wrap hero__grid">
              <div className="hero__copy">
                <h1 id="hero-title" className="display" data-bind="hero.headline">Content that stops the scroll.</h1>
                <p className="lede" data-bind="hero.lede">MS Production plans, shoots and edits social media content for brands. Reels, brand films and photography, made for the feed and delivered ready to post.</p>
                <div className="hero__actions">
                  <a className="btn btn--solid" href="#work">See the work</a>
                  <a className="btn btn--line" href="#contact">Start a project</a>
                </div>
              </div>
      
              <div className="hero__visual">
                <svg className="frame" viewBox="0 0 600 720" aria-hidden="true" focusable="false">
                  <rect className="frame__rect" x="135" y="115" width="330" height="490" transform="rotate(30 300 360)" pathLength="100" />
                </svg>
      
                <figure className="reel" aria-label="Sample reels from our work">
                  <div className="reel__bars" aria-hidden="true">
                    <span><i></i></span><span><i></i></span><span><i></i></span>
                  </div>
                  
                  <div className="reel__slides">
                    <img className="is-active" src="assets/img/work/cafe-reel.webp" alt="Halftone still from a café opening reel: a steaming cup on a saucer" width="540" height="960" fetchPriority="high" data-title="Café opening, part 2" />
                    <img src="assets/img/work/event-recap.webp" alt="Halftone still from a live event recap: a performer under a spotlight" width="540" height="960" data-title="Live event recap" />
                    <img src="assets/img/work/gear-shorts.webp" alt="Halftone still from a camera gear short: a close-up of a lens" width="540" height="960" data-title="Lens close-ups, ep. 4" />
                  </div>
                  <figcaption className="reel__caption">
                    <img src="assets/img/favicon-32.png" alt="" width="32" height="32" />
                    <span><strong>MS Production</strong><span className="reel__title">Café opening, part 2</span></span>
                  </figcaption>
                  <button className="reel__pause" type="button" aria-pressed="false" aria-label="Pause slideshow">
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path className="i-pause" d="M4 3h3v10H4zM9 3h3v10H9z"/><path className="i-play" d="M4 2.5v11l9-5.5z"/></svg>
                  </button>
                </figure>
              </div>
            </div>
          </section>
      
          
          <section className="section work" id="work" aria-labelledby="work-title">
            <div className="wrap">
              <div className="section-head">
                <h2 id="work-title" className="display">Selected work</h2>
                <p>Every piece is shown in the format it was made for: 9:16 for reels and stories, 1:1 for the grid, 16:9 for films. Open any project to see what we delivered.</p>
              </div>
      
              <div className="filters" id="work-filters" role="group" aria-label="Filter projects"></div>
              <p className="sr-only" id="work-count" aria-live="polite"></p>
      
              <ul className="work-grid" id="work-grid">
                
              </ul>
              <p className="work-empty" id="work-empty" hidden></p>
              <noscript><p className="note">Turn on JavaScript to browse the portfolio.</p></noscript>
              <p className="work-more" id="work-more"><a className="btn btn--line" href="portfolio.html">See the full portfolio</a></p>
            </div>
          </section>
      
          
          <section className="section services" id="services" aria-labelledby="services-title">
            <div className="wrap">
              <div className="section-head">
                <h2 id="services-title" className="display">What we make</h2>
                <p>Take one service or hand us the whole channel. Everything is shot and edited in-house, so the look stays consistent from the first post to the hundredth.</p>
              </div>
      
              <ul className="service-list">
                <li className="service">
                  <h3>Reels and short-form video</h3>
                  <p>Hooks in the first second, captions that read without sound, cut to the length each platform rewards.</p>
                  <p className="service__for">Instagram Reels, YouTube Shorts, TikTok</p>
                </li>
                <li className="service">
                  <h3>Brand films</h3>
                  <p>Longer stories about who you are and what you make, for your website, launches and paid campaigns.</p>
                  <p className="service__for">Launch films, founder stories, product films</p>
                </li>
                <li className="service">
                  <h3>Photography</h3>
                  <p>Product, people and spaces, lit and styled to sit together on your grid and across your site.</p>
                  <p className="service__for">Product stills, portraits, interiors, events</p>
                </li>
                <li className="service">
                  <h3>Content strategy</h3>
                  <p>Content pillars, a monthly calendar and shot lists, so every shoot day produces weeks of posts.</p>
                  <p className="service__for">Audits, calendars, creative direction</p>
                </li>
                <li className="service">
                  <h3>Social media management</h3>
                  <p>We post, caption and keep the channel moving, then report what worked each month.</p>
                  <p className="service__for">Posting, captions, monthly reports</p>
                </li>
                <li className="service">
                  <h3>Campaigns and ad creative</h3>
                  <p>Seasonal pushes and paid ads built as a set: one idea, cut into every size you need.</p>
                  <p className="service__for">Festive campaigns, launches, paid social</p>
                </li>
              </ul>
            </div>
          </section>
      
          
          <section className="section process" id="process" aria-labelledby="process-title">
            <div className="wrap">
              <div className="section-head">
                <h2 id="process-title" className="display">How a project runs</h2>
                <p>Five steps from first call to published post. You approve the plan before we shoot and the edit before anything goes live.</p>
              </div>
      
              <ol className="steps">
                <li className="step">
                  <span className="step__num" aria-hidden="true">1</span>
                  <h3>Brief</h3>
                  <p>A short call about your brand, audience and goals. We leave with a clear idea of what success looks like.</p>
                </li>
                <li className="step">
                  <span className="step__num" aria-hidden="true">2</span>
                  <h3>Plan</h3>
                  <p>Concepts, scripts, shot lists and a posting calendar, shared for your approval.</p>
                </li>
                <li className="step">
                  <span className="step__num" aria-hidden="true">3</span>
                  <h3>Shoot</h3>
                  <p>One focused production day, planned to capture as much usable content as possible.</p>
                </li>
                <li className="step">
                  <span className="step__num" aria-hidden="true">4</span>
                  <h3>Edit</h3>
                  <p>Cut, graded, captioned and sized for each platform. Two rounds of changes are included.</p>
                </li>
                <li className="step">
                  <span className="step__num" aria-hidden="true">5</span>
                  <h3>Publish</h3>
                  <p>Delivered ready to post, or posted by us on schedule, with a look back at what performed.</p>
                </li>
              </ol>
            </div>
          </section>
      
          
          <section className="section about" id="about" aria-labelledby="about-title">
            <div className="ht ht--ink" aria-hidden="true"></div>
            <div className="wrap about__grid">
              <div className="about__mark">
                <img src="assets/img/logo-black.webp" alt="MS Production logo" width="818" height="900" loading="lazy" />
              </div>
              <div className="about__copy">
                <h2 id="about-title" className="display" data-bind="about.heading">A production studio built for the feed.</h2>
                <p data-bind="about.p1">MS Production started with a simple idea: social content deserves the same care as a film set. Light it properly, plan every shot, and edit with the platform in mind.</p>
                <p data-bind="about.p2">We work with brands, founders and local businesses who want a channel that looks considered, not rushed. One team handles the idea, the camera and the edit, so nothing gets lost between them.</p>
                <ul className="about__facts">
                  <li><strong>In-house</strong> planning, filming, editing and posting</li>
                  <li><strong>Platform-first</strong> formats for Instagram, YouTube, LinkedIn and TikTok</li>
                  <li><strong>Consistent</strong> look across every post, film and still</li>
                </ul>
              </div>
            </div>
          </section>
      
          
          <section className="section contact" id="contact" aria-labelledby="contact-title">
            <div className="ht ht--contact" aria-hidden="true"></div>
            <div className="wrap contact__grid">
              <div className="contact__intro">
                <h2 id="contact-title" className="display">Tell us about your brand.</h2>
                <p>Share a few details and we'll come back with ideas, a rough plan and a quote.</p>
      
                <dl className="contact__direct">
                  <div data-site-wrap="email">
                    <dt>Email</dt>
                    <dd><a data-site="email" href="mailto:hello@example.com">hello@example.com</a></dd>
                  </div>
                  <div data-site-wrap="whatsapp">
                    <dt>WhatsApp</dt>
                    <dd><a data-site="whatsapp" href="#" target="_blank" rel="noopener">Message us</a></dd>
                  </div>
                </dl>
      
                <ul className="socials" aria-label="MS Production on social media">
                  <li data-site-wrap="instagram"><a data-site="instagram" href="#" target="_blank" rel="noopener">Instagram</a></li>
                  <li data-site-wrap="youtube"><a data-site="youtube" href="#" target="_blank" rel="noopener">YouTube</a></li>
                  <li data-site-wrap="linkedin"><a data-site="linkedin" href="#" target="_blank" rel="noopener">LinkedIn</a></li>
                </ul>
              </div>
      
              <form className="form" id="contact-form" noValidate>
                <div className="field">
                  <label htmlFor="f-name">Your name</label>
                  <input id="f-name" name="name" type="text" autoComplete="name" required aria-describedby="f-name-err" />
                  <p className="field__error" id="f-name-err"></p>
                </div>
                <div className="field">
                  <label htmlFor="f-email">Email</label>
                  <input id="f-email" name="email" type="email" autoComplete="email" required aria-describedby="f-email-err" />
                  <p className="field__error" id="f-email-err"></p>
                </div>
                <div className="field">
                  <label htmlFor="f-brand">Brand or company <span className="optional">(optional)</span></label>
                  <input id="f-brand" name="brand" type="text" autoComplete="organization" />
                </div>
                <div className="field field--half">
                  <label htmlFor="f-service">What do you need?</label>
                  <select id="f-service" name="service">
                    <option>Not sure yet</option>
                    <option>Reels and short-form video</option>
                    <option>Brand film</option>
                    <option>Photography</option>
                    <option>Content strategy</option>
                    <option>Social media management</option>
                    <option>Campaign or ad creative</option>
                  </select>
                </div>
                <div className="field field--half">
                  <label htmlFor="f-timeline">When do you want to start?</label>
                  <select id="f-timeline" name="timeline">
                    <option>As soon as possible</option>
                    <option>Within a month</option>
                    <option>In 1 to 3 months</option>
                    <option>Just exploring</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="f-message">About the project</label>
                  <textarea id="f-message" name="message" rows={5} required aria-describedby="f-message-hint f-message-err"></textarea>
                  <p className="field__hint" id="f-message-hint">What you sell, who it's for, and any links to your current channels.</p>
                  <p className="field__error" id="f-message-err"></p>
                </div>
                <div className="hp" aria-hidden="true">
                  <label htmlFor="f-website">Leave this empty</label>
                  <input id="f-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
                </div>
                <div className="form__foot">
                  <button className="btn btn--solid" type="submit">Send enquiry</button>
                  <p className="form__status" id="form-status" role="status" aria-live="polite"></p>
                </div>
              </form>
            </div>
          </section>
        </main>
      
        <footer className="site-footer">
          <div className="wrap site-footer__inner">
            <a className="brand brand--footer" href="#top" aria-label="MS Production, back to top">
              <img src="assets/img/logo-white.webp" alt="MS Production" width="818" height="900" loading="lazy" />
            </a>
            <nav aria-label="Footer">
              <ul className="footer-nav">
                <li><a href="#work">Work</a></li>
                <li><a href="portfolio.html">Portfolio</a></li>
                <li><a href="#services">Services</a></li>
                <li><a href="#process">Process</a></li>
                <li><a href="#about">About</a></li>
                <li><a href="#contact">Contact</a></li>
              </ul>
            </nav>
            <ul className="socials socials--footer" aria-label="MS Production on social media">
              <li data-site-wrap="instagram"><a data-site="instagram" href="#" target="_blank" rel="noopener">Instagram</a></li>
              <li data-site-wrap="youtube"><a data-site="youtube" href="#" target="_blank" rel="noopener">YouTube</a></li>
              <li data-site-wrap="linkedin"><a data-site="linkedin" href="#" target="_blank" rel="noopener">LinkedIn</a></li>
            </ul>
            <p className="site-footer__legal">&copy; <span id="year">2026</span> MS Production. All rights reserved.</p>
          </div>
        </footer>
      
        
        <dialog className="case" id="case" aria-labelledby="case-title">
          <div className="case__inner">
            <div className="case__bar">
              <button className="case__nav case__nav--prev" type="button" aria-label="Previous project">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
              </button>
              <span className="case__pos" id="case-pos"></span>
              <button className="case__nav case__nav--next" type="button" aria-label="Next project">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
              </button>
              <button className="case__close" type="button" aria-label="Close">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
              </button>
            </div>
            <div className="case__media" id="case-media"></div>
            <div className="case__body">
              <p className="case__meta" id="case-meta"></p>
              <h2 className="case__title display" id="case-title"></h2>
              <p className="case__summary" id="case-summary"></p>
              <div id="case-deliverables-wrap">
                <h3>Delivered</h3>
                <ul className="case__list" id="case-deliverables"></ul>
              </div>
              <div id="case-role-wrap">
                <h3>Our role</h3>
                <p id="case-role"></p>
              </div>
              <p className="case__link-wrap"><a className="btn btn--line" id="case-link" href="#" target="_blank" rel="noopener"></a></p>
            </div>
          </div>
        </dialog>
      
        
        
        
        
        
      
    </div>
  );
}




