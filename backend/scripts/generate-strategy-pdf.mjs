// Gera um PDF com a estratégia de produto, monetização e go-to-market.
// Script pontual (não faz parte do runtime do backend).
//   cd backend && node scripts/generate-strategy-pdf.mjs
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', '..', 'FridgeMonitor-Product-Strategy.pdf');

const NAVY = '#0d2b45';
const NAVY_SOFT = '#12395c';
const MUTED = '#6b7d8f';
const LINE = '#dce8f2';
const OK = '#1f8a5b';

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
  ensure(46);
  y += 8;
  doc.fontSize(18).fillColor(NAVY).font('Helvetica-Bold').text(text, LEFT, y, { width: WIDTH });
  y = doc.y + 4;
  doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(2).strokeColor(NAVY).stroke();
  y += 14;
}

function h2(text) {
  ensure(34);
  y += 8;
  doc.fontSize(12.5).fillColor(NAVY_SOFT).font('Helvetica-Bold').text(text, LEFT, y, { width: WIDTH });
  y = doc.y + 5;
}

function para(text, opts = {}) {
  doc.fontSize(10).fillColor('#222').font(opts.bold ? 'Helvetica-Bold' : 'Helvetica');
  ensure(18);
  doc.text(text, LEFT, y, { width: WIDTH, align: 'justify', lineGap: 2 });
  y = doc.y + (opts.gap ?? 6);
}

function bullets(items) {
  doc.fontSize(10).fillColor('#222').font('Helvetica');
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
  // header
  doc.rect(LEFT, y, WIDTH, rowH).fill(NAVY);
  doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9.5);
  headers.forEach((cell, i) => {
    doc.text(cell, x + 6, y + 6, { width: colWidths[i] - 12 });
    x += colWidths[i];
  });
  y += rowH;
  // rows
  rows.forEach((row, r) => {
    const h = Math.max(
      rowH,
      ...row.map((c, i) => doc.font('Helvetica').fontSize(9).heightOfString(String(c), { width: colWidths[i] - 12 }) + 12)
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

function note(text) {
  const h = doc.font('Helvetica-Oblique').fontSize(8.5).heightOfString(text, { width: WIDTH - 20 }) + 14;
  ensure(h);
  doc.rect(LEFT, y, WIDTH, h).fill('#f4f8fb');
  doc.rect(LEFT, y, 3, h).fill(NAVY_SOFT);
  doc.fillColor(MUTED).font('Helvetica-Oblique').fontSize(8.5).text(text, LEFT + 10, y + 7, { width: WIDTH - 20, lineGap: 1 });
  y += h + 8;
}

// ===================== CAPA =====================
doc.rect(0, 0, 595, 150).fill(NAVY);
doc.fontSize(26).fillColor('#fff').font('Helvetica-Bold')
  .text('FridgeMonitor', LEFT, 44, { width: WIDTH });
doc.fontSize(14).fillColor('#cfe8f5').font('Helvetica')
  .text('Produto, Monetização e Estratégia de Entrada no Mercado', LEFT, 80, { width: WIDTH });
doc.fontSize(10).fillColor('#9fc0da')
  .text('Monitorização de temperaturas HACCP para restauração', LEFT, 106, { width: WIDTH });
y = 175;

note(
  'Nota sobre os dados: as pesquisas de mercado online não devolveram resultados nesta sessão, pelo que os intervalos de preços abaixo são estimativas indicativas de mercado, e não cotações verificadas. Devem ser confirmados localmente antes de fixar preços. Este documento reúne a análise de produto, monetização e canais de aquisição de clientes.'
);

// ===================== 1 =====================
h1('1. O que pode ser melhorado');

h2('Bloqueadores para vender (prioridade máxima)');
bullets([
  ['Sem faturação nem self-service. ', 'Hoje o provisionamento é manual (crias as contas no painel de admin). Para vender a qualquer escala precisas de registo self-service + subscrição (Stripe/Adyen) + cobrança recorrente automática. Sem isto, cada cliente é trabalho manual.'],
  ['Fundamentos de conta em falta: ', 'verificação de email, recuperação de password e 2FA para donos. A conta de admin ainda usa 123456 — tem de ser corrigida antes de qualquer exposição.'],
  ['Fiabilidade dos alertas. ', 'O WhatsApp via Twilio é um ponto único de falha (limites do sandbox, aprovação de templates, custo por mensagem). Acrescenta email + SMS como fallback e uma regra de escalonamento (se não lido em X minutos, contactar segunda pessoa). Num produto de conformidade, um alerta falhado não é um bug — é um problema legal.'],
  ['Deteção de offline como job a sério. ', 'O schema já tem o tipo de alerta offline — garante que um job agendado marca as arcas que deixam de comunicar e alerta. A mensagem "a tua arca morreu há 6 horas" é o momento de valor número um.'],
  ['Política de retenção. ', 'Os registos HACCP têm de ser guardados para inspeção (muitas vezes 1+ ano). Acrescenta retenção configurável + arquivo, e não deixes os logs crescer sem limite.'],
]);

h2('Profundidade de produto (diferenciadores que se pagam)');
bullets([
  ['Audit trail / rastreabilidade ', '— quem reconheceu cada alerta, quando e que ação foi tomada. É isto que um inspetor quer realmente, e é o que o papel nunca dá.'],
  ['Multi-localização e multi-utilizador ', 'para cadeias (a coluna role já existe; falta o CRUD de convites/utilizadores).'],
  ['Rastreio de calibração de sensores ', '— "última calibração" por sonda, aviso de expiração. Resolve uma dor real do HACCP.'],
  ['WebSockets ', 'em vez de polling de 30s (já notado no README) — sobretudo UX, mas o feeling "em direto" vende demos.'],
  ['Exportação pronta para inspeção ', '— um clique que mostra "os últimos 90 dias, assinados, por local", em vez de um PDF por arca.'],
  ['PWA/mobile ', '— os donos veem no telemóvel, não num dashboard.'],
]);

h2('Deixar de lado por agora');
para('Poupanças gimmick em PDF, dashboards de dashboards, e "previsão com IA". Não movem uma venda.');

// ===================== 2 =====================
h1('2. Como monetizar');
para('Recomendação: modelo híbrido — margem de hardware + subscrição de software recorrente. Nem subscrição pura, nem licença única.', { bold: true });
para(
  'Razão: os teus custos são recorrentes e por dispositivo (computação do servidor, mensagens de alerta, suporte), por isso a licença única perde dinheiro para sempre. Mas também tens uma componente física (ESP32 + DS18B20), que é uma receita natural de uma só vez e uma barreira à saída: depois de a tua sonda estar na cozinha deles, o churn é baixo.'
);

table(
  ['Componente', 'Modelo', 'Faixa indicativa'],
  [
    ['Sensor/kit (ESP32 + sonda, instalação opcional)', 'Uma só vez, custo + 40–80%', '€25–60 por arca'],
    ['Software — Starter (monitorização, alertas, PDF mensal)', 'Por arca, mensal', '~€5–9 / arca / mês'],
    ['Software — Pro (multi-utilizador, multi-local, audit trail, API, webhooks)', 'Por local, mensal', '~€39–99 / local / mês'],
    ['Pré-pagamento anual', 'Desconto', '−15–20%'],
    ['Onboarding/configuração', 'Uma só vez', '€50–150 (ou grátis nos primeiros 3 meses)'],
  ],
  [250, 130, 115]
);

h2('Alternativas e quando ganham');
bullets([
  ['Taxa fixa por restaurante ', '(ex.: €29/mês com até 5 arcas) vende muito mais facilmente a donos pequenos que odeiam contar arcas. Usa como escalão de entrada.'],
  ['White-label / revenda ', 'para consultores HACCP e empresas de segurança alimentar: deixa-os rebrandar e marcar preço. É provavelmente a tua melhor alavanca de crescimento em Portugal (ver secção 3).'],
  ['Serviço de conformidade gerido ', '(tu instalas, monitorizas e tratas da papelada) com prémio — high-touch, bom para hotéis e cadeias.'],
  ['Freemium ', '— evita. O custo do hardware torna os planos gratuitos não rentáveis e não tens o loop viral que o justifique.'],
]);

h2('Posicionamento');
para(
  'Vende conformidade e tranquilidade — nunca "um sensor". O pitch é: "se um inspetor aparecer, mostras 90 dias de registos assinados em 30 segundos — e recebes um WhatsApp antes de a tua câmara fria estragar um fim de semana de stock."'
);

// ===================== 3 =====================
h1('3. Como encontrar clientes (Portugal)');
para(
  'Quem compra: o dono, em restaurantes individuais (sensível ao preço, quer evitar multas/perda de stock); e o gestor de qualidade/segurança alimentar, em cadeias e hotéis (quer audit trail e controlo multi-local). Usa canais diferentes para cada um.'
);

h2('Canais de maior alavanca');
bullets([
  ['1. Parcerias com consultores HACCP / segurança alimentar. ', 'Estas pessoas já visitam centenas de restaurantes e entregam planos de conformidade. Oferece white-label + comissão. É o canal de distribuição mais rápido — um parceiro pode valer 50 visitas a frio.'],
  ['2. Técnicos de refrigeração/HVAC e fornecedores de equipamento de cozinha. ', 'Já estão dentro de todas as cozinhas, instalam e mantêm as arcas, e podem revender o teu kit. Dá-lhes margem no hardware e na mensalidade recorrente.'],
  ['3. Seguradoras e distribuidores da cadeia de frio. ', 'Os seguros de negócios alimentares valorizam cada vez mais a prevenção de perdas; uma arca monitorizada é uma redução de risco que conseguem comercializar.'],
  ['4. Foco vertical primeiro. ', 'Não persigas "restaurantes" de forma ampla. Escolhe um vertical com dor aguda e densidade de word-of-mouth — ex.: cadeias de pastelaria, talhos, sushi (janelas de temperatura muito apertadas) ou pequenos grupos hoteleiros. Domina um, depois expande.'],
]);

h2('Direto / inbound');
bullets([
  ['5. Associações: ', 'a AHRESP e outras associações setoriais têm redes de membros, newsletters e programas de parceiros. Vale a pena uma conversa.'],
  ['6. SEO/Google Ads em palavras de intenção: ', '"registo temperatura HACCP", "monitorização temperatura restaurante", "sistema HACCP digital". Volume baixo, mas compradores prontos a comprar.'],
  ['7. Vendas de campo / piloto grátis: ', 'entra em restaurantes e oferece um piloto de 30 dias grátis em 2 arcas. O produto vende-se sozinho na primeira vez que um alerta dispara e salva stock. Converte com dados, não com discurso.'],
]);

h2('Fatores que constroem confiança e fecham negócio');
bullets([
  ['Uma página de conformidade ', 'que mapeia o produto aos requisitos de registo HACCP (pede a um consultor para rever o texto; não faças promessas legais excessivas).'],
  ['Caso de estudo com um número real: ', '"Detetou uma porta aberta às 02:00; poupou €X de stock" ou "passou inspeção em 4 minutos".'],
  ['GDPR/DPA + política de retenção de dados ', '— estás a guardar os registos de conformidade deles; compradores maiores vão perguntar.'],
]);

// ===================== bottom line =====================
h1('Conclusão');
para(
  'Corrige primeiro a faturação, os fundamentos de autenticação e a fiabilidade dos alertas — são os verdadeiros bloqueadores para cobrar a alguém. Depois monetiza como hardware + subscrição por arca, vendido com mais força através de consultores HACCP e técnicos de refrigeração como revendedores, num único vertical, com um piloto grátis que deixa o alerta fazer a venda.'
);

// ===================== rodapé com paginação =====================
const range = doc.bufferedPageRange();
for (let i = range.start; i < range.start + range.count; i++) {
  doc.switchToPage(i);
  doc.fontSize(8).fillColor(MUTED).font('Helvetica');
  doc.text(`FridgeMonitor — Estratégia de Produto e Comercial   ·   página ${i + 1} de ${range.count}`, LEFT, 812, {
    width: WIDTH,
    align: 'center',
  });
}

doc.end();
console.log('PDF gerado:', OUT);
