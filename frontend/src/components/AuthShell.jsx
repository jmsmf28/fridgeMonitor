// Casca comum das páginas de autenticação (login, registo, confirmação,
// reposição de password). Mantém o mesmo enquadramento visual em todos.
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">❄️</div>
        <h1>{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}
