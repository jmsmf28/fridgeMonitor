// Gera um PDF com os próximos passos, a partir do estado atual do produto.
// Script pontual (não faz parte do runtime do backend).
//   cd backend && node scripts/generate-next-steps-pdf.mjs
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', '..', 'FridgeMonitor-Next-Steps.pdf');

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
  if (y + h > 780) {
    doc.addPage();
    y = 50;
  }
}

function h1(text) {
  ensure(52);
  y += 10;
  doc.fontSize(17).fillColor(NAVY).font('Helvetica-Bold').text(text, LEFT, y, { width: WIDTH });
  y = doc.y + 4;
  doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(2).strokeColor(NAVY).stroke();
  y += 13;
}

function h2(text) {
  ensure(34);
  y += 7;
  doc.fontSize(12).fillColor(NAVY_SOFT).font('Helvetica-Bold').text(text, LEFT, y, { width: WIDTH });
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
doc.fontSize(14).fillColor(ICE).font('Helvetica').text('Próximos Passos', LEFT, 80, { width: WIDTH });
doc.fontSize(10).fillColor('#9fc0da').text('Do código atual ao primeiro cliente a pagar', LEFT, 106, { width: WIDTH });
y = 175;

note(
  'Este documento lista, por ordem de prioridade, os passos seguintes a partir do estado atual do produto. O ponto de partida é: registo self-service, verificação de email, recuperação de password, modo de demonstração, faturação Stripe e período de teste de 14 dias já implementados (branch "service"). Os itens estão numerados a partir do zero, começando pelo que desbloqueia a verificação.'
);

// ===================== PONTO DE PARTIDA =====================
h1('Ponto de partida');

h2('Já implementado e verificado');
bullets([
  'Registo self-service com confirmação de email; login bloqueado (403) até o email ser confirmado.',
  'Recuperação de password por email (token de uso único) e modo de demonstração de 14 dias.',
  'Faturação Stripe: checkout, portal de gestão e webhook com verificação de assinatura.',
  'Período de teste de 14 dias com bloqueio de acesso (402) quando expira; ingestão de leituras mantém-se sempre ativa.',
  'Migrations 005 (subscrições) e 006 (verificação de email) aplicadas na base de dados local.',
  'Build de produção do frontend confirmado (879 módulos, sem erros).',
]);

h2('Ainda por verificar');
bullets([
  ['Teste end-to-end (smoke). ', 'O script scripts/smoke-selfservice.mjs cobre registo, bloqueio, confirmação, demonstração e billing — falta correr contra o backend a arrancar.'],
  ['Fluxo de pagamento real. ', 'Sem chaves Stripe no .env, o checkout responde 503 e o bloqueio por subscrição fica inerte — nada foi exercitado com o Stripe a sério.'],
  ['Migrações em produção. ', 'As migrations 005/006 só existem na base de dados local.'],
]);

// ===================== 0 =====================
h1('0. Desbloquear a verificação (imediato)');

bullets([
  ['Build de produção. ', 'Executado: o frontend compila sem erros. Item fechado.'],
  ['Teste de fumo end-to-end. ', 'Correr "node scripts/smoke-selfservice.mjs" com o backend em execução — valida o fluxo completo e apaga os dados de teste no fim.'],
  ['Commit na branch "service". ', 'Tudo o que foi feito desde o último push está por commitar.'],
]);

note(
  'Limitação a ter presente: enquanto não houver chaves Stripe, o checkout responde 503 e o middleware de subscrição não bloqueia nada (não há forma de pagar). O fluxo de faturação só é realmente testável com o Stripe configurado — ver passo 1.',
  'warn'
);

// ===================== 1 =====================
h1('1. Antes de cobrar o primeiro cliente');

h2('1.1 Configurar o Stripe (modo de teste)');
para(
  'Criar um Produto + Preço no painel Stripe e preencher no .env: STRIPE_SECRET_KEY, STRIPE_PRICE_ID e STRIPE_WEBHOOK_SECRET. Em desenvolvimento, encaminhar os eventos com "stripe listen --forward-to localhost:3000/api/billing/webhook". É o único modo de exercitar o checkout, o portal e a mudança de estado da subscrição.'
);

h2('1.2 Decidir o modelo de preço (decisão do negócio)');
para(
  'Esta é a única decisão que não se resolve no código. Hoje o checkout envia "quantity: 1" com um único preço, o que corresponde a uma taxa fixa. Se a cobrança for por arca, o checkout tem de enviar "quantity = número de arcas" e é preciso tratar a alteração de quantidade quando o cliente emparelha uma arca nova.'
);
table(
  ['Modelo', 'Implicação técnica', 'Estado'],
  [
    [
      'Taxa fixa (ex.: €29/mês até 5 arcas)',
      'Nenhuma alteração — é o que está implementado. Vende melhor a donos pequenos que odeiam contar arcas.',
      'Pronto',
    ],
    [
      'Por arca (ex.: €6/arca/mês)',
      'Checkout com quantity = nº de arcas; tratar empiricalmente as subidas/descidas (subscriptionItems.update no Stripe) sempre que uma arca é emparelhada ou desativada.',
      'A fazer',
    ],
  ],
  [150, 250, 95]
);

h2('1.3 Aplicar as migrations em produção');
para('Aplicar migration_005_subscriptions.sql e migration_006_email_verification.sql na base de dados de produção (a 006 marca as contas existentes como verificadas, para não bloquear acessos antigos).');

h2('1.4 Entrega de email (crítico)');
bullets([
  ['Falha silenciosa hoje. ', 'Se o SMTP estiver mal configurado, o registo devolve sucesso (a conta existe) mas o utilizador nunca recebe o link e não consegue entrar — fica sem saída.'],
  ['Endpoints em falta. ', 'Não existe "reenviar email de confirmação". Sem ele, um email perdido é um beco sem saída para o cliente.'],
  ['Entregabilidade. ', 'Configurar SPF, DKIM e DMARC no domínio de envio, senão as mensagens caem em spam e o registo parece avariado.'],
]);

h2('1.5 Páginas legais e RGPD');
para(
  'Estás a cobrar a empresas da UE e a guardar registos HACCP e dados pessoais: Termos de Serviço e Política de Privacidade, e uma checkbox de consentimento no registo. Num produto pago, não é opcional.'
);

h2('1.6 Segurança antes de expor');
bullets([
  ['Password do admin. ', 'Continua a ser "123456" na base de dados — tem de ser alterada antes de qualquer exposição pública.'],
  ['Segredos de produção. ', 'Definir JWT_SECRET forte e FRONTEND_ORIGIN corretos no ambiente de produção.'],
]);

// ===================== 2 =====================
h1('2. Lacunas de engenharia (robustez)');

bullets([
  ['Limpeza de demonstrações. ', 'Nada apaga restaurantes de demonstração expirados — acumulam-se para sempre. Acrescentar um job de limpeza ao lado do ticker de simulação já existente.'],
  ['Idempotência de webhooks. ', 'O Stripe reenvia eventos; o handler não tem dedupe por id de evento. As escritas atuais são praticamente idempotentes, mas uma tabela de dedupe é uma salvaguarda barata.'],
  ['Abuso do período de teste. ', 'O /demo só está limitado por IP — a mesma pessoa pode criar contas de 14 dias sem fim. Considerar expirar os dados da demo e/ou exigir email verificado.'],
  ['Testes e CI. ', 'O script de fumo é o único teste. Uma GitHub Action mínima (node --check + smoke contra um Postgres de serviço) teria apanhado os dois bugs encontrados por leitura manual.'],
  ['Reenvio de verificação. ', 'Endpoint + botão no frontend — listado no passo 1.4 por ser bloqueador para o cliente.'],
]);

// ===================== 3 =====================
h1('3. Ir para o mercado');

bullets([
  ['Página de preços. ', 'O funil de autosserviço já existe (landing → demo → registo), mas falta uma página que nomeie os escalões. Sem preço visível, o comprador não avança.'],
  ['Onboarding e recuperação de trial. ', 'O checkout está acessível, mas nada persegue um trial expirado. Acrescentar emails/avisos antes de o período terminar e um caminho de upgrade claro.'],
  ['Caminho de compra do equipamento. ', 'O emparelhamento está feito, mas não há forma de o cliente comprar uma arca de fábrica dentro da app — continua a ser provisionamento manual no painel de admin.'],
  ['Parceiros como canal principal. ', 'Consultores HACCP e técnicos de refrigeração já entram em centenas de cozinhas; dar-lhes white-label + comissão é a alavanca de distribuição mais rápida.'],
  ['Vertical focado + piloto grátis. ', 'Escolher um segmento com dor aguda (pastelaria, talhos, sushi) e oferecer 30 dias grátis em 2 arcas. O produto vende-se no primeiro alerta que salva stock.'],
]);

// ===================== ORDEM RECOMENDADA =====================
h1('Ordem recomendada');
table(
  ['Prioridade', 'Passo', 'Bloqueador para cobrar?'],
  [
    ['1', 'Correr o smoke test e commitar a branch (passo 0)', '—'],
    ['2', 'Configurar Stripe de teste + decidir o modelo de preço (1.1, 1.2)', 'Sim'],
    ['3', 'Entrega de email fiável + reenvio de confirmação (1.4)', 'Sim'],
    ['4', 'Rodar password do admin e segredos; migrations em produção (1.3, 1.6)', 'Sim'],
    ['5', 'Páginas legais e RGPD (1.5)', 'Sim'],
    ['6', 'Limpeza de demos, idempotência, CI (passo 2)', 'Não'],
    ['7', 'Página de preços, recuperação de trial, equipamento (passo 3)', 'Não'],
  ],
  [70, 330, 95]
);

h1('Conclusão');
para(
  'O produto está a um passo curto de poder cobrar: a faturação, o registo self-service e o período de teste estão construídos e o frontend compila. Antes de vender, três coisas são mesmo bloqueadoras — configurar o Stripe e decidir o modelo de preço, garantir que o email de confirmação chega sempre (com reenvio), e tratar dos fundamentos legais e de segurança. A robustez (passo 2) e o go-to-market (passo 3) podem avançar depois, em paralelo com os primeiros clientes.'
);

// ===================== rodapé com paginação =====================
const range = doc.bufferedPageRange();
for (let i = range.start; i < range.start + range.count; i++) {
  doc.switchToPage(i);
  doc.fontSize(8).fillColor(MUTED).font('Helvetica');
  doc.text(`FridgeMonitor — Próximos Passos   ·   página ${i + 1} de ${range.count}`, LEFT, 812, {
    width: WIDTH,
    align: 'center',
  });
}

doc.end();
console.log('PDF gerado:', OUT);
