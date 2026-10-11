// Gera o PDF do guião de deploy (Oracle Cloud Always Free).
// Script pontual (não faz parte do runtime do backend).
//   cd backend && node scripts/generate-deploy-pdf.mjs
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', '..', 'FridgeMonitor-Deploy-Oracle.pdf');

const NAVY = '#0d2b45';
const NAVY_SOFT = '#12395c';
const ICE = '#cfe8f5';
const MUTED = '#6b7d8f';
const LINE = '#dce8f2';
const OK = '#1f8a5b';
const WARN = '#b8860b';

const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
doc.pipe(fs.createWriteStream(OUT));

const LEFT = 50;
const RIGHT = 545; // 595 - 50
const WIDTH = RIGHT - LEFT;
let y = 50;

function ensure(h) {
  if (y + h > 785) {
    doc.addPage();
    y = 50;
  }
}

function h1(text) {
  ensure(52);
  y += 12;
  doc.fontSize(16).fillColor(NAVY).font('Helvetica-Bold').text(text, LEFT, y, { width: WIDTH });
  y = doc.y + 4;
  doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(2).strokeColor(NAVY).stroke();
  y += 12;
}

function h2(text) {
  ensure(30);
  y += 6;
  doc.fontSize(11.5).fillColor(NAVY_SOFT).font('Helvetica-Bold').text(text, LEFT, y, { width: WIDTH });
  y = doc.y + 4;
}

function para(text, opts = {}) {
  doc.fontSize(10).fillColor('#222').font(opts.bold ? 'Helvetica-Bold' : 'Helvetica');
  const h = doc.heightOfString(text, { width: WIDTH, lineGap: 2 });
  ensure(h + 6);
  doc.text(text, LEFT, y, { width: WIDTH, align: 'justify', lineGap: 2 });
  y = doc.y + (opts.gap ?? 6);
}

function bullets(items) {
  for (const it of items) {
    const lines = Array.isArray(it) ? it : [it];
    let first = true;
    for (const ln of lines) {
      doc.font(first ? 'Helvetica-Bold' : 'Helvetica').fillColor(first ? '#222' : '#333').fontSize(10);
      const h = doc.heightOfString(ln, { width: WIDTH - 16, lineGap: 2 });
      ensure(h + 4);
      doc.text('•', LEFT + 2, y, { width: 12 });
      doc.text(ln, LEFT + 16, y, { width: WIDTH - 16, lineGap: 2 });
      y = doc.y + (first ? 1 : 3);
      first = false;
    }
    y += 3;
  }
  y += 2;
}

function code(text) {
  const lines = text.split('\n');
  const lh = 11;
  const pad = 9;
  const height = lines.length * lh + pad * 2;
  ensure(height + 8);
  doc.rect(LEFT, y, WIDTH, height).fill('#0f2438');
  let cy = y + pad;
  doc.font('Courier').fontSize(8.2).fillColor('#dbe9f4');
  for (const ln of lines) {
    doc.text(ln === '' ? ' ' : ln, LEFT + pad, cy, { width: WIDTH - pad * 2 });
    cy += lh;
  }
  y += height + 8;
}

function table(headers, rows, colWidths) {
  const rowH = 22;
  ensure(rowH * (rows.length + 1) + 10);
  let x = LEFT;
  doc.rect(LEFT, y, WIDTH, rowH).fill(NAVY);
  doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9.5);
  headers.forEach((cell, i) => {
    doc.text(cell, x + 6, y + 6, { width: colWidths[i] - 12 });
    x += colWidths[i];
  });
  y += rowH;
  rows.forEach((row, r) => {
    const h = Math.max(
      rowH,
      ...row.map(
        (c, i) =>
          doc.font('Helvetica').fontSize(9).heightOfString(String(c), { width: colWidths[i] - 12 }) + 12
      )
    );
    ensure(h);
    if (r % 2 === 1) doc.rect(LEFT, y, WIDTH, h).fill('#f4f8fb');
    doc.fillColor('#222').font('Helvetica').fontSize(9);
    let cx = LEFT;
    row.forEach((cell, i) => {
      doc.text(String(cell), cx + 6, y + 6, { width: colWidths[i] - 12 });
      cx += colWidths[i];
    });
    y += h;
  });
  doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(1).strokeColor(LINE).stroke();
  y += 12;
}

function note(text, tone = 'info') {
  const bar = tone === 'warn' ? WARN : tone === 'ok' ? OK : NAVY_SOFT;
  const bg = tone === 'warn' ? '#fdf7e6' : tone === 'ok' ? '#eef7f1' : '#f4f8fb';
  const h = doc.font('Helvetica-Oblique').fontSize(8.5).heightOfString(text, { width: WIDTH - 20 }) + 14;
  ensure(h + 8);
  doc.rect(LEFT, y, WIDTH, h).fill(bg);
  doc.rect(LEFT, y, 3, h).fill(bar);
  doc.fillColor('#4a5b6b').font('Helvetica-Oblique').fontSize(8.5).text(text, LEFT + 10, y + 7, {
    width: WIDTH - 20,
    lineGap: 1,
  });
  y += h + 8;
}

// ===================== CAPA =====================
doc.rect(0, 0, 595, 150).fill(NAVY);
doc.fontSize(26).fillColor('#fff').font('Helvetica-Bold').text('FridgeMonitor', LEFT, 44, { width: WIDTH });
doc.fontSize(14).fillColor(ICE).font('Helvetica').text('Guião de Deploy em Produção', LEFT, 80, { width: WIDTH });
doc.fontSize(10).fillColor('#9fc0da').text('Oracle Cloud Always Free · nginx · Let’s Encrypt', LEFT, 106, { width: WIDTH });
y = 175;

note(
  'Este guião leva o FridgeMonitor do portátil para um servidor real, a custo zero, numa VM Oracle Cloud Always Free (Ampere A1). No fim, um domínio único serve o frontend React e faz proxy da API Node; o PostgreSQL corre ao lado; TLS termina no nginx com Let’s Encrypt (a mesma raiz ISRG Root X1 que o firmware do ESP32 já valida). Substitui "app.fridgemonitor.pt" pelo teu domínio em todo o documento.'
);

// ===================== 1 =====================
h1('1. Arquitetura final');
code(
  'ESP32  ──HTTPS(443)──▶  ┌──────── nginx (TLS Let\'s Encrypt) ────────┐\n' +
  'Stripe ──HTTPS(443)──▶  │  app.fridgemonitor.pt/         → React dist │\n' +
  'Twilio                  │  app.fridgemonitor.pt/api/...  → Node :3000 │\n' +
  '                        └───────────────────┬───────────────────────┘\n' +
  '                                            │ 127.0.0.1:5432\n' +
  '                                       PostgreSQL local'
);
h2('Domínio único (same-origin)');
para(
  'O nginx serve os ficheiros estáticos do frontend e faz proxy de /api para o Node. Assim não há CORS nem segundo certificado — e o webhook do Stripe chega pelo mesmo domínio que o resto da API.'
);

// ===================== 2 =====================
h1('2. Criar a VM na Oracle');
para('Console → Compute → Instances → Create instance:');
table(
  ['Campo', 'Valor'],
  [
    ['Image', 'Ubuntu 24.04 (aarch64)'],
    ['Shape', 'VM.Standard.A1.Flex — 2 OCPU, 12 GB RAM (o total Always Free)'],
    ['Boot volume', '50 GB (padrão; cabe nos 200 GB Always Free)'],
    ['Networking', 'Assign a public IPv4 address'],
    ['SSH keys', 'Cola a tua chave pública (~/.ssh/id_ed25519.pub)'],
  ],
  [110, 385]
);
bullets([
  ['Reserva o IP público. ', 'Resources → Attached VNICs → VNIC → Public IP → Edit → Reserved public IP. Por defeito é efémero e perde-se se a instância for terminada — o teu DNS passaria a apontar para o vazio.'],
  ['Abre as portas no VCN. ', 'Networking → a tua VCN → Security Lists → Default Security List → Add Ingress Rules: 0.0.0.0/0 TCP 80, 443 (e 22).'],
  ['Aponta o DNS. ', 'No registrador: registo A "app" e "@" → o IP reservado.'],
]);
note(
  'Armadilha nº 1 da Oracle: as imagens vêm com firewall dentro da VM a bloquear tudo excepto SSH. Abrir as portas no VCN não chega — ver o passo 5.',
  'warn'
);

// ===================== 3 =====================
h1('3. Preparar o servidor');
code(
  'ssh ubuntu@app.fridgemonitor.pt          # ou ubuntu@<IP>\n' +
  'sudo apt update && sudo apt -y upgrade\n' +
  'curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -\n' +
  'sudo apt -y install nodejs git nginx postgresql certbot python3-certbot-nginx\n' +
  'node -v && npm -v && nginx -v'
);
note(
  'Alternativa à base de dados local: podes saltar o postgresql e usar Supabase ou Neon (plano grátis). Nesse caso, no passo 6 basta pôr o DATABASE_URL que eles te dão — o resto do guião é igual.'
);

// ===================== 4 =====================
h1('4. Base de dados');
code(
  "sudo -u postgres psql <<'SQL'\n" +
  "CREATE USER fridgemonitor WITH PASSWORD 'ESCOLHE_UMA_PASSWORD_FORTE';\n" +
  'CREATE DATABASE temp_monitor OWNER fridgemonitor;\n' +
  'SQL'
);
para('Aplica o esquema e todas as migrações, por ordem:');
code(
  'cd ~/FridgeMonitorV2\n' +
  'for f in schema.sql migration_001_haccp_whatsapp.sql migration_002_admin.sql \\\n' +
  '         migration_003_admin_no_restaurant.sql migration_004_device_pairing.sql \\\n' +
  '         migration_005_subscriptions.sql migration_006_email_verification.sql \\\n' +
  '         migration_007_webhook_events.sql ; do\n' +
  '  echo "== $f"; sudo -u postgres psql -d temp_monitor -f "backend/src/models/$f"\n' +
  'done'
);
para('Marca a tua conta de administrador (depois de ela existir):');
code(
  "sudo -u postgres psql -d temp_monitor -c \\\n" +
  '  "UPDATE users SET is_admin=TRUE, restaurant_id=NULL WHERE email=\'o-teu-email@exemplo.pt\';"'
);

// ===================== 5 =====================
h1('5. Firewall dentro da VM');
code(
  'sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80  -j ACCEPT\n' +
  'sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT\n' +
  'sudo netfilter-persistent save'
);
note(
  'Se a imagem usar nftables em vez de iptables, corre "sudo nft list ruleset" e acrescenta as regras equivalentes. O objetivo é só um: 80 e 443 abertos também dentro da VM.'
);

// ===================== 6 =====================
h1('6. Código e variáveis de ambiente');
code(
  'cd ~\n' +
  'git clone <URL-DO-REPO> FridgeMonitorV2\n' +
  'cd FridgeMonitorV2/backend\n' +
  'npm ci --omit=dev\n' +
  'cp .env.example .env && nano .env'
);
para('backend/.env de produção (valores a substituir):');
code(
  'DATABASE_URL=postgresql://fridgemonitor:PASSWORD@localhost:5432/temp_monitor\n' +
  'JWT_SECRET=<openssl rand -hex 64>\n' +
  'JWT_EXPIRES_IN=8h\n' +
  'PORT=3000\n' +
  'FRONTEND_ORIGIN=https://app.fridgemonitor.pt\n' +
  'STRIPE_SECRET_KEY=sk_live_...\n' +
  'STRIPE_PRICE_ID=price_...\n' +
  'STRIPE_WEBHOOK_SECRET=whsec_...\n' +
  'RESEND_API_KEY=re_...\n' +
  'RESEND_FROM="FridgeMonitor <nao-responda@fridgemonitor.pt>"\n' +
  'TWILIO_ACCOUNT_SID=AC...\n' +
  'TWILIO_AUTH_TOKEN=...\n' +
  'TWILIO_WHATSAPP_FROM=whatsapp:+351...'
);
note(
  'Resend: enquanto não verificares o domínio no painel, o RESEND_FROM tem de ser onboarding@resend.dev e só podes enviar para o email dono da conta. Verifica o domínio (SPF/DKIM/DMARC) antes de teres clientes reais. O JWT_SECRET gera-se com: openssl rand -hex 64.'
);

// ===================== 7 =====================
h1('7. Arrancar o backend com systemd');
para('/etc/systemd/system/fridgemonitor.service:');
code(
  '[Unit]\n' +
  'Description=FridgeMonitor API\n' +
  'After=network.target postgresql.service\n' +
  '\n' +
  '[Service]\n' +
  'Type=simple\n' +
  'User=ubuntu\n' +
  'WorkingDirectory=/home/ubuntu/FridgeMonitorV2/backend\n' +
  'ExecStart=/usr/bin/node src/server.js\n' +
  'Restart=always\n' +
  'RestartSec=3\n' +
  'Environment=NODE_ENV=production\n' +
  '\n' +
  '[Install]\n' +
  'WantedBy=multi-user.target'
);
code(
  'sudo systemctl daemon-reload\n' +
  'sudo systemctl enable --now fridgemonitor\n' +
  'sudo systemctl status fridgemonitor        # "active (running)"\n' +
  'curl -s localhost:3000/health              # {"status":"ok"}'
);

// ===================== 8 =====================
h1('8. Frontend');
para(
  'O Vite embute o VITE_API_URL na altura do build — define-o antes de compilar. Usa o domínio próprio (não deixes vazio: um valor vazio cai no 127.0.0.1 de desenvolvimento).'
);
code(
  'cd ~/FridgeMonitorV2/frontend\n' +
  'echo "VITE_API_URL=https://app.fridgemonitor.pt" > .env.production\n' +
  'npm ci\n' +
  'npm run build            # gera ./dist'
);

// ===================== 9 =====================
h1('9. nginx (frontend estático + reverse proxy)');
para('/etc/nginx/sites-available/fridgemonitor:');
code(
  'server {\n' +
  '    listen 80;\n' +
  '    server_name app.fridgemonitor.pt;\n' +
  '    root /home/ubuntu/FridgeMonitorV2/frontend/dist;\n' +
  '    index index.html;\n' +
  '    location / { try_files $uri $uri/ /index.html; }   # SPA\n' +
  '    location /api/ {\n' +
  '        proxy_pass http://127.0.0.1:3000;\n' +
  '        proxy_set_header Host $host;\n' +
  '        proxy_set_header X-Real-IP $remote_addr;\n' +
  '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n' +
  '        proxy_set_header X-Forwarded-Proto $scheme;\n' +
  '    }\n' +
  '    location = /health { proxy_pass http://127.0.0.1:3000; }\n' +
  '}'
);
code(
  'sudo ln -s /etc/nginx/sites-available/fridgemonitor /etc/nginx/sites-enabled/\n' +
  'sudo rm -f /etc/nginx/sites-enabled/default\n' +
  'sudo nginx -t && sudo systemctl reload nginx'
);

// ===================== 10 =====================
h1('10. HTTPS (Let’s Encrypt)');
code(
  'sudo certbot --nginx -d app.fridgemonitor.pt --redirect \\\n' +
  '  -m o-teu-email@exemplo.pt --agree-tos\n' +
  'sudo systemctl status certbot.timer        # renova sozinho\n' +
  'curl -I https://app.fridgemonitor.pt/health'
);
para(
  'O certificado emitido é da raiz ISRG Root X1 — exatamente a que o firmware do ESP32 já tem em ROOT_CA. Não é preciso tocar no firmware além de apontar o SERVER_HOST para o domínio.'
);

// ===================== 11 =====================
h1('11. Backups da base de dados (obrigatório)');
para(
  'Os registos HACCP têm valor legal — não podem perder-se. Um dump diário mais cópia fora do servidor (Cloudflare R2, Backblaze B2, etc. têm plano grátis):'
);
code(
  'cat > ~/backup-db.sh <<\'SH\'\n' +
  '#!/bin/bash\n' +
  'set -e\n' +
  'STAMP=$(date +%F)\n' +
  "PGPASSWORD='PASSWORD' pg_dump -h 127.0.0.1 -U fridgemonitor temp_monitor \\\n" +
  '  | gzip > ~/backups/temp_monitor-$STAMP.sql.gz\n' +
  "find ~/backups -name 'temp_monitor-*.sql.gz' -mtime +14 -delete\n" +
  'SH\n' +
  'chmod +x ~/backup-db.sh\n' +
  '( crontab -l 2>/dev/null; echo "15 3 * * * /home/ubuntu/backup-db.sh" ) | crontab -'
);

// ===================== 12 =====================
h1('12. Verificação final');
code(
  'curl -s https://app.fridgemonitor.pt/health        # {"status":"ok"}\n' +
  'curl -s -X POST https://app.fridgemonitor.pt/api/auth/register \\\n' +
  '  -H "Content-Type: application/json" \\\n' +
  '  -d \'{"email":"teste@exemplo.pt","password":"PasswordForte123","restaurantName":"Teste"}\''
);
bullets([
  'Abre o domínio → landing, registo e login funcionam.',
  ['Cria uma arca. ', 'O device_token aparece uma só vez — guarda-o.'],
  ['ESP32. ', 'Aponta o SERVER_HOST para o domínio + esse token; confirma as leituras no Serial Monitor.'],
  ['Email. ', 'Confirma que a mensagem de confirmação chega (Resend com domínio verificado).'],
  ['Stripe. ', 'Cria o endpoint https://app.fridgemonitor.pt/api/billing/webhook e copia o whsec para o .env; depois: sudo systemctl restart fridgemonitor.'],
]);

// ===================== 13 =====================
h1('13. Checklist antes de cobrar o primeiro cliente');
table(
  ['Item', 'Estado'],
  [
    ['JWT_SECRET forte e único (não o placeholder)', '☐'],
    ['Password do admin alterada (saiu do 123456)', '☐'],
    ['.env nunca commitado; git status limpo de segredos', '☐'],
    ['Domínio do Resend verificado (SPF/DKIM/DMARC)', '☐'],
    ['Stripe em live e webhook de produção com whsec', '☐'],
    ['Termos de Serviço e Política de Privacidade (RGPD)', '☐'],
    ['Backup diário a correr e restauro testado', '☐'],
    ['Avisos da Oracle: instâncias idle (>20% em 7 dias) podem ser recuperadas', '☐'],
  ],
  [455, 40]
);

// ===================== Anexo =====================
h1('Anexo — Alternativas ao domínio único');
table(
  ['Cenário', 'Como fica'],
  [
    [
      'Subdomínios separados (app. e api.)',
      'VITE_API_URL=https://api.dominio.pt e FRONTEND_ORIGIN=https://app.dominio.pt; dois certificados; o CORS passa a estar em jogo.',
    ],
    [
      'Frontend na Cloudflare Pages',
      'Constrói com VITE_API_URL=https://app.dominio.pt, serve os estáticos na Pages e deixa só Node+Postgres+nginx(api) na VM. O plano grátis da Pages permite uso comercial (ao contrário do Hobby da Vercel).',
    ],
  ],
  [150, 345]
);

// ===================== rodapé com paginação =====================
const range = doc.bufferedPageRange();
for (let i = range.start; i < range.start + range.count; i++) {
  doc.switchToPage(i);
  doc.fontSize(8).fillColor(MUTED).font('Helvetica');
  doc.text(`FridgeMonitor — Guião de Deploy (Oracle Always Free)   ·   página ${i + 1} de ${range.count}`, LEFT, 812, {
    width: WIDTH,
    align: 'center',
  });
}

doc.end();
console.log('PDF gerado:', OUT);
