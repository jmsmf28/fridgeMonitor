import { useState, useRef, useEffect } from 'react';
import './AIAssistant.css';

const AIAssistant = ({ t }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: t.aiGreeting || 'Olá! Como posso ajudar-te hoje sobre o FridgeMonitor?' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = input.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setInput('');
    setIsLoading(true);

    // Simulate AI response based on landing page content
    setTimeout(() => {
      let response = "";
      const lowerMsg = userMessage.toLowerCase();

      if (lowerMsg.includes("preço") || lowerMsg.includes("custo") || lowerMsg.includes("pagar")) {
        response = "Os nossos planos começam em 29€/mês para até 3 arcas. Temos também o plano de 59€ (até 10 arcas) e 99€ (até 25 arcas). Todos incluem 14 dias de teste grátis!";
      } else if (lowerMsg.includes("haccp") || lowerMsg.includes("relatório") || lowerMsg.includes("pdf")) {
        response = "O FridgeMonitor gera relatórios PDF mensais em conformidade com o HACCP, com leituras automáticas de manhã e à tarde.";
      } else if (lowerMsg.includes("whatsapp") || lowerMsg.includes("alerta") || lowerMsg.includes("aviso")) {
        response = "Sim! Recebes alertas automáticos via WhatsApp assim que uma arca sai do intervalo de temperatura seguro.";
      } else if (lowerMsg.includes("instalação") || lowerMsg.includes("como funciona") || lowerMsg.includes("sensor")) {
        response = "A instalação é simples: colocas o nosso sensor na arca, ele liga-se à rede e começa a enviar dados para o teu painel em tempo real.";
      } else if (lowerMsg.includes("demo") || lowerMsg.includes("testar") || lowerMsg.includes("experimentar")) {
        response = "Podes experimentar a nossa demonstração live ou criar uma conta para usufruir de 14 dias de teste sem compromisso.";
      } else if (lowerMsg.includes("obrigado") || lowerMsg.includes("obrigada")) {
        response = "De nada! Estou aqui para ajudar. Se tiveres mais alguma dúvida, basta perguntar!";
      } else {
        response = "Boa pergunta! O FridgeMonitor é um sistema completo de monitorização de frio com alertas WhatsApp e relatórios HACCP. Gostarias de saber mais sobre preços, instalação ou os alertas?";
      }

      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
      setIsLoading(false);
    }, 1000);
  };

  return (
    <div className={`ai-widget ${isOpen ? 'open' : ''}`}>
      {!isOpen && (
        <button className="ai-fab" onClick={() => setIsOpen(true)} aria-label="Abrir assistente AI">
          <span>🤖</span>
        </button>
      )}

      {isOpen && (
        <div className="ai-chat-window">
          <div className="ai-chat-header">
            <h3>Assistente FridgeMonitor</h3>
            <button className="ai-close" onClick={() => setIsOpen(false)}>×</button>
          </div>

          <div className="ai-messages">
            {messages.map((m, i) => (
              <div key={i} className={`ai-message ${m.role}`}>
                <div className="ai-message-bubble">{m.content}</div>
              </div>
            ))}
            {isTyping && <div className="ai-message assistant typing"><div className="ai-message-bubble">...</div></div>}
            <div ref={messagesEndRef} />
          </div>

          <form className="ai-input-area" onSubmit={handleSend}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escreve a tua pergunta..."
              disabled={isTyping}
            />
            <button type="submit" disabled={isTyping || !input.trim()}>Enviar</button>
          </form>
        </div>
      )}
    </div>
  );
};

export default AIAssistant;
