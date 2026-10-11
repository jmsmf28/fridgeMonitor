import LegalLayout from './LegalLayout';

// AVISO AO MANTENEDOR: preenche os campos entre [ ] e confirma com apoio
// jurídico. Versão: 2026-10 (coincide com TERMS_VERSION no backend).
export default function Privacy() {
  return (
    <LegalLayout title="Política de Privacidade" updated="Outubro de 2026">
      <div className="legal-notice">
        <strong>Rascunho — preencher antes de publicar.</strong> Substitui os campos entre
        parênteses retos pelos dados reais e confirma o texto com apoio jurídico.
      </div>

      <p>
        Esta Política explica como tratamos dados pessoais no âmbito do serviço{' '}
        <strong>FridgeMonitor</strong>, em conformidade com o Regulamento Geral sobre a Proteção
        de Dados (RGPD).
      </p>

      <h2>1. Responsável pelo tratamento</h2>
      <p>
        <strong>[NOME DA EMPRESA]</strong>, NIPC <strong>[NIF]</strong>, com sede em{' '}
        <strong>[MORADA]</strong>. Contacto do responsável e do encarregado de proteção de dados
        (quando exista): <strong>[EMAIL DE PRIVACIDADE]</strong>.
      </p>

      <h2>2. Que dados tratamos</h2>
      <ul>
        <li>
          <strong>Dados de conta:</strong> nome do restaurante, email, palavra-passe (guardada
          cifrada) e data de aceitação dos Termos.
        </li>
        <li>
          <strong>Dados de utilização e técnicos:</strong> leituras de temperatura das arcas,
          identificadores e tokens dos dispositivos, data e hora das leituras, registos de acesso.
        </li>
        <li>
          <strong>Dados de contacto e faturação:</strong> número de WhatsApp (para alertas),
          dados de pagamento (tratados diretamente pela Stripe — não guardamos dados de cartão).
        </li>
      </ul>

      <h2>3. Finalidades e fundamentos legais</h2>
      <ul>
        <li>
          Prestação do Serviço e execução do contrato — <em>execução de contrato</em> (art. 6.º,
          n.º 1, al. b).
        </li>
        <li>
          Alertas por WhatsApp quando uma arca sai do intervalo seguro — <em>execução do
          contrato</em>.
        </li>
        <li>
          Faturação e cumprimento de obrigações legais (contabilísticas e fiscais) —{' '}
          <em>obrigação legal</em> (al. c) e <em>execução do contrato</em>.
        </li>
        <li>
          Segurança, prevenção de abusos e melhoria do Serviço — <em>interesse legítimo</em> (al.
          f), ponderado com os teus direitos.
        </li>
      </ul>

      <h2>4. Subcontratantes e destinatários</h2>
      <p>
        Recorremos a fornecedores que tratam dados por nossa conta e instrução, com garantias de
        proteção adequadas:
      </p>
      <ul>
        <li>
          <strong>Stripe</strong> — processamento de pagamentos e gestão de subscrições.
        </li>
        <li>
          <strong>Resend</strong> — envio de emails transacionais (confirmação de conta, alertas
          por email).
        </li>
        <li>
          <strong>Twilio</strong> — envio dos alertas por WhatsApp.
        </li>
        <li>
          <strong>[FORNECEDOR DE ALOJAMENTO]</strong> — alojamento do servidor e da base de
          dados.
        </li>
      </ul>
      <p>
        Alguns destes fornecedores podem tratar dados fora do Espaço Económico Europeu; nesse
        caso asseguramos transferências com base em decisões de adequação ou cláusulas
        contratuais-tipo da Comissão Europeia.
      </p>

      <h2>5. Prazos de conservação</h2>
      <ul>
        <li>
          Dados de conta — enquanto a conta existir; eliminados ou anonimizados após o
          encerramento, salvo obrigação legal de conservação.
        </li>
        <li>
          Registos de temperatura (HACCP) — conservados pelo período exigido pelas regras de
          segurança alimentar aplicáveis (tipicamente até 2 anos); findo o prazo, são eliminados.
        </li>
        <li>
          Documentos de faturação — pelo prazo legalmente exigido (10 anos, em regra).
        </li>
      </ul>

      <h2>6. Os teus direitos</h2>
      <p>
        Podes pedir acesso, retificação, apagamento, limitação ou portabilidade dos teus dados, e
        opor-te a tratamentos baseados em interesse legítimo. Quando o tratamento se baseia em
        consentimento, podes retirá-lo a qualquer momento. Para exercer estes direitos, contacta{' '}
        <strong>[EMAIL DE PRIVACIDADE]</strong>. Tens ainda o direito de apresentar reclamação à
        Comissão Nacional de Proteção de Dados (CNPD) —{' '}
        <a href="https://www.cnpd.pt" target="_blank" rel="noreferrer">
          www.cnpd.pt
        </a>
        .
      </p>

      <h2>7. Segurança</h2>
      <p>
        Adotamos medidas técnicas e organizativas adequadas, como cifragem das palavras-passe,
        comunicação por HTTPS e isolamento dos dados por restaurante. Nenhum sistema é
        infalível; em caso de violação suscetível de risco, notificaremos os titulares e a CNPD
        nos prazos legais.
      </p>

      <h2>8. Cookies</h2>
      <p>
        O painel utiliza armazenamento local do navegador apenas para manter a tua sessão de
        início de sessão. Não usamos cookies de publicidade nem de rastreio.
      </p>

      <h2>9. Alterações</h2>
      <p>
        Podemos atualizar esta Política; a versão em vigor é sempre a publicada nesta página, com
        a data de atualização no topo.
      </p>
    </LegalLayout>
  );
}
