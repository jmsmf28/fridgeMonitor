import LegalLayout from './LegalLayout';

// AVISO AO MANTENEDOR: os campos entre [ ] têm de ser preenchidos com os dados
// reais da empresa ANTES de publicar. Este texto é um modelo informativo e não
// substitui a revisão por um jurista. Versão: 2026-10 (igual ao TERMS_VERSION
// em backend/src/routes/auth.js).
export default function Terms() {
  return (
    <LegalLayout title="Termos de Serviço" updated="Outubro de 2026">
      <div className="legal-notice">
        <strong>Rascunho — preencher antes de publicar.</strong> Substitui os campos entre
        parênteses retos pelos dados reais da empresa e confirma o texto com apoio jurídico.
      </div>

      <h2>1. Identificação do prestador</h2>
      <p>
        Estes Termos regulam a utilização do serviço <strong>FridgeMonitor</strong> (o
        «Serviço»), prestado por <strong>[NOME DA EMPRESA]</strong>, com sede em{' '}
        <strong>[MORADA]</strong>, NIPC <strong>[NIF]</strong>, contactável por email em{' '}
        <strong>[EMAIL DE CONTACTO]</strong> e por telefone em <strong>[TELEFONE]</strong>{' '}
        («nós»).
      </p>

      <h2>2. Objeto</h2>
      <p>
        O Serviço consiste no registo e monitorização da temperatura de arcas frigoríficas e
        congeladores através de sensores, com painel em tempo real, alertas e relatórios de
        conformidade HACCP. O Serviço é prestado a profissionais — restaurantes e outros
        operadores da cadeia de frio —, no âmbito da sua atividade.
      </p>

      <h2>3. Conta e acesso</h2>
      <p>
        A criação de conta exige o nome do restaurante, um email válido e uma palavra-passe. A
        conta só fica utilizável após confirmação do email. És responsável por manter a
        palavra-passe confidencial e por toda a atividade realizada na tua conta. Deves
        comunicar-nos de imediato qualquer utilização não autorizada.
      </p>

      <h2>4. Período de teste</h2>
      <p>
        Cada conta nova começa com <strong>14 dias de teste</strong> sem cartão. Findo esse
        prazo, o acesso aos dados fica suspenso até ser ativada uma subscrição. As contas de
        demonstração são temporárias e podem ser eliminadas após o prazo.
      </p>

      <h2>5. Preços e pagamento</h2>
      <p>A subscrição é mensal e varia com o número de arcas monitorizadas:</p>
      <ul>
        <li>
          <strong>Plano 1–3 arcas</strong> — 29 €/mês
        </li>
        <li>
          <strong>Plano 4–10 arcas</strong> — 59 €/mês
        </li>
        <li>
          <strong>Plano 11–25 arcas</strong> — 99 €/mês
        </li>
      </ul>
      <p>
        Acima de 25 arcas, o preço é definido caso a caso. Quando o número de arcas passa para
        outro escalão, o valor mensal é ajustado de forma proporcional a partir dessa data. Os
        preços indicados não incluem IVA, quando aplicável. O pagamento é processado pela Stripe
        e as faturas ficam disponíveis na área de gestão da subscrição.
      </p>

      <h3>Equipamento</h3>
      <p>
        O equipamento (sensores e respetiva instalação) é objeto de orçamento próprio e é
        faturado separadamente da subscrição. As condições de garantia do equipamento constam
        do documento de venda ou instalação respetivo.
      </p>

      <h2>6. Renovação e cancelamento</h2>
      <p>
        A subscrição renova-se automaticamente por períodos mensais, salvo cancelamento antes
        do fim do período em curso, através da área de gestão da subscrição. O cancelamento
        produz efeitos no fim do período já pago; não há reembolso de períodos parciais, sem
        prejuízo dos direitos legais do consumidor quando aplicáveis.
      </p>

      <h2>7. Obrigações do utilizador</h2>
      <ul>
        <li>Fornecer informação verdadeira e mantê-la atualizada.</li>
        <li>Não utilizar o Serviço para fins ilícitos nem interferir com o seu funcionamento.</li>
        <li>
          Instalar e manter os sensores conforme as instruções; o Serviço complementa, mas não
          substitui, os procedimentos HACCP a cargo do operador.
        </li>
      </ul>

      <h2>8. Garantia e responsabilidade</h2>
      <p>
        Empregamos diligência razoável para manter o Serviço disponível e correto, mas o Serviço
        é fornecido «tal como está». Não somos responsáveis por falhas de comunicação (internet,
        rede móvel, WhatsApp) nem por decisões tomadas com base nas leituras apresentadas. Na
        medida máxima permitida por lei, a nossa responsabilidade limita-se ao valor das
        mensalidades pagas nos 12 meses anteriores ao facto que a originou.
      </p>

      <h2>9. Proteção de dados</h2>
      <p>
        O tratamento de dados pessoais rege-se pela nossa{' '}
        <a href="/privacidade">Política de Privacidade</a>, que faz parte integrante destes
        Termos.
      </p>

      <h2>10. Alterações</h2>
      <p>
        Podemos alterar estes Termos; as alterações relevantes são comunicadas por email ou no
        painel com antecedência razoável. O uso continuado do Serviço após a entrada em vigor
        significa aceitação das novas condições.
      </p>

      <h2>11. Lei aplicável e foro</h2>
      <p>
        Estes Termos regem-se pela lei portuguesa. Para litígios de consumo, o consumidor pode
        recorrer às entidades de resolução alternativa de litígios. Sempre que a lei o permita,
        é competente o foro da comarca de <strong>[COMARCA]</strong>.
      </p>
    </LegalLayout>
  );
}
