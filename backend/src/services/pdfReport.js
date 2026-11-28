import PDFDocument from 'pdfkit';

const RANGE_LABEL = {
  refrigeration: '0°C a 5°C (máx. 8°C para produtos específicos)',
  freezer: 'igual ou inferior a -18°C',
};

const TYPE_LABEL = {
  refrigeration: 'Refrigeração',
  freezer: 'Congelação',
};

function inRange(log, device) {
  return log && log.is_valid && log.temperature >= device.min_temp && log.temperature <= device.max_temp;
}

/**
 * Gera e envia (streaming) um PDF de registo de temperaturas no formato
 * exigido pelo HACCP: uma linha por dia, com leitura de manhã e de tarde,
 * e uma coluna de conformidade.
 *
 * Como as leituras chegam continuamente do sensor, escolhemos como
 * "leitura da manhã" a mais próxima do início do dia (antes das 12h) e
 * "leitura da tarde" a mais próxima do fim (a partir das 12h) — isto cobre
 * a exigência de registo mínimo duas vezes por dia.
 */
function sanitizeForFilename(str) {
  return String(str).replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
}

export function streamHaccpReport(res, { restaurantName, device, logs, month, year }) {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  const safeDeviceName = sanitizeForFilename(device.name);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="registo-temperaturas-${safeDeviceName}-${year}-${String(month).padStart(2, '0')}.pdf"`
  );
  doc.pipe(res);

  // ---------- Cabeçalho ----------
  doc.fontSize(16).fillColor('#0d2b45').text('Registo de Controlo de Temperaturas — HACCP', { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#444')
    .text(restaurantName, { align: 'center' })
    .text(`Equipamento: ${device.name}  |  Tipo: ${TYPE_LABEL[device.device_type] || device.device_type}`, { align: 'center' })
    .text(`Intervalo seguro: ${RANGE_LABEL[device.device_type] || `${device.min_temp}°C a ${device.max_temp}°C`}`, { align: 'center' })
    .text(`Período: ${String(month).padStart(2, '0')}/${year}`, { align: 'center' });
  doc.moveDown(1);

  // ---------- Tabela ----------
  const startX = 40;
  const colWidths = [65, 80, 55, 80, 55, 130];
  const headers = ['Data', 'Manhã', 'Temp.', 'Tarde', 'Temp.', 'Conformidade'];
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  let y = doc.y;

  function drawRow(row, options = {}) {
    const { isHeader = false, nonConforme = false } = options;
    const rowHeight = 18;

    if (isHeader) {
      doc.rect(startX, y, totalWidth, rowHeight).fill('#0d2b45');
    } else if (nonConforme) {
      doc.rect(startX, y, totalWidth, rowHeight).fill('#fbe1de');
    }

    doc.fillColor(isHeader ? '#ffffff' : '#000000').fontSize(9);
    let x = startX;
    row.forEach((cell, i) => {
      doc.text(String(cell), x + 4, y + 5, { width: colWidths[i] - 8 });
      x += colWidths[i];
    });
    y += rowHeight;
  }

  drawRow(headers, { isHeader: true });

  // Agrupa leituras por dia
  const byDay = {};
  for (const log of logs) {
    const key = new Date(log.recorded_at).toISOString().slice(0, 10);
    (byDay[key] = byDay[key] || []).push(log);
  }

  const days = Object.keys(byDay).sort();
  let nonConformeCount = 0;

  for (const day of days) {
    const dayLogs = byDay[day].sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
    const morning = dayLogs.find((l) => new Date(l.recorded_at).getHours() < 12);
    const afternoon = [...dayLogs].reverse().find((l) => new Date(l.recorded_at).getHours() >= 12);

    const morningOk = !morning || inRange(morning, device);
    const afternoonOk = !afternoon || inRange(afternoon, device);
    const hasReading = Boolean(morning || afternoon);
    const conforme = !hasReading ? 'Sem registo' : morningOk && afternoonOk ? 'Conforme' : 'NÃO CONFORME';
    if (conforme === 'NÃO CONFORME') nonConformeCount++;

    if (y > 760) {
      doc.addPage();
      y = 40;
      drawRow(headers, { isHeader: true });
    }

    drawRow(
      [
        new Date(day + 'T00:00:00').toLocaleDateString('pt-PT'),
        morning ? new Date(morning.recorded_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '—',
        morning ? `${morning.temperature}°C` : '—',
        afternoon ? new Date(afternoon.recorded_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '—',
        afternoon ? `${afternoon.temperature}°C` : '—',
        conforme,
      ],
      { nonConforme: conforme === 'NÃO CONFORME' }
    );
  }

  if (days.length === 0) {
    doc.fontSize(10).fillColor('#666').text('Sem leituras registadas neste período.', startX, y + 10);
    y += 30;
  }

  // ---------- Rodapé / resumo ----------
  doc.moveDown(2);
  doc.fontSize(9).fillColor('#555').text(
    `Resumo: ${days.length} dia(s) com registo, ${nonConformeCount} dia(s) não conforme(s). ` +
      'Registos gerados automaticamente por sensor. Confirme periodicamente a calibração do equipamento de medição, ' +
      'conforme o plano HACCP do estabelecimento.',
    startX,
    y + 10,
    { width: totalWidth }
  );

  doc.end();
}
