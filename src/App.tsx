import { useEffect } from "react";
import HomePage from "./HomePage";
import PortfolioPage from "./PortfolioPage";
import AdminPage from "./AdminPage";

function NotFoundPage() {
  return (
    <main className="nf">
      <div className="ht ht--hero" aria-hidden="true" />
      <div>
        <a href="/"><img src="/assets/img/logo-white.webp" alt="MS Production home" width={818} height={900} /></a>
        <h1 className="display">This page isn't here.</h1>
        <p>The link may be old or mistyped. Head back to the home page to see our work.</p>
        <a className="btn btn--solid" href="/">Go to the home page</a>
      </div>
    </main>
  );
}

export default function App() {
  const route = window.location.pathname;
  const isAdmin = route === "/admin" || route.startsWith("/admin/");
  const isPortfolio = route === "/portfolio" || route === "/portfolio.html" || route === "/portfolio/";
  const isHome = route === "/" || route === "/index.html";

  useEffect(() => {
    document.title = isAdmin
      ? "Admin | MS Production"
      : isPortfolio
        ? "Portfolio | MS Production"
        : isHome
          ? "MS Production | Social media content studio"
          : "Page not found | MS Production";
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description && isPortfolio) {
      description.content = "Reels, brand films, photography and campaigns made by MS Production for brands on Instagram, YouTube, LinkedIn and TikTok.";
    }
  }, [isAdmin, isHome, isPortfolio]);

  if (isAdmin) return <AdminPage />;
  if (isPortfolio) return <PortfolioPage />;
  if (isHome) return <HomePage />;
  return <NotFoundPage />;
}

