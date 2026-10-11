// Carrega o .env ANTES de qualquer outro import: módulos como
// services/stripe.js leem variáveis de ambiente no corpo do módulo (avaliado
// logo no arranque), por isso a ordem aqui importa.
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';

import authRoutes from './routes/auth.js';
import deviceRoutes from './routes/devices.js';
import temperatureRoutes from './routes/temperatures.js';
import reportRoutes from './routes/reports.js';
import restaurantRoutes from './routes/restaurant.js';
import adminRoutes from './routes/admin.js';
import billingRoutes, { webhookHandler } from './routes/billing.js';
import { tickAllDemos, purgeExpiredDemos } from './services/demo.js';
import { purgeStripeEvents } from './services/subscriptions.js';

const app = express();

// Segurança de headers HTTP (CSP, HSTS, etc.)
app.use(helmet());

// Em produção, TLS termina normalmente num reverse proxy (nginx / Caddy / Let's Encrypt)
// à frente desta app Node — ver README para configuração de HTTPS.
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || '*' }));

// Webhook do Stripe — TEM de receber o corpo cru para verificar a assinatura,
// por isso é montado ANTES do express.json() global abaixo.
app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), webhookHandler);

app.use(express.json({ limit: '10kb' })); // payload pequeno é suficiente para leituras de sensores

app.use('/api/auth', authRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api', temperatureRoutes); // /api/readings e /api/devices/:id/logs
app.use('/api', reportRoutes);      // /api/devices/:id/report/pdf
app.use('/api/restaurant', restaurantRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/billing', billingRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Handler de erros genérico — nunca vazar detalhes internos ao cliente
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Erro interno do servidor.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API a correr na porta ${PORT}`));

// As contas de demonstração recebem uma leitura simulada a cada poucos minutos,
// para o dashboard parecer ativo enquanto o cliente testa. Corre no processo
// (assume uma única instância — ver services/demo.js).
const DEMO_TICK_MS = 5 * 60 * 1000;
setInterval(() => {
  tickAllDemos().catch((err) => console.error('[demo] tick falhou:', err));
}, DEMO_TICK_MS);

// Limpeza periódica: apaga demonstrações expiradas (com período de tolerância) e
// os registos de idempotência de webhooks antigos. Corre de hora a hora — é
// trabalho de manutenção, não precisa da cadência do tick acima.
const CLEANUP_MS = 60 * 60 * 1000;
setInterval(() => {
  purgeExpiredDemos().catch((err) => console.error('[demo] limpeza falhou:', err));
  purgeStripeEvents().catch((err) => console.error('[stripe] limpeza falhou:', err));
}, CLEANUP_MS);
