import jwt from 'jsonwebtoken';

// Protege rotas que só o dono do restaurante (autenticado via JWT) pode aceder
export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token em falta.' });
  }

  const token = header.split(' ')[1];

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { userId, restaurantId, role }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido ou expirado.' });
  }
}

// Garante que o utilizador só acede a dados do SEU restaurante,
// mesmo que tente adivinhar IDs de outros restaurantes na URL.
export function scopeToOwnRestaurant(req, res, next) {
  const requestedRestaurantId = Number(req.params.restaurantId);
  if (requestedRestaurantId && requestedRestaurantId !== req.user.restaurantId) {
    return res.status(403).json({ error: 'Sem permissão para este restaurante.' });
  }
  next();
}

// Garante que o utilizador é administrador (is_admin no payload do JWT).
// Usar assim: router.use(requireAuth, requireAdmin) — requireAuth já
// popula req.user a partir do token.
export function requireAdmin(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ error: 'Sem permissão de administrador.' });
  }
  next();
}
