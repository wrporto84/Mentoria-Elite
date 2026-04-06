'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, User, Bot, X, Loader2, MessageSquare } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface TeacherChatProps {
  subjectName: string;
  topicTitle: string;
  apiKey: string;
}

export default function TeacherChat({ subjectName, topicTitle, apiKey }: TeacherChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      text: `Olá! Sou seu Professor Virtual de plantão. Estou aqui para ajudar com qualquer dúvida sobre **${topicTitle}** da matéria de **${subjectName}**. O que você gostaria de aprofundar?`
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: input.trim()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      if (!apiKey) {
        throw new Error('A chave da API (API Key) não foi configurada. Por favor, adicione-a nas configurações do AI Studio.');
      }
      const ai = new GoogleGenAI({ apiKey });
      
      const chatHistory = messages.map(m => `${m.role === 'user' ? 'Aluno' : 'Professor'}: ${m.text}`).join('\n');
      
      const prompt = `
Você é um professor particular especialista em concursos públicos.
O aluno está estudando a matéria "${subjectName}", especificamente o tópico "${topicTitle}".
Responda de forma clara, didática, objetiva e focada em como o assunto cai em provas (bancas como Cebraspe, FGV, FCC).
Use formatação markdown para destacar palavras-chave, criar listas ou tabelas se necessário.

IMPORTANTE: Se a matéria for de exatas (como Raciocínio Lógico, Matemática, Física, Estatística, etc.), utilize OBRIGATORIAMENTE a sintaxe LaTeX (envolvida por $ ou $$) para todas as fórmulas, símbolos lógicos (ex: $\\land$, $\\lor$, $\\rightarrow$, $\\leftrightarrow$), equações e notações matemáticas. Isso é essencial para a correta renderização do conteúdo.

Histórico da conversa:
${chatHistory}
Aluno: ${userMessage.text}
Professor:`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: response.text || 'Desculpe, não consegui processar sua dúvida no momento.'
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error: any) {
      console.error('Error calling Gemini:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: `Desculpe, ocorreu um erro ao conectar com o servidor. Detalhes: ${error.message || String(error)}`
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <motion.button
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(true);
        }}
        className="fixed bottom-6 right-6 z-50 bg-[#002366] text-white p-4 rounded-full shadow-2xl flex items-center gap-2 hover:bg-[#001b4d] transition-colors border-2 border-[#C5B358]"
      >
        <MessageSquare className="w-6 h-6" />
        <span className="font-bold hidden sm:inline">Professor Virtual</span>
      </motion.button>

      {/* Chat Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            onClick={(e) => e.stopPropagation()}
            className="fixed bottom-24 right-6 z-50 w-[90vw] sm:w-[400px] h-[500px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="bg-[#002366] text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="bg-[#C5B358] p-2 rounded-full">
                  <Bot className="w-5 h-5 text-[#002366]" />
                </div>
                <div>
                  <h3 className="font-bold">Professor Virtual</h3>
                  <p className="text-xs text-slate-300">Plantão de Dúvidas</p>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
              {messages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    msg.role === 'user' ? 'bg-slate-200 text-slate-600' : 'bg-[#002366] text-white'
                  }`}>
                    {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${
                    msg.role === 'user' 
                      ? 'bg-[#002366] text-white rounded-tr-none' 
                      : 'bg-white border border-slate-200 text-slate-700 rounded-tl-none shadow-sm'
                  }`}>
                    {msg.role === 'user' ? (
                      <p>{msg.text}</p>
                    ) : (
                      <div className="prose prose-sm prose-slate max-w-none prose-p:leading-relaxed prose-pre:bg-slate-100 prose-pre:text-slate-800">
                        <ReactMarkdown 
                          remarkPlugins={[remarkMath]} 
                          rehypePlugins={[rehypeKatex]}
                          components={{
                            a: ({node, ...props}) => {
                              let href = props.href || '';
                              if (href && !href.startsWith('http') && !href.startsWith('mailto:') && !href.startsWith('tel:') && !href.startsWith('#') && !href.startsWith('/')) {
                                href = 'https://' + href;
                              }
                              return <a {...props} href={href} target="_blank" rel="noopener noreferrer" />;
                            }
                          }}
                        >
                          {msg.text}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#002366] text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="bg-white border border-slate-200 p-3 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-2 text-slate-500 text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Digitando...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 bg-white border-t border-slate-200 shrink-0">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Faça sua pergunta..."
                  className="flex-1 bg-slate-100 border-transparent focus:bg-white focus:border-[#002366] focus:ring-2 focus:ring-[#002366]/20 rounded-xl px-4 py-2 text-sm transition-all outline-none"
                  disabled={isLoading}
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  className="bg-[#002366] text-white p-2 rounded-xl hover:bg-[#001b4d] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
