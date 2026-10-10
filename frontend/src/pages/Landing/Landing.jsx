import { Component, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { useLang } from "./content";
import "./Landing.css";

// Carrega a cena 3D de forma lazy — three.js só vai para um chunk separado,
// baixado apenas quando esta página é visitada (não afeta /login nem /dashboard).
const Landing3D = lazy(() => import("./Landing3D"));

// Se a cena 3D falhar a carregar (ex: cache de otimização desatualizado do Vite,
// ou WebGL indisponível), o hero cai para o fundo degradê estático em vez de
// deixar a página em branco.
class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error("[Landing] Erro a carregar a cena 3D:", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function Landing() {
  const { t } = useLang();
  const year = new Date().getFullYear();

  return (
    <div className="lp-page">
      {/* Navegação flutuante */}
      <nav className="lp-nav">
        <span className="lp-brand">
          <span className="lp-brandstrong">❄️</span> Fridge
          <span className="lp-brandstrong">Monitor</span>
        </span>
        <div className="lp-nav-links">
          <a className="lp-nav-link" href="#contacto">
            {t.contactNav}
          </a>
          <Link className="lp-cta-link" to="/login">
            {t.navCta}
          </Link>
        </div>
      </nav>

      {/* Hero 3D */}
      <header className="lp-hero">
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <Landing3D />
          </Suspense>
        </SceneErrorBoundary>

        <div className="lp-hero-overlay">
          <span className="lp-badge">✓ {t.heroBadge}</span>
          <h1 className="lp-title">{t.heroTitle}</h1>
          <p className="lp-sub">{t.heroSub}</p>
          <Link className="lp-hero-cta" to="/login">
            {t.heroCta} →
          </Link>
        </div>

        <div className="lp-scroll-hint">▾</div>
      </header>

      {/* Funcionalidades */}
      <section className="lp-section">
        <div className="lp-section-head">
          <h2>{t.featuresTitle}</h2>
          <p>{t.featuresSub}</p>
        </div>
        <div className="lp-features">
          {t.features.map((f) => (
            <article key={f.title} className="lp-card">
              <span className="lp-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Como funciona */}
      <section className="lp-section lp-how">
        <div className="lp-section-head">
          <h2>{t.howTitle}</h2>
          <p>{t.howSub}</p>
        </div>
        <div className="lp-steps">
          {t.howSteps.map((s) => (
            <div key={s.title} className="lp-step">
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contacto */}
      <section className="lp-section lp-contact" id="contacto">
        <div className="lp-section-head">
          <h2>{t.contactTitle}</h2>
          <p>{t.contactSub}</p>
        </div>
        <div className="lp-contact-grid">
          {t.contactItems.map((c) => (
            <article key={c.label} className="lp-contact-card">
              <span className="lp-contact-icon">{c.icon}</span>
              <h3>{c.label}</h3>
              <p>{c.value}</p>
            </article>
          ))}
        </div>
      </section>

      {/* CTA final */}
      <section className="lp-section">
        <div className="lp-cta">
          <h2>{t.ctaTitle}</h2>
          <p>{t.ctaSub}</p>
          <Link className="lp-hero-cta" to="/login">
            {t.ctaButton} →
          </Link>
        </div>
      </section>

      <footer className="lp-footer">
        {t.footer} · © {year}
      </footer>
    </div>
  );
}
