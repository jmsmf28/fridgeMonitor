# Guião de Deploy em Produção — Oracle Cloud Always Free

Este documento leva o FridgeMonitor do portátil para um servidor real, **a custo zero**,
numa VM **Oracle Cloud Always Free** (Ampere A1). No fim fica:

```
ESP32 ──HTTPS(443)──▶ ┌─────────── nginx (TLS Let's Encrypt) ───────────┐
                      │  app.fridgemonitor.pt/          → React (dist)   │
Stripe ─HTTPS(443)──▶ │  app.fridgemonitor.pt/api/...   → Node :3000     │
Twilio                │  app.fridgemonitor.pt/health    → Node :3000     │
                      └────────────────────┬─────────────────────────────┘
                                           │ 127.0.0.1:5432
                                     PostgreSQL local
```

Domínio único (**same-origin**): o nginx serve os ficheiros estáticos do frontend e
faz *proxy* de `/api` para o Node. Sem CORS, sem segundo certificado.

> Substitui **`app.fridgemonitor.pt`** pelo teu domínio em todo o documento.

---

## 1. Pré-requisitos

- Conta **Oracle Cloud** (o cartão só serve para verificação; os recursos *Always Free* não são cobrados).
- Um **domínio próprio** comprado num registrador (Cloudflare Registrar, Namecheap, Porkbun…).
  A Oracle não vende domínios — dá-te a máquina e um IP, e apontas o DNS para lá.
- As chaves de produção: **Stripe** (live), **Resend** (com domínio verificado), **Twilio**.
- Uma chave SSH (`ssh-keygen -t ed25519`) para aceder à VM.

---

## 2. Criar a VM na Oracle

No Console → **Compute → Instances → Create instance**:

| Campo | Valor |
| --- | --- |
| Image | **Ubuntu 24.04** (aarch64) |
| Shape | **VM.Standard.A1.Flex** — 2 OCPU, 12 GB RAM (o total *Always Free*) |
| Boot volume | 50 GB (padrão; cabe nos 200 GB *Always Free*) |
| Networking | *Assign a public IPv4 address* |
| SSH keys | Cola a tua chave pública (`~/.ssh/id_ed25519.pub`) |

1. **Reserva o IP público.** Depois de criada, em *Resources → Attached VNICs → VNIC → Public IP*
   → **Edit → Reserved public IP**. Por defeito é **efémero** e perde-se se a instância for
   terminada — e o teu DNS passaria a apontar para o vazio.
2. **Abre as portas no VCN.** *Networking → Virtual Cloud Networks → a tua VCN → Security Lists
   → Default Security List → Add Ingress Rules*:

   | Source | Protocol | Destination port |
   | --- | --- | --- |
   | 0.0.0.0/0 | TCP | **80** |
   | 0.0.0.0/0 | TCP | **443** |
   | 0.0.0.0/0 | TCP | **22** (já costuma existir) |

3. **DNS.** No registrador, cria os registos A a apontar para o IP reservado:

   ```
   A   app   203.0.113.10
   A   @     203.0.113.10
   ```

> **Armadilha nº 1 da Oracle:** as imagens vêm com firewall *dentro* da VM a bloquear tudo
> excepto SSH. Abrir as portas no VCN **não chega** — ver o passo 5.

---

## 3. Preparar o servidor

```bash
ssh ubuntu@app.fridgemonitor.pt          # ou ubuntu@<IP>

# Sistema atualizado
sudo apt update && sudo apt -y upgrade

# Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt -y install nodejs git nginx postgresql certbot python3-certbot-nginx
node -v && npm -v && nginx -v
```

> **Alternativa à base de dados local:** podes saltar o `postgresql` e usar
> **Supabase** ou **Neon** (plano grátis). Nesse caso, no passo 6 basta pôr o
> `DATABASE_URL` que eles te dão. O resto do guião é igual.

---

## 4. Base de dados

```bash
sudo -u postgres psql <<'SQL'
CREATE USER fridgemonitor WITH PASSWORD 'ESCOLHE_UMA_PASSWORD_FORTE';
CREATE DATABASE temp_monitor OWNER fridgemonitor;
SQL
```

Aplica o esquema e **todas** as migrações, por ordem:

```bash
cd ~/FridgeMonitorV2
for f in schema.sql \
         migration_001_haccp_whatsapp.sql migration_002_admin.sql \
         migration_003_admin_no_restaurant.sql migration_004_device_pairing.sql \
         migration_005_subscriptions.sql migration_006_email_verification.sql \
         migration_007_webhook_events.sql migration_008_consent.sql \
         migration_009_restaurant_profile.sql ; do
  echo "== $f"; sudo -u postgres psql -d temp_monitor -f "backend/src/models/$f"
done
```

Marca a tua conta de administrador (depois de ela existir):

```bash
sudo -u postgres psql -d temp_monitor -c \
  "UPDATE users SET is_admin=TRUE, restaurant_id=NULL WHERE email='o-teu-email@exemplo.pt';"
```

---

## 5. Firewall dentro da VM

```bash
# Ubuntu/OCI: manter as regras e acrescentar 80/443
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80  -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

> Se a imagem usar `nftables` em vez de `iptables`, faz `sudo nft list ruleset` e acrescenta
> as regras equivalentes; o objetivo é só um: **80 e 443 abertos também no interior da VM**.

---

## 6. Código e variáveis de ambiente

```bash
cd ~
git clone <URL-DO-REPO> FridgeMonitorV2       # ou: rsync -av ./ usuario@app…:~/FridgeMonitorV2
cd FridgeMonitorV2/backend
npm ci --omit=dev
cp .env.example .env
nano .env
```

`backend/.env` de produção (valores a substituir):

```ini
DATABASE_URL=postgresql://fridgemonitor:PASSWORD@localhost:5432/temp_monitor
JWT_SECRET=<openssl rand -hex 64>
JWT_EXPIRES_IN=8h
PORT=3000
FRONTEND_ORIGIN=https://app.fridgemonitor.pt

STRIPE_SECRET_KEY=sk_live_...
STRIPE_PRICE_TIER1=price_...   # 1–3 arcas  (29 €/mês)
STRIPE_PRICE_TIER2=price_...   # 4–10 arcas (59 €/mês)
STRIPE_PRICE_TIER3=price_...   # 11–25 arcas (99 €/mês)
STRIPE_WEBHOOK_SECRET=whsec_...

RESEND_API_KEY=re_...
RESEND_FROM="FridgeMonitor <nao-responda@fridgemonitor.pt>"

TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_WHATSAPP_FROM=whatsapp:+351...
```

> **Resend:** enquanto não verificares o domínio no painel do Resend, o `RESEND_FROM` tem de
> ser `onboarding@resend.dev` e **só podes enviar para o email dono da conta**. Verifica o
> domínio (regista SPF/DKIM/DMARC) **antes** de teres clientes reais.

---

## 7. Arrancar o backend com systemd

`/etc/systemd/system/fridgemonitor.service`:

```ini
[Unit]
Description=FridgeMonitor API
After=network.target postgresql.service

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/FridgeMonitorV2/backend
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=3
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now fridgemonitor
sudo systemctl status fridgemonitor        # deve estar "active (running)"
curl -s localhost:3000/health              # {"status":"ok"}
```

---

## 8. Frontend

O Vite **embute** o `VITE_API_URL` na altura do *build* — define-o antes de compilar.
Usa o **domínio próprio** (não deixes vazio: um valor vazio cai no `127.0.0.1` de dev).

```bash
cd ~/FridgeMonitorV2/frontend
echo "VITE_API_URL=https://app.fridgemonitor.pt" > .env.production
npm ci
npm run build            # gera ./dist
```

---

## 9. nginx (frontend estático + reverse proxy)

`/etc/nginx/sites-available/fridgemonitor`:

```nginx
server {
    listen 80;
    server_name app.fridgemonitor.pt;

    root /home/ubuntu/FridgeMonitorV2/frontend/dist;
    index index.html;

    # SPA: qualquer rota desconhecida devolve o index
    location / {
        try_files $uri $uri/ /index.html;
    }

    # API e webhook do Stripe → Node
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location = /health {
        proxy_pass http://127.0.0.1:3000;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/fridgemonitor /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

---

## 10. HTTPS (Let's Encrypt)

```bash
sudo certbot --nginx -d app.fridgemonitor.pt --redirect -m o-teu-email@exemplo.pt --agree-tos
sudo systemctl status certbot.timer        # renova sozinho
```

O certificado emitido é da raiz **ISRG Root X1** — exatamente a que o firmware do ESP32
já tem em `ROOT_CA`. Confirma:

```bash
curl -I https://app.fridgemonitor.pt/health
```

---

## 11. Backups da base de dados (obrigatório)

Os registos HACCP têm valor legal — não podem perder-se. Um dump diário + cópia fora do
servidor (Cloudflare R2, Backblaze B2, etc. têm plano grátis):

```bash
mkdir -p ~/backups
cat > ~/backup-db.sh <<'SH'
#!/bin/bash
set -e
STAMP=$(date +%F)
PGPASSWORD='PASSWORD' pg_dump -h 127.0.0.1 -U fridgemonitor temp_monitor \
  | gzip > ~/backups/temp_monitor-$STAMP.sql.gz
find ~/backups -name 'temp_monitor-*.sql.gz' -mtime +14 -delete
# opcional: enviar para fora do servidor
# rclone copy ~/backups/temp_monitor-$STAMP.sql.gz r2:fridgemonitor-backups
SH
chmod +x ~/backup-db.sh
( crontab -l 2>/dev/null; echo "15 3 * * * /home/ubuntu/backup-db.sh" ) | crontab -
```

---

## 12. Verificação final

```bash
curl -s https://app.fridgemonitor.pt/health                     # {"status":"ok"}
curl -s -X POST https://app.fridgemonitor.pt/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"teste@exemplo.pt","password":"PasswordForte123","restaurantName":"Teste"}'
```

- Abre `https://app.fridgemonitor.pt` → landing, registo, login.
- Cria uma arca no dashboard e guarda o `device_token` (aparece **uma só vez**).
- Aponta o firmware do ESP32 para `app.fridgemonitor.pt` + esse token → confirma no Serial que chegam leituras.
- Confirma que o email de confirmação **chega** (Resend com domínio verificado).
- No Stripe, cria o endpoint de webhook `https://app.fridgemonitor.pt/api/billing/webhook` e
  copia o `whsec_...` para o `.env` (depois: `sudo systemctl restart fridgemonitor`).

---

## 13. Checklist antes de cobrar o primeiro cliente

- [ ] `JWT_SECRET` forte e único (não o placeholder).
- [ ] Password do admin alterada (saiu do `123456`).
- [ ] `.env` **nunca** commitado (o `.gitignore` já cobre); `git status` limpo de segredos.
- [ ] Domínio do Resend verificado (SPF/DKIM/DMARC) — emails chegam a clientes reais.
- [ ] Stripe em **live** (não test keys) e webhook de produção com `whsec`.
- [ ] Termos de Serviço e Política de Privacidade publicados (RGPD) — preencher os
      placeholders `[NOME DA EMPRESA]`, `[NIF]`, `[MORADA]`, `[EMAIL DE CONTACTO]` em
      `frontend/src/pages/Legal/` antes de publicar.
- [ ] Backup diário a correr e **testado** (restauro a partir do dump).
- [ ] Avisos da Oracle: instâncias *idle* (>20 % CPU/rede/memória em 7 dias) podem ser recuperadas — mantém uso real.

---

## Anexo — Duas alternativas ao domínio único

| Cenário | Como fica |
| --- | --- |
| **Subdomínios separados** (app. e api.) | `VITE_API_URL=https://api.fridgemonitor.pt` e `FRONTEND_ORIGIN=https://app.fridgemonitor.pt`; dois certificados; CORS passa a estar em jogo. |
| **Frontend na Cloudflare Pages** | Constrói com `VITE_API_URL=https://app.fridgemonitor.pt`, serve os estáticos na Pages e deixa só Node+Postgres+nginx(api) na VM. O plano grátis da Pages permite uso comercial (ao contrário do Hobby da Vercel). |
