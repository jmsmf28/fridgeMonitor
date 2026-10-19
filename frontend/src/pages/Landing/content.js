import { useState } from "react";

// Dicionário de texto i18n-pronto: cada idioma é um objeto plano.
// Adicionar um idioma novo = acrescentar a chave aqui (ex: 'fr') sem
// tocar nos componentes — prepara o terreno para uma futura escolha de idioma.
export const LANG = {
  "pt-PT": {
    navCta: "Entrar",
    contactNav: "Contacto",
    heroBadge: "Conformidade HACCP",
    heroTitle:
      "Monitoriza a temperatura das tuas arcas frigoríficas em tempo real",
    heroSub:
      "Sensor no frigorífico, painel em tempo real, alertas por WhatsApp e relatórios PDF — tudo o que precisas para a cadeia de frio.",
    heroCta: "Começar agora",
    heroHudTemp: "−18.2°C",
    heroHudLabel: "Conforme HACCP",
    featuresTitle: "Tudo o que precisas para a cadeia de frio",
    featuresSub: "Registo automático, conformidade HACCP e alertas na hora.",
    features: [
      {
        icon: "📱",
        title: "Alertas por WhatsApp",
        text: "Recebes uma mensagem assim que uma arca sai do intervalo seguro.",
      },
      {
        icon: "📄",
        title: "Relatórios HACCP em PDF",
        text: "Gera o registo mensal — leitura de manhã e de tarde, com coluna de conformidade.",
      },
      {
        icon: "🧊",
        title: "Múltiplas arcas",
        text: "Acompanha todas as arcas do restaurante num só painel, com histórico.",
      },
      {
        icon: "🔐",
        title: "Segurança por token",
        text: "Cada arca tem um token único e os dados do teu restaurante ficam isolados.",
      },
    ],
    howTitle: "Como funciona",
    howSub: "Do sensor ao telemóvel em três passos.",
    howSteps: [
      {
        title: "Sensor no frigorífico",
        text: "Um sensor lê a temperatura e envia-a de forma segura (HTTPS).",
      },
      {
        title: "Backend e base de dados",
        text: "O backend valida as leituras e guarda o histórico num banco de dados.",
      },
      {
        title: "Painel e alertas",
        text: "Vês tudo em tempo real e recebes alertas de WhatsApp quando algo sai do normal.",
      },
    ],
    contactTitle: "Fala connosco",
    contactSub: "Dúvidas, orçamentos ou ajuda com a instalação? Estamos aqui.",
    contactItems: [
      { icon: "✉️", label: "Email", value: "geral@fridgemonitor.pt" },
      { icon: "📱", label: "WhatsApp", value: "+351 926 415 585" },
      { icon: "📍", label: "Morada", value: "Lisboa, Portugal" },
    ],
    ctaTitle: "Pronto para começar?",
    ctaSub: "Cria a tua conta e regista a primeira arca em minutos.",
    ctaButton: "Criar conta",
    footer:
      "Sistema de Registo de Temperaturas — cadeia de frio em conformidade.",
    pricingTitle: "Preços simples, por número de arcas",
    pricingSub: "Subscrição mensal, sem compromisso. Equipamento orçado à parte.",
    pricingUnit: "€/mês",
    // `key` liga cada escalão ao que a API devolve (services/pricing.js): o
    // preço mostrado vem de lá, aqui fica só o texto traduzido.
    pricing: [
      { key: "tier1", label: "1–3 arcas", monthly: 29 },
      { key: "tier2", label: "4–10 arcas", monthly: 59 },
      { key: "tier3", label: "11–25 arcas", monthly: 99 },
    ],
    pricingNote:
      "14 dias de teste, sem cartão. Acima de 25 arcas, fala connosco para um orçamento à medida. O equipamento (sensor e instalação) é faturado separadamente.",
  },
  en: {
    navCta: "Log in",
    contactNav: "Contact",
    heroBadge: "HACCP compliance",
    heroTitle: "Monitor your fridge temperatures in real time",
    heroSub:
      "Sensor in the fridge, live dashboard, WhatsApp alerts and PDF reports — everything you need for the cold chain.",
    heroCta: "Get started",
    heroHudTemp: "−18.2°C",
    heroHudLabel: "HACCP compliant",
    featuresTitle: "Everything you need for the cold chain",
    featuresSub: "Automatic logging, HACCP compliance and instant alerts.",
    features: [
      {
        icon: "📱",
        title: "WhatsApp alerts",
        text: "Get a message as soon as a fridge goes out of its safe range.",
      },
      {
        icon: "📄",
        title: "HACCP PDF reports",
        text: "Generate the monthly log — morning and afternoon readings, with compliance column.",
      },
      {
        icon: "🧊",
        title: "Multiple fridges",
        text: "Track every fridge in the restaurant from a single dashboard, with history.",
      },
      {
        icon: "🔐",
        title: "Token security",
        text: "Each fridge has a unique token and your restaurant data stays isolated.",
      },
    ],
    howTitle: "How it works",
    howSub: "From sensor to phone in three steps.",
    howSteps: [
      {
        title: "Sensor in the fridge",
        text: "An sensor reads the temperature and sends it securely over HTTPS.",
      },
      {
        title: "Backend and database",
        text: "The backend validates the readings and stores the history in a database.",
      },
      {
        title: "Dashboard and alerts",
        text: "See everything in real time and get WhatsApp alerts when something is off.",
      },
    ],
    contactTitle: "Get in touch",
    contactSub: "Questions, quotes or installation help? We're here.",
    contactItems: [
      { icon: "✉️", label: "Email", value: "geral@fridgemonitor.pt" },
      { icon: "📱", label: "WhatsApp", value: "+351 926 415 585" },
      { icon: "📍", label: "Address", value: "Lisbon, Portugal" },
    ],
    ctaTitle: "Ready to get started?",
    ctaSub: "Create your account and register your first fridge in minutes.",
    ctaButton: "Create account",
    footer: "Temperature monitoring system — a compliant cold chain.",
    pricingTitle: "Simple pricing, by number of fridges",
    pricingSub: "Monthly subscription, no commitment. Equipment quoted separately.",
    pricingUnit: "€/month",
    pricing: [
      { key: "tier1", label: "1–3 fridges", monthly: 29 },
      { key: "tier2", label: "4–10 fridges", monthly: 59 },
      { key: "tier3", label: "11–25 fridges", monthly: 99 },
    ],
    pricingNote:
      "14-day trial, no card. Above 25 fridges, talk to us for a tailored quote. Equipment (sensor and installation) is billed separately.",
  },
};

const DEFAULT_LANG = "pt-PT";

export function useLang() {
  const [lang] = useState(() => {
    const nav = (navigator.language || "").toLowerCase();
    return nav.startsWith("en") ? "en" : DEFAULT_LANG;
  });
  return { t: LANG[lang] || LANG[DEFAULT_LANG], lang };
}
