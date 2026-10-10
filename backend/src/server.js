import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import dotenv from 'dotenv';

import authRoutes from './routes/auth.js';
import deviceRoutes from './routes/devices.js';
import temperatureRoutes from './routes/temperatures.js';
import reportRoutes from './routes/reports.js';
import restaurantRoutes from './routes/restaurant.js';

dotenv.config();

const app = express();

// Segurança de headers HTTP (CSP, HSTS, etc.)
app.use(helmet());

// Em produção, TLS termina normalmente num reverse proxy (nginx / Caddy / Let's Encrypt)
// à frente desta app Node — ver README para configuração de HTTPS.
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || '*' }));
app.use(express.json({ limit: '10kb' })); // payload pequeno é suficiente para leituras de sensores

app.use('/api/auth', authRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api', temperatureRoutes); // /api/readings e /api/devices/:id/logs
app.use('/api', reportRoutes);      // /api/devices/:id/report/pdf
app.use('/api/restaurant', restaurantRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Handler de erros genérico — nunca vazar detalhes internos ao cliente
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Erro interno do servidor.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API a correr na porta ${PORT}`));
