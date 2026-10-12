import { Component, lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "./content";
import { api } from "../../api";
import "./Landing.css";
import AIAssistant from "./AIAssistant";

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

// Preços da landing: os valores vivem em backend/src/services/pricing.js e
// chegam por GET /api/billing/plans. O `content.js` traz a mesma tabela como
// ponto de partida, para a secção renderizar logo e continuar correta se a API
// estiver em baixo — o pedido só substitui o preço, nunca o texto traduzido.
function usePricing(fallback) {
  const [pricing, setPricing] = useState(fallback);

  useEffect(() => {
    let active = true;
    api
      .billingPlans()
      .then((data) => {
        if (!active || !Array.isArray(data?.plans) || data.plans.length === 0)
          return;
        setPricing((current) =>
          current.map((row) => {
            const match = data.plans.find((p) => p.key === row.key);
            return match && Number.isFinite(match.monthly)
              ? { ...row, monthly: match.monthly }
              : row;
          }),
        );
      })
      .catch((err) => {
        console.error("[Landing] Erro ao carregar preços:", err);
        /* API indisponível: fica a tabela do content.js */
      });
    return () => {
      active = false;
    };
  }, [fallback]);

  return pricing;
}

const LANG_LABELS = {
  "pt-PT": "PT",
  en: "EN",
  fr: "FR",
  es: "ES",
  de: "DE",
};

export default function Landing() {
  const { t, lang, setLang, availableLangs } = useLang();
  const year = new Date().getFullYear();
  const pricing = usePricing(t.pricing);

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
          <select
            className="lp-nav-link"
            value={lang}
            onChange={(e) => setLang && setLang(e.target.value)}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              font: "inherit",
            }}
            aria-label="Idioma"
          >
            {(availableLangs || ["pt-PT", "en", "fr", "es", "de"]).map((l) => (
              <option key={l} value={l}>
                {LANG_LABELS[l] || l}
              </option>
            ))}
          </select>
          <Link className="lp-nav-link" to="/login">
            {t.navCta}
          </Link>
          <Link className="lp-cta-link" to="/register">
            {t.navRegister || "Criar conta"}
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
          <Link className="lp-hero-cta" to="/demo">
            {t.heroDemo || "Experimentar demonstração"} →
          </Link>
          <Link className="lp-hero-secondary" to="/login">
            {t.heroCta}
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

      {/* Preços */}
      <section className="lp-section lp-pricing" id="precos">
        <div className="lp-section-head">
          <h2>{t.pricingTitle}</h2>
          <p>{t.pricingSub}</p>
        </div>
        <div className="lp-pricing-grid">
          {pricing.map((p) => (
            <article key={p.label} className="lp-price-card">
              <span className="lp-price-label">{p.label}</span>
              <p className="lp-price-value">
                {p.monthly}
                <span className="lp-price-unit">{t.pricingUnit}</span>
              </p>
            </article>
          ))}
        </div>
        <p className="lp-pricing-note">{t.pricingNote}</p>
        <Link className="lp-pricing-cta" to="/register">
          {t.ctaButton}
        </Link>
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

      <footer className="lp-footer">
        <p className="lp-footer-text">
          {t.footer} · © {year}
        </p>
        <nav className="lp-footer-links">
          <Link to="/termos">Termos de Serviço</Link>
          <Link to="/privacidade">Política de Privacidade</Link>
        </nav>
      </footer>

      <AIAssistant t={t} />
    </div>
  );
}
