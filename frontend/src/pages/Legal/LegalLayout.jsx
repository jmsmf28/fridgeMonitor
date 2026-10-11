import { Link } from 'react-router-dom';

// Moldura comum dos documentos legais (Termos e Privacidade): cabeçalho com
// marca e caminho de volta, corpo em prosa de largura de leitura confortável.
export default function LegalLayout({ title, updated, children }) {
  return (
    <div className="legal-page">
      <header className="legal-header">
        <Link className="legal-brand" to="/">
          <span aria-hidden="true">❄️</span> FridgeMonitor
        </Link>
        <Link className="legal-back" to="/">
          ← Voltar ao início
        </Link>
      </header>

      <main className="legal-body">
        <h1>{title}</h1>
        <p className="legal-updated">Última atualização: {updated}</p>
        {children}
      </main>

      <footer className="legal-footer">
        <Link to="/termos">Termos de Serviço</Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacidade">Política de Privacidade</Link>
      </footer>
    </div>
  );
}
