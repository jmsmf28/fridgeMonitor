# Sistema de Registo de Temperaturas de Arcas Frigoríficas

Arquitetura: **ESP32 (sensor) → Backend Node.js/Express + PostgreSQL → Frontend React**

```
[ESP32 + DS18B20] --HTTPS/TLS--> [Backend Express] --SQL--> [PostgreSQL]
                                        ^
                                        | JWT (login do utilizador)
                                        |
                                 [Frontend React]
```

## 1. Base de dados

```bash
createdb temp_monitor
psql temp_monitor -f backend/src/models/schema.sql
```

## 2. Backend

```bash
cd backend
npm install
cp .env.example .env
# edita .env: DATABASE_URL, JWT_SECRET (gera com: openssl rand -hex 64)
npm run dev
```

**Se já tinhas a base de dados criada antes** (com o esquema original), corre a migração:

```bash
psql temp_monitor -f backend/src/models/migration_001_haccp_whatsapp.sql
& "C:\Programas\PostgreSQL\18\bin\psql.exe" -U postgres -d temp_monitor -f backend/src/models/migration_001_haccp_whatsapp.sql
```

### Configurar alertas por WhatsApp (Twilio)

1. Cria uma conta gratuita em [twilio.com](https://www.twilio.com) e ativa o **WhatsApp Sandbox** em Messaging → Try it out → Send a WhatsApp message (para testes; para produção precisas de aprovação do número comercial).
2. Copia `Account SID` e `Auth Token` do dashboard da Twilio para o `.env`:
   ```
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=o_teu_auth_token
   TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
   ```
3. No sandbox, cada destinatário tem de enviar a palavra-código (ex: `join palavra-chave`) para o número da Twilio uma vez, para autorizar receber mensagens.
4. No frontend, no botão **"📱 Alertas WhatsApp"** do dashboard, guarda o número do restaurante no formato internacional (ex: `+351912345678`).
5. Sem estas variáveis configuradas, o sistema continua a funcionar normalmente — só regista o aviso na consola do backend em vez de enviar a mensagem.

Cria a primeira conta e restaurante:

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"dono@restaurante.pt","password":"passwordForte123","restaurantName":"O Tasco"}'
```

Autentica-te e regista a primeira arca (usa o token JWT devolvido pelo login):

```bash
curl -X POST http://localhost:3000/api/devices \
  -H "Authorization: Bearer SEU_JWT" \
  -H "Content-Type: application/json" \
  -d '{"name":"Arca 1 - Cozinha","minTemp":-25,"maxTemp":8}'
```

Guarda o `device_token` devolvido — vai para o firmware do ESP32.

## 3. Firmware ESP32

1. Abre `firmware/esp32_sensor.ino` no Arduino IDE.
2. Instala as bibliotecas: `OneWire`, `DallasTemperature`, `ArduinoJson`.
3. Preenche `WIFI_SSID`, `WIFI_PASSWORD`, `SERVER_HOST` e `DEVICE_TOKEN` (o token gerado no passo anterior).
4. Cola o certificado raiz Let's Encrypt (ISRG Root X1) em `ROOT_CA`.
5. Faz upload para o ESP32. Confere no Serial Monitor que as leituras estão a ser enviadas.

## 4. Frontend

```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:3000" > .env
npm run dev
```

Acede a `http://localhost:5173`, faz login e vê as arcas.

## 5. Deploy em produção (resumo)

- **Backend**: corre atrás de um reverse proxy (nginx ou Caddy) com **Let's Encrypt** a terminar TLS. Nunca expor a porta 3000 diretamente à internet sem HTTPS.
- **PostgreSQL**: usa uma instância gerida (RDS, Supabase, etc.) ou protege a tua própria com firewall + password forte.
- **Frontend**: `npm run build` e serve os ficheiros estáticos (Vercel, Netlify, ou o mesmo nginx do backend).
- **ESP32**: garante que o Wi-Fi do restaurante consegue alcançar o domínio do backend por HTTPS (porta 443 aberta).

---

## Considerações de Segurança já implementadas

| Medida                                                                           | Onde                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **JWT** para autenticação de utilizadores, com expiração                         | `backend/src/routes/auth.js`, `middleware/auth.js`                  |
| **Device Token único por arca** (não apenas um ID)                               | `backend/src/routes/devices.js`, `middleware/deviceAuth.js`         |
| **Rotação de device token** se um dispositivo for comprometido                   | `POST /api/devices/:id/rotate-token`                                |
| **HTTPS/TLS obrigatório** — ESP32 valida o certificado do servidor               | `firmware/esp32_sensor.ino` (`setCACert`)                           |
| **Rate limiting** (login, API, ingestão de sensores)                             | `backend/src/middleware/rateLimiter.js`                             |
| **Sanitização/validação de leituras** (rejeita valores fisicamente implausíveis) | `backend/src/routes/temperatures.js` (`PLAUSIBLE_MIN/MAX`)          |
| **Password hashing** com bcrypt (custo 12)                                       | `backend/src/routes/auth.js`                                        |
| **Headers de segurança HTTP** (helmet)                                           | `backend/src/server.js`                                             |
| **Isolamento por restaurante** (um utilizador nunca vê dados de outro)           | `scopeToOwnRestaurant`, filtros `restaurant_id` em todas as queries |

## Conformidade HACCP

- **Intervalos automáticos**: ao criar uma arca, escolhes "Refrigeração" (0°C–5°C) ou "Congelação" (≤ -18°C) e os limites HACCP são aplicados automaticamente — podes ajustar manualmente se necessário.
- **Relatório PDF mensal**: o botão "📄 Registo HACCP (PDF do mês)" em cada arca gera um documento com uma linha por dia, leitura de manhã e de tarde (cobrindo a exigência de registo mínimo duas vezes por dia), e uma coluna de conformidade que assinala a vermelho os dias fora do intervalo seguro. Gerado em `backend/src/services/pdfReport.js`.
- **Alertas em tempo real por WhatsApp**: quando uma leitura sai do intervalo configurado, o backend envia uma mensagem automática (via Twilio) para o número do restaurante, com regra de "cooldown" — só reenvia quando a situação for resolvida e voltar a ocorrer, evitando spam. Ver `backend/src/services/whatsapp.js` e o bloco de alertas em `routes/temperatures.js`.

## Próximos passos para escalar

1. **WebSockets (Socket.IO)**: substituir o polling de 30s do dashboard por push em tempo real quando chega uma nova leitura.
2. **Retenção/agregação de dados**: criar um job (ex: `pg_cron` ou cron externo) que agrega leituras antigas em médias horárias, mantendo o histórico completo apenas nos últimos X dias.
3. **Multi-utilizador por restaurante**: já existe `role` na tabela `users` — falta o CRUD de convite de funcionários.
4. **Calibração de sensores**: adicionar um campo de "última calibração" por arca, com aviso quando estiver a expirar — atualmente é uma nota manual no rodapé do PDF.
