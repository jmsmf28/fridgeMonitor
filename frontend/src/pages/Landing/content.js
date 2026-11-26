import { useState, useEffect } from "react";

// Dicionário de texto i18n-pronto: cada idioma é um objeto plano.
// Português é o idioma padrão. Opções disponíveis: pt-PT, en, fr, es, de
export const LANG = {
  "pt-PT": {
    navCta: "Entrar",
    navRegister: "Criar conta",
    contactNav: "Contacto",
    heroBadge: "Conformidade HACCP",
    heroTitle:
      "Monitoriza a temperatura das tuas arcas frigoríficas em tempo real",
    heroSub:
      "Sensor na arca frigorífica, painel em tempo real, alertas por WhatsApp e relatórios PDF — tudo o que precisas para a cadeia de frio.",
    heroCta: "Começar agora",
    heroDemo: "Experimentar demonstração",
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
        title: "Sensor na arca frigorífica",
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
    pricingSub:
      "Subscrição mensal, sem compromisso. Equipamento orçado à parte.",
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
    navRegister: "Create account",
    contactNav: "Contact",
    heroBadge: "HACCP compliance",
    heroTitle: "Monitor your fridge temperatures in real time",
    heroSub:
      "Sensor in the fridge, live dashboard, WhatsApp alerts and PDF reports — everything you need for the cold chain.",
    heroCta: "Get started",
    heroDemo: "Try demo",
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
    pricingSub:
      "Monthly subscription, no commitment. Equipment quoted separately.",
    pricingUnit: "€/month",
    pricing: [
      { key: "tier1", label: "1–3 fridges", monthly: 29 },
      { key: "tier2", label: "4–10 fridges", monthly: 59 },
      { key: "tier3", label: "11–25 fridges", monthly: 99 },
    ],
    pricingNote:
      "14-day trial, no card. Above 25 fridges, talk to us for a tailored quote. Equipment (sensor and installation) is billed separately.",
  },
  fr: {
    navCta: "Se connecter",
    navRegister: "Créer un compte",
    contactNav: "Contact",
    heroBadge: "Conformité HACCP",
    heroTitle:
      "Surveillez la température de vos chambres froides en temps réel",
    heroSub:
      "Capteur dans le réfrigérateur, tableau de bord en temps réel, alertes WhatsApp et rapports PDF — tout ce dont vous avez besoin pour la chaîne du froid.",
    heroCta: "Commencer",
    heroDemo: "Essayer la démo",
    heroHudTemp: "−18.2°C",
    heroHudLabel: "Conforme HACCP",
    featuresTitle: "Tout ce dont vous avez besoin pour la chaîne du froid",
    featuresSub:
      "Enregistrement automatique, conformité HACCP et alertes instantanées.",
    features: [
      {
        icon: "📱",
        title: "Alertes WhatsApp",
        text: "Recevez un message dès qu'un réfrigérateur sort de la plage de sécurité.",
      },
      {
        icon: "📄",
        title: "Rapports HACCP en PDF",
        text: "Générez le journal mensuel — relevés matin et soir, avec colonne de conformité.",
      },
      {
        icon: "🧊",
        title: "Plusieurs chambres froides",
        text: "Suivez toutes vos chambres froides depuis un seul tableau de bord, avec historique.",
      },
      {
        icon: "🔐",
        title: "Sécurité par jeton",
        text: "Chaque chambre froide a un jeton unique et vos données restent isolées.",
      },
    ],
    howTitle: "Comment ça fonctionne",
    howSub: "Du capteur au téléphone en trois étapes.",
    howSteps: [
      {
        title: "Capteur dans le réfrigérateur",
        text: "Un capteur mesure la température et l'envoie de manière sécurisée via HTTPS.",
      },
      {
        title: "Backend et base de données",
        text: "Le backend valide les relevés et stocke l'historique dans une base de données.",
      },
      {
        title: "Tableau de bord et alertes",
        text: "Visualisez tout en temps réel et recevez des alertes WhatsApp en cas de problème.",
      },
    ],
    contactTitle: "Contactez-nous",
    contactSub: "Questions, devis ou aide à l'installation ? Nous sommes là.",
    contactItems: [
      { icon: "✉️", label: "Email", value: "geral@fridgemonitor.pt" },
      { icon: "📱", label: "WhatsApp", value: "+351 926 415 585" },
      { icon: "📍", label: "Adresse", value: "Lisbonne, Portugal" },
    ],
    ctaTitle: "Prêt à commencer ?",
    ctaSub:
      "Créez votre compte et enregistrez votre première chambre froide en quelques minutes.",
    ctaButton: "Créer un compte",
    footer:
      "Système de surveillance de température — chaîne du froid conforme.",
    pricingTitle: "Tarifs simples, par nombre de chambres froides",
    pricingSub:
      "Abonnement mensuel, sans engagement. Équipement devisé séparément.",
    pricingUnit: "€/mois",
    pricing: [
      { key: "tier1", label: "1–3 chambres froides", monthly: 29 },
      { key: "tier2", label: "4–10 chambres froides", monthly: 59 },
      { key: "tier3", label: "11–25 chambres froides", monthly: 99 },
    ],
    pricingNote:
      "Essai de 14 jours, sans carte bancaire. Au-delà de 25 chambres froides, contactez-nous pour un devis personnalisé. L'équipement (capteur et installation) est facturé séparément.",
  },
  es: {
    navCta: "Iniciar sesión",
    navRegister: "Crear cuenta",
    contactNav: "Contacto",
    heroBadge: "Conformidad HACCP",
    heroTitle:
      "Monitoriza la temperatura de tus cámaras frigoríficas en tiempo real",
    heroSub:
      "Sensor en el frigorífico, panel en tiempo real, alertas por WhatsApp e informes PDF — todo lo que necesitas para la cadena de frío.",
    heroCta: "Empezar ahora",
    heroDemo: "Probar demostración",
    heroHudTemp: "−18.2°C",
    heroHudLabel: "Conforme HACCP",
    featuresTitle: "Todo lo que necesitas para la cadena de frío",
    featuresSub:
      "Registro automático, conformidad HACCP y alertas al instante.",
    features: [
      {
        icon: "📱",
        title: "Alertas por WhatsApp",
        text: "Recibe un mensaje en cuanto una cámara salga del rango seguro.",
      },
      {
        icon: "📄",
        title: "Informes HACCP en PDF",
        text: "Genera el registro mensual — lecturas de mañana y tarde, con columna de conformidad.",
      },
      {
        icon: "🧊",
        title: "Múltiples cámaras",
        text: "Controla todas las cámaras del restaurante desde un solo panel, con historial.",
      },
      {
        icon: "🔐",
        title: "Seguridad por token",
        text: "Cada cámara tiene un token único y los datos de tu restaurante están aislados.",
      },
    ],
    howTitle: "Cómo funciona",
    howSub: "Del sensor al móvil en tres pasos.",
    howSteps: [
      {
        title: "Sensor en el frigorífico",
        text: "Un sensor lee la temperatura y la envía de forma segura por HTTPS.",
      },
      {
        title: "Backend y base de datos",
        text: "El backend valida las lecturas y guarda el historial en una base de datos.",
      },
      {
        title: "Panel y alertas",
        text: "Visualiza todo en tiempo real y recibe alertas por WhatsApp cuando algo salga de lo normal.",
      },
    ],
    contactTitle: "Contacta con nosotros",
    contactSub:
      "¿Dudas, presupuestos o ayuda con la instalación? Estamos aquí.",
    contactItems: [
      { icon: "✉️", label: "Email", value: "geral@fridgemonitor.pt" },
      { icon: "📱", label: "WhatsApp", value: "+351 926 415 585" },
      { icon: "📍", label: "Dirección", value: "Lisboa, Portugal" },
    ],
    ctaTitle: "¿Listo para empezar?",
    ctaSub: "Crea tu cuenta y registra tu primera cámara en minutos.",
    ctaButton: "Crear cuenta",
    footer:
      "Sistema de monitorización de temperatura — cadena de frío conforme.",
    pricingTitle: "Precios sencillos, por número de cámaras",
    pricingSub:
      "Suscripción mensual, sin compromiso. Equipamiento presupuestado por separado.",
    pricingUnit: "€/mes",
    pricing: [
      { key: "tier1", label: "1–3 cámaras", monthly: 29 },
      { key: "tier2", label: "4–10 cámaras", monthly: 59 },
      { key: "tier3", label: "11–25 cámaras", monthly: 99 },
    ],
    pricingNote:
      "Prueba de 14 días, sin tarjeta. Más de 25 cámaras, contáctanos para un presupuesto a medida. El equipamiento (sensor e instalación) se factura por separado.",
  },
  de: {
    navCta: "Anmelden",
    navRegister: "Konto erstellen",
    contactNav: "Kontakt",
    heroBadge: "HACCP-Konformität",
    heroTitle: "Überwachen Sie die Temperatur Ihrer Kühlgeräte in Echtzeit",
    heroSub:
      "Sensor im Kühlschrank, Live-Dashboard, WhatsApp-Benachrichtigungen und PDF-Berichte — alles, was Sie für die Kühlkette benötigen.",
    heroCta: "Jetzt starten",
    heroDemo: "Demo testen",
    heroHudTemp: "−18.2°C",
    heroHudLabel: "HACCP-konform",
    featuresTitle: "Alles für Ihre Kühlkette",
    featuresSub:
      "Automatische Protokollierung, HACCP-Konformität und Sofortwarnungen.",
    features: [
      {
        icon: "📱",
        title: "WhatsApp-Benachrichtigungen",
        text: "Erhalten Sie eine Nachricht, sobald ein Kühlgerät den sicheren Bereich verlässt.",
      },
      {
        icon: "📄",
        title: "HACCP-PDF-Berichte",
        text: "Erstellen Sie das Monatsprotokoll — Morgen- und Abendmessungen mit Konformitätsspalte.",
      },
      {
        icon: "🧊",
        title: "Mehrere Kühlgeräte",
        text: "Verfolgen Sie alle Kühlgeräte in einem Restaurant über ein Dashboard mit Verlauf.",
      },
      {
        icon: "🔐",
        title: "Tokensicherheit",
        text: "Jedes Kühlgerät hat einen eindeutigen Token und Ihre Restaurantdaten sind getrennt.",
      },
    ],
    howTitle: "So funktioniert es",
    howSub: "Vom Sensor zum Telefon in drei Schritten.",
    howSteps: [
      {
        title: "Sensor im Kühlschrank",
        text: "Ein Sensor misst die Temperatur und sendet sie sicher über HTTPS.",
      },
      {
        title: "Backend und Datenbank",
        text: "Das Backend validiert die Messwerte und speichert den Verlauf in einer Datenbank.",
      },
      {
        title: "Dashboard und Benachrichtigungen",
        text: "Sehen Sie alles in Echtzeit und erhalten Sie WhatsApp-Warnungen, wenn etwas nicht stimmt.",
      },
    ],
    contactTitle: "Kontaktieren Sie uns",
    contactSub:
      "Fragen, Angebote oder Installationshilfe? Wir sind für Sie da.",
    contactItems: [
      { icon: "✉️", label: "E-Mail", value: "geral@fridgemonitor.pt" },
      { icon: "📱", label: "WhatsApp", value: "+351 926 415 585" },
      { icon: "📍", label: "Adresse", value: "Lissabon, Portugal" },
    ],
    ctaTitle: "Bereit loszulegen?",
    ctaSub:
      "Erstellen Sie Ihr Konto und registrieren Sie Ihr erstes Kühlgerät in wenigen Minuten.",
    ctaButton: "Konto erstellen",
    footer: "Temperaturüberwachungssystem — Konforme Kühlkette.",
    pricingTitle: "Einfache Preise, nach Anzahl der Kühlgeräte",
    pricingSub:
      "Monatsabonnement, keine Verpflichtung. Ausrüstung separat angeboten.",
    pricingUnit: "€/Monat",
    pricing: [
      { key: "tier1", label: "1–3 Kühlgeräte", monthly: 29 },
      { key: "tier2", label: "4–10 Kühlgeräte", monthly: 59 },
      { key: "tier3", label: "11–25 Kühlgeräte", monthly: 99 },
    ],
    pricingNote:
      "14-tägige Testversion, keine Karte. Über 25 Kühlgeräte kontaktieren Sie uns für ein maßgeschneidertes Angebot. Ausrüstung (Sensor und Installation) wird separat in Rechnung gestellt.",
  },
};

const DEFAULT_LANG = "pt-PT";

export function useLang() {
  const [lang, setLang] = useState(() => {
    // Por defeito português. Pode ser alterado via localStorage
    const saved = localStorage.getItem("fridgemonitor-lang");
    if (saved && LANG[saved]) return saved;
    // Fallback apenas se não houver preferência guardada
    return DEFAULT_LANG;
  });

  useEffect(() => {
    if (lang) {
      localStorage.setItem("fridgemonitor-lang", lang);
    }
  }, [lang]);

  return {
    t: LANG[lang] || LANG[DEFAULT_LANG],
    lang,
    setLang,
    availableLangs: Object.keys(LANG),
  };
}
