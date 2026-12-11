import { useEffect } from "react";
import { loadLegacyScripts } from "./legacy";

export default function PortfolioPage() {
  useEffect(() => {
    document.body.removeAttribute("data-home");
    void loadLegacyScripts(["/assets/js/common.js","/assets/js/portfolio.js"]);
    return () => {  };
  }, []);

  return (
    <div>
      
        <a className="skip-link" href="#main">Skip to content</a>
      
        <header className="site-header" id="top">
          <div className="wrap site-header__inner">
            <a className="brand" href="index.html" aria-label="MS Production home">
              <img src="assets/img/logo-white.webp" alt="MS Production" width="818" height="900" />
            </a>
      
            <button className="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">
              <span className="nav-toggle__bars" aria-hidden="true"></span>
              <span className="nav-toggle__label">Menu</span>
            </button>
      
            <nav className="site-nav" id="site-nav" aria-label="Main">
              <ul>
                <li><a href="index.html#work">Work</a></li>
                <li><a href="portfolio.html" aria-current="page">Portfolio</a></li>
                <li><a href="index.html#services">Services</a></li>
                <li><a href="index.html#about">About</a></li>
                <li><a className="btn btn--solid btn--sm" href="index.html#contact">Start a project</a></li>
              </ul>
            </nav>
          </div>
        </header>
      
        <main id="main">
          <section className="page-hero" aria-labelledby="page-title">
            <div className="ht ht--hero" aria-hidden="true"></div>
            <div className="wrap">
              <h1 id="page-title" className="display">Portfolio</h1>
              <p>Reels, films and stills we've made for brands. Tap any piece to watch it.</p>
            </div>
          </section>
      
          <section className="portfolio" aria-label="All work">
            <div className="wrap">
              <div className="portfolio-bar">
                <div className="filters" id="pf-filters" role="group" aria-label="Filter videos"></div>
                <p className="portfolio-bar__count" id="pf-count" aria-live="polite"></p>
              </div>
              <ul className="video-grid" id="pf-grid"></ul>
              <p className="work-empty" id="pf-empty" hidden></p>
              <noscript><p className="note">Turn on JavaScript to browse the portfolio.</p></noscript>
              <div className="load-more"><button className="btn btn--line" id="pf-more" type="button" hidden>Show more</button></div>
            </div>
          </section>
      
          <section className="cta-band" aria-labelledby="cta-title">
            <div className="ht ht--contact" aria-hidden="true"></div>
            <div className="wrap">
              <h2 id="cta-title" className="display">Want work like this for your brand?</h2>
              <a className="btn btn--solid" href="index.html#contact">Start a project</a>
            </div>
          </section>
        </main>
      
        <footer className="site-footer">
          <div className="wrap site-footer__inner">
            <a className="brand brand--footer" href="index.html" aria-label="MS Production home">
              <img src="assets/img/logo-white.webp" alt="MS Production" width="818" height="900" loading="lazy" />
            </a>
            <nav aria-label="Footer">
              <ul className="footer-nav">
                <li><a href="index.html#work">Work</a></li>
                <li><a href="portfolio.html">Portfolio</a></li>
                <li><a href="index.html#services">Services</a></li>
                <li><a href="index.html#process">Process</a></li>
                <li><a href="index.html#about">About</a></li>
                <li><a href="index.html#contact">Contact</a></li>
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



