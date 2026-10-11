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

### Painel de Admin

O **admin é um super-utilizador**: não é dono de nenhum restaurante nem tem arcas
próprias — administra os clientes da aplicação sem ser um cliente. Por isso o
`users.restaurant_id` fica a `NULL` para a conta de admin.

Para acederes ao **painel de admin** (ver todos os clientes, criar clientes e arcas), aplica as duas migrações e marca o teu utilizador como admin:

```bash
psql temp_monitor -f backend/src/models/migration_002_admin.sql
psql temp_monitor -f backend/src/models/migration_003_admin_no_restaurant.sql
psql temp_monitor -c "UPDATE users SET is_admin=TRUE, restaurant_id=NULL WHERE email='<o-teu-email>';"
```

Para o **emparelhamento de arcas** (ver secção 3), aplica também:

```bash
psql temp_monitor -f backend/src/models/migration_004_device_pairing.sql
```

> A `migration_003` torna `users.restaurant_id` opcional (NULL = utilizador de
> administração). Se já tinhas criado o admin com um restaurante, o `UPDATE`
> acima desliga-o desse restaurante — podes depois apagar o restaurante
> placeholder se ele não tiver arcas.

Para o **auto-registo + subscrições** (ver secção 2.1), aplica:

```bash
psql temp_monitor -f backend/src/models/migration_005_subscriptions.sql
psql temp_monitor -f backend/src/models/migration_006_email_verification.sql
psql temp_monitor -f backend/src/models/migration_007_webhook_events.sql
psql temp_monitor -f backend/src/models/migration_008_consent.sql
psql temp_monitor -f backend/src/models/migration_009_restaurant_profile.sql
```

Depois, ao entrar com essa conta, vais direto para o **Painel de Admin** (rota `/admin`).
Só administradores conseguem aceder — a API rejeita os restantes com `403`.

### 2.1 Auto-registo, confirmação de email e subscrições

O cliente pode criar a conta sozinho (`/register` no frontend ou `POST /api/auth/register`).
O registo cria o restaurante e o dono, mas **não devolve token**: a conta fica
*pendente* até o email ser confirmado. Envia-se um link de confirmação
(`/verify-email?token=…`, válido 24 h) e o login responde `403 EMAIL_NOT_VERIFIED`
enquanto isso não acontecer. Contas anteriores a esta migração ficam marcadas como
verificadas (grandfathering), para não bloquear acessos existentes.

```bash
# Registo — devolve { "pending": true } (sem token)
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"dono@restaurante.pt","password":"passwordForte123","restaurantName":"O Tasco","acceptedTerms":true}'

# Login (só depois de confirmar o email)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"dono@restaurante.pt","password":"passwordForte123"}'
```

O registo **exige** `acceptedTerms: true` (checkbox no `/register`); sem isso devolve
`400`. A data/hora e a versão aceite ficam gravadas em `users.accepted_terms_at` /
`accepted_terms_version` (migração 008) — prova do consentimento RGPD. Os documentos
estão em `/termos` e `/privacidade` (frontend: `src/pages/Legal/`). **Têm placeholders
`[NOME DA EMPRESA]` etc. que precisam de ser preenchidos antes de publicar.**

**Recuperação de password:** `POST /api/auth/forgot-password` envia um link
(`/reset-password?token=…`, válido 1 h) e responde sempre `200` — não revela se o
email existe. O token fica inutilizável depois de usado (fica ligado ao hash
atual da password).

**Reenvio da confirmação:** `POST /api/auth/resend-verification` envia um novo
link de confirmação. Responde sempre `200` e só envia se a conta existir e ainda
estiver por confirmar — não revela se o email está registado nem o seu estado. No
frontend, quando o login falha com `EMAIL_NOT_VERIFIED`, o ecrã de entrada mostra
a opção "Reenviar email de confirmação".

**Modo demonstração:** `POST /api/auth/demo` cria um restaurante de exemplo com
duas arcas e leituras simuladas, válido 14 dias e sem cartão, e envia as
credenciais por email. No frontend, a rota `/demo` faz isto. Sem provedor de
email configurado, o backend devolve as credenciais na própria resposta (só em
desenvolvimento), para não bloquear o teste.

As demonstrações recebem uma leitura simulada a cada 5 minutos (para o dashboard
não aparecer parado). De hora a hora, um job apaga as demonstrações expiradas há
mais de 3 dias — os dados associados caem por `ON DELETE CASCADE`. **Só apaga
contas `demo`**: uma conta self-service expirada é um cliente em potencial e
nunca é removida automaticamente.

**Faturação (Stripe).** O estado da subscrição vive em `restaurants`
(`stripe_customer_id`, `stripe_subscription_id`, `subscription_status`,
`current_period_end`):

| Endpoint | Efeito |
| --- | --- |
| `GET /api/billing/plans` | **Público.** Escalões de preço (usado pela landing) |
| `GET /api/billing/status` | Estado legível (`active`, `isDemo`, `currentPeriodEnd`, `plan`) do restaurante do utilizador |
| `POST /api/billing/checkout` | Devolve o URL do Checkout Session da subscrição |
| `POST /api/billing/portal` | Devolve o URL do Billing Portal (gerir/cancelar) |
| `POST /api/billing/webhook` | Eventos do Stripe (montado com corpo cru, **antes** do `express.json`) |

**Escalões** (fonte única em `backend/src/services/pricing.js`): 29 €/mês (1–3 arcas),
59 €/mês (4–10) e 99 €/mês (11–25). Acima de 25 arcas é sob consulta. O checkout escolhe
o preço pelo nº de arcas atual e, quando esse nº muda, `syncSubscriptionTier` ajusta a
subscrição existente (proporcional). O **equipamento** não é tratado pelo código: emite-se
uma fatura avulsa no painel Stripe aquando da instalação.

Para ativar, preenche no `.env`:

```
STRIPE_SECRET_KEY=sk_live_...    # ou sk_test_... em desenvolvimento
STRIPE_PRICE_TIER1=price_...     # 1–3 arcas  (29 €/mês)
STRIPE_PRICE_TIER2=price_...     # 4–10 arcas (59 €/mês)
STRIPE_PRICE_TIER3=price_...     # 11–25 arcas (99 €/mês)
STRIPE_WEBHOOK_SECRET=whsec_...  # endpoint /api/billing/webhook
```

Em desenvolvimento, encaminha os eventos com a CLI do Stripe:

```bash
stripe listen --forward-to localhost:3000/api/billing/webhook
```

Sem `STRIPE_SECRET_KEY`, o pagamento fica desativado (`GET /status` responde
`configured:false`, checkout/portal respondem `503`) e a app continua funcional —
útil em desenvolvimento e enquanto não há cobrança a clientes.

**Idempotência dos webhooks.** O Stripe reentrega eventos (retentativas
automáticas, reenvios manuais do painel). O webhook grava cada `event.id` na
tabela `stripe_events` (migração 007) antes de o processar: uma reentrega do
mesmo evento é confirmada sem voltar a escrever no restaurante. Se o
processamento falhar, a marca é removida para a retentativa seguinte poder
correr. Os registos com mais de 30 dias são apagados por um job de manutenção.

**Período de teste e bloqueio de acesso.** Cada registo novo começa em
`trialing` durante 14 dias. Quando o período termina (ou um pagamento falha), as
rotas de dados do dono respondem **`402 SUBSCRIPTION_INACTIVE`** e o frontend
mostra o ecrã de ativação em vez do dashboard. A **ingestão de leituras
(`POST /api/readings`) continua sempre a funcionar** — assim não há buracos no
registo HACCP do cliente, e o histórico completo aparece assim que ele retoma a
subscrição. O bloqueio só se aplica quando o Stripe está configurado (sem
chaves, não há forma de pagar e o acesso fica aberto). Contas `admin` e
`status IS NULL` (clientes anteriores à faturação) não são afetadas.

Teste rápido do fluxo completo (com o backend a correr):

```bash
cd backend
node scripts/smoke-selfservice.mjs
```

Cria conta, confirma o bloqueio sem verificação, valida o email, testa
`forgot-password`, cria uma demonstração e confirma os endpoints de billing —
apagando os dados de teste no fim.

### Email transacional (Resend)

Confirmação de conta, reposição de password e credenciais de demonstração são
enviadas pela **API HTTPS do Resend** ([resend.com](https://resend.com)).
Configura no `.env`:

```
RESEND_API_KEY=re_...
RESEND_FROM="FridgeMonitor <onboarding@resend.dev>"
```

Enquanto não verificares um domínio próprio no Resend, o remetente tem de ser
`onboarding@resend.dev` e **só podes enviar para o email da tua conta Resend** —
os outros destinatários são recusados com `403`. Para enviar a clientes reais,
adiciona e verifica o teu domínio em Resend → Domains (aí o `RESEND_FROM` passa
a usar esse domínio).

Sem `RESEND_API_KEY`, os emails são escritos no log da consola em vez de
enviados — conveniente para desenvolver localmente sem provedor.

> Nota (Windows/AVG): se um antivírus intercetar o TLS, os pedidos HTTPS podem
> falhar com "unable to verify the first certificate". A entrega pela API do
> Resend já funciona com a CA normal do sistema; é o **SMTP** (`smtp.resend.com`)
> que é re-assinado por uma raiz "Untrusted" do AVG — por isso usamos a API e não
> o SMTP.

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

Autentica-te e regista a primeira arca (usa o token JWT devolvido pelo login — depois de confirmares o email, no caso de contas self-service):

```bash
curl -X POST http://localhost:3000/api/devices \
  -H "Authorization: Bearer SEU_JWT" \
  -H "Content-Type: application/json" \
  -d '{"name":"Arca 1 - Cozinha","minTemp":-25,"maxTemp":8}'
```

Guarda o `device_token` devolvido — vai para o firmware do ESP32.

## 3. Firmware ESP32

1. Abre `firmware/esp32_sensor.ino` no Arduino IDE.
2. Instala as bibliotecas: `WiFiManager`, `OneWire`, `DallasTemperature`, `ArduinoJson`.
3. Preenche `SERVER_HOST` e `DEVICE_TOKEN` (o token de fábrica gerado no painel de admin). **O WiFi não se define no código** — o dono configura-o no primeiro arranque através do portal "FridgeMonitor-Setup".
4. Cola o certificado raiz Let's Encrypt (ISRG Root X1) em `ROOT_CA`.
5. Faz upload para o ESP32. Confere no Serial Monitor que as leituras estão a ser enviadas.

### Emparelhamento de arcas (auto-instalação pelo cliente)

O fluxo de fábrica separa o **segredo do dispositivo** do **código do cliente**:

- No painel de admin, "Provisionar arca (fábrica)" gera um `device_token` (grava-se no firmware) e um `pairing_code` curto (imprime-se na etiqueta do equipamento). A arca fica sem dono.
- O cliente recebe a arca, liga-a (configura o WiFi pelo portal), e introduz o **código da etiqueta** no dashboard em "🔗 Emparelhar arca". A arca passa a ser dele.
- O `device_token` nunca chega ao cliente — o código de emparelhamento é consumido no emparelhamento (uso único).

Enquanto uma arca não estiver emparelhada, as leituras que envia são recebidas mas ignoradas (HTTP `409`), e não geram dados nem alertas.

## 4. Frontend

```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:3000" > .env
npm run dev
```

Acede a `http://localhost:5173`. A landing tem as entradas para o novo fluxo
self-service:

- **Experimentar demonstração** (`/demo`) — cria uma conta de exemplo de 14 dias.
- **Criar conta** (`/register`) — registo normal, com confirmação de email.
- **Login** (`/login`) — com ligações para *criar conta*, *recuperar password* e *demonstração*.
- `/verify-email`, `/forgot-password` e `/reset-password` — páginas dos links enviados por email.

Já autenticado, o dashboard mostra a faixa de **Subscrição** (estado + botões
*Ativar subscrição* / *Gerir subscrição*), que só aparece quando o Stripe está
configurado no backend.

## 5. Deploy em produção

Guião passo-a-passo completo numa **VM Oracle Cloud Always Free** (gratuita, sempre ligada,
uso comercial): **[`docs/DEPLOY-ORACLE.md`](docs/DEPLOY-ORACLE.md)** — também em PDF
(`FridgeMonitor-Deploy-Oracle.pdf`, gerado por `backend/scripts/generate-deploy-pdf.mjs`).
Cobre o domínio próprio, nginx + Let's Encrypt, PostgreSQL, systemd, firewall da Oracle e backups.

Resumo:

- **Backend**: corre atrás de um reverse proxy (nginx ou Caddy) com **Let's Encrypt** a terminar TLS. Nunca expor a porta 3000 diretamente à internet sem HTTPS.
- **PostgreSQL**: usa uma instância gerida (RDS, Supabase, Neon) ou protege a tua própria com firewall + password forte.
- **Frontend**: `npm run build` e serve os ficheiros estáticos com o mesmo nginx do backend ou na **Cloudflare Pages / Netlify**. Evita o plano Hobby da Vercel — é restrito a uso **não-comercial**.
- **Domínio**: um único domínio (same-origin) simplifica tudo — o nginx serve o frontend e faz proxy de `/api` para o Node (sem CORS). Define `VITE_API_URL=https://o-teu-dominio.pt` no *build* do frontend.
- **ESP32**: garante que o Wi-Fi do restaurante alcança o domínio do backend por HTTPS (porta 443 aberta). O certificado Let's Encrypt sai da raiz **ISRG Root X1**, que o firmware já valida.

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
