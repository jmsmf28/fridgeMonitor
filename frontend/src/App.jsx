import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login';
import Register from './components/Register';
import VerifyEmail from './components/VerifyEmail';
import ForgotPassword from './components/ForgotPassword';
import ResetPassword from './components/ResetPassword';
import Demo from './components/Demo';
import Dashboard from './components/Dashboard';
import AdminBoard from './components/AdminBoard';
import Landing from './pages/Landing/Landing';
import Terms from './pages/Legal/Terms';
import Privacy from './pages/Legal/Privacy';
import './index.css';

function ProtectedRoute({ children }) {
  const isAuthenticated = Boolean(sessionStorage.getItem('token'));
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

// Só administradores. Isto é apenas UI — a autorização real é feita no backend
// (requireAdmin); aqui só evitamos mostrar a página a quem não é admin.
function AdminRoute({ children }) {
  const authed = Boolean(sessionStorage.getItem('token'));
  const admin = sessionStorage.getItem('isAdmin') === '1';
  if (!authed) return <Navigate to="/login" replace />;
  return admin ? children : <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/demo" element={<Demo />} />
        <Route path="/termos" element={<Terms />} />
        <Route path="/privacidade" element={<Privacy />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminBoard />
            </AdminRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
