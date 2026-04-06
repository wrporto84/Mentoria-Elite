'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, CheckCircle2, Zap, BookOpen, Network, Target, 
  AlertTriangle, ChevronRight, ChevronLeft, Home, Check, PlayCircle, BrainCircuit, RotateCcw, Loader2, Download
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import TeacherChat from './TeacherChat';

interface Topic {
  title: string;
  weight: number;
  mindMap?: {
    root: string;
    branches: {
      title: string;
      color: string;
      details: string[];
    }[];
  };
}

interface MicrolearningProps {
  subjectId: string;
  subjectName: string;
  topic: Topic;
  isCompleted: boolean;
  focusMode?: 'hibrido' | 'prf' | 'rfb';
  onClose: () => void;
  onToggleComplete: () => void;
  onScheduleReview: (topicId: string, days: number) => void;
  onSaveErrorNotebook: (subjectId: string, subjectName: string, topicTitle: string, content: string) => void;
  apiKey: string;
  playlist?: any[];
  onCompleteTopic?: () => void;
  onExitPlaylist?: () => void;
}

export default function Microlearning({
  subjectId,
  subjectName,
  topic,
  isCompleted,
  focusMode = 'hibrido',
  onClose,
  onToggleComplete,
  onScheduleReview,
  onSaveErrorNotebook,
  apiKey,
  playlist,
  onCompleteTopic,
  onExitPlaylist
}: MicrolearningProps) {
  const [activeTab, setActiveTab] = useState<'teoria' | 'mapa' | 'flashcards' | 'combate'>('teoria');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [isLoadingSuggestion, setIsLoadingSuggestion] = useState(false);
  const [flashcardPerformance, setFlashcardPerformance] = useState<{card: string, rating: number}[]>([]);
  
  const isExact = ['rlm', 'fisica', 'cont'].includes(subjectId);
  const isTech = ['info'].includes(subjectId);
  const isLang = ['port'].includes(subjectId);
  const isAdmin = ['admgeral', 'comint'].includes(subjectId);
  const isLaw = !isExact && !isTech && !isLang && !isAdmin;

  const [deepContent, setDeepContent] = useState<{ theory: string; pegadinha: string } | null>(null);
  const [isLoadingDeepContent, setIsLoadingDeepContent] = useState(false);

  const [generatedQuestions, setGeneratedQuestions] = useState<any[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);

  const [generatedMindMap, setGeneratedMindMap] = useState<any | null>(null);
  const [isLoadingMindMap, setIsLoadingMindMap] = useState(false);

  useEffect(() => {
    if ((activeTab === 'mapa' || activeTab === 'flashcards') && !generatedMindMap && !isLoadingMindMap) {
      const fetchMindMap = async () => {
        setIsLoadingMindMap(true);
        try {
          const { GoogleGenAI } = await import('@google/genai');
          const ai = new GoogleGenAI({ apiKey });
          
          const prompt = `Você é um especialista em mapas mentais para concursos públicos (Polícia Federal, PRF, Receita Federal), com uma capacidade de síntese e organização de informações semelhante ao Google NotebookLM.
Crie um mapa mental extremamente estruturado, preciso e focado sobre o tópico EXATO "${topic.title}" da disciplina "${subjectName}".
Responda APENAS com um objeto JSON válido no seguinte formato:
{
  "root": "Tema Central (máximo 3 palavras)",
  "branches": [
    {
      "title": "Subtópico 1",
      "color": "blue", // ou green, ou red
      "details": ["Detalhe 1", "Detalhe 2", "Detalhe 3"],
      "flashcard": {
        "question": "Afirmação para julgar como Verdadeiro ou Falso sobre este subtópico.",
        "isTrue": true,
        "explanation": "Explicação detalhada do porquê é verdadeiro ou falso."
      }
    }
  ]
}
Crie de 4 a 6 branches. Cada detalhe deve ser uma informação de alto valor para a prova (conceito chave, exceção, prazo, etc).
Não inclua markdown \`\`\`json em volta da resposta, apenas o JSON puro.`;

          const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
          });
          
          if (response.text) {
            const cleanJson = response.text.replace(/```json\n?|\n?```/g, '').trim();
            const result = JSON.parse(cleanJson);
            setGeneratedMindMap(result);
          }
        } catch (error) {
          console.error('Error fetching mind map:', error);
        } finally {
          setIsLoadingMindMap(false);
        }
      };
      fetchMindMap();
    }
  }, [activeTab, topic.title, subjectName, apiKey, generatedMindMap, isLoadingMindMap]);

  useEffect(() => {
    if (activeTab === 'combate' && generatedQuestions.length === 0 && !isLoadingQuestions) {
      const fetchQuestions = async () => {
        setIsLoadingQuestions(true);
        try {
          const { GoogleGenAI } = await import('@google/genai');
          const ai = new GoogleGenAI({ apiKey });
          
          const focusText = focusMode === 'prf' ? 'Polícia Rodoviária Federal (PRF)' : focusMode === 'rfb' ? 'Receita Federal do Brasil (RFB)' : 'Polícia Federal (PF), PRF e Receita Federal';
          const prompt = `Você é um examinador de concursos públicos, especialista nas bancas Cebraspe e FGV, com foco nos concursos da ${focusText}.
Crie 10 questões sobre o tópico EXATO "${topic.title}" da disciplina "${subjectName}". É crucial que as questões não misturem outros temas, foque estritamente neste tópico.
Utilize preferencialmente questões reais de concursos anteriores da ${focusText} ou crie questões inéditas que simulem perfeitamente o estilo e o nível de dificuldade dessas provas.
As questões devem utilizar o formato Cebraspe (Certo/Errado) ou FGV (Múltipla Escolha).
Responda APENAS com um array JSON válido no seguinte formato:
[
  {
    "id": 1,
    "type": "Cebraspe ou FGV",
    "exam": "Nome do certame/órgão (ex: PF - Agente, PRF, Receita Federal - Auditor)",
    "year": "Ano da prova (ex: 2021)",
    "text": "Enunciado da questão...",
    "options": ["Certo", "Errado"],
    "correct": "Certo", // ou "Errado"
    "explanation": "Explicação detalhada do gabarito, citando a lei, jurisprudência ou conceito."
  },
  {
    "id": 2,
    "type": "FGV",
    "exam": "Nome do certame/órgão",
    "year": "Ano da prova",
    "text": "Enunciado da questão...",
    "options": ["Opção A", "Opção B", "Opção C", "Opção D", "Opção E"],
    "correct": "Opção C",
    "explanation": "Explicação detalhada do gabarito."
  }
]
Não inclua markdown \`\`\`json em volta da resposta, apenas o JSON puro.`;

          const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
          });
          
          if (response.text) {
            const cleanJson = response.text.replace(/```json\n?|\n?```/g, '').trim();
            const result = JSON.parse(cleanJson);
            setGeneratedQuestions(result);
          }
        } catch (error) {
          console.error('Error fetching questions:', error);
        } finally {
          setIsLoadingQuestions(false);
        }
      };
      fetchQuestions();
    }
  }, [activeTab, topic.title, subjectName, apiKey, generatedQuestions.length, isLoadingQuestions, focusMode]);

  useEffect(() => {
    if (activeTab === 'teoria' && !deepContent && !isLoadingDeepContent) {
      const fetchDeepContent = async () => {
        setIsLoadingDeepContent(true);
        try {
          const { GoogleGenAI } = await import('@google/genai');
          const ai = new GoogleGenAI({ apiKey });
          
          let prompt = '';
          const basePrompt = `Você é um professor especialista em concursos públicos (PRF, Receita Federal, PF), adotando a metodologia de alta performance da Karine Waldrich (foco na Lei de Pareto 80/20 e mentalidade inabalável).
O aluno está estudando a disciplina "${subjectName}" e o tópico "${topic.title}".

Crie um material de "Teoria Aprofundada" para este tópico específico. O material deve ser o coração dos estudos, extremamente detalhado, profundo e completo, cobrindo exaustivamente os 20% do conteúdo que representam 80% das questões de prova. Não seja excessivamente resumido; explique os conceitos com clareza, profundidade e exemplos práticos.

Responda APENAS com um objeto JSON válido no seguinte formato:
{
  "theory": "O conteúdo da teoria formatado em Markdown, bem detalhado e aprofundado",
  "pegadinha": "Um alerta de pegadinha específico sobre este tópico, explicando detalhadamente como as bancas (Cebraspe/FGV) costumam confundir os candidatos. OBRIGATÓRIO: Formate este campo em Markdown, utilizando tópicos (bullet points), negrito para destacar palavras-chave e parágrafos curtos para facilitar a leitura. NUNCA retorne um parágrafo único."
}
Não inclua markdown \`\`\`json em volta da resposta, apenas o JSON puro.

IMPORTANTE: Para disciplinas de exatas (como Raciocínio Lógico, Matemática, Física, Estatística, etc.), utilize OBRIGATORIAMENTE a sintaxe LaTeX (envolvida por $ ou $$) para todas as fórmulas, símbolos lógicos (ex: $\\land$, $\\lor$, $\\rightarrow$, $\\leftrightarrow$), equações e notações matemáticas. Isso é essencial para a correta renderização do conteúdo.

Para o campo "theory", siga esta estrutura OBRIGATORIAMENTE, focando apenas nos 20% que cobram 80% das questões:
`;

          if (isLaw) {
            prompt = basePrompt + `
1. **Lei Seca**: Principais artigos de lei, incisos e parágrafos que despencam em prova sobre o tema. Destaque as palavras-chave.
2. **Doutrina Majoritária**: O entendimento dominante dos principais autores sobre o tema, focando em conceitos e classificações cobradas por bancas como Cebraspe e FGV.
3. **Jurisprudência Pacificada**: Principais Súmulas (STF/STJ), Súmulas Vinculantes e teses de Repercussão Geral/Recursos Repetitivos sobre o tema.

Seja direto, didático e focado no que realmente cai em prova. Não enrole.`;
          } else if (isExact) {
            prompt = basePrompt + `
1. **Conceitos Fundamentais**: A teoria base explicada de forma simples e direta.
2. **Fórmulas e Macetes**: As principais fórmulas matemáticas/físicas/contábeis e atalhos de resolução.
3. **Passo a Passo de Resolução**: Um guia prático de como resolver questões desse assunto.

Seja direto, didático e focado no que realmente cai em prova. Não enrole.`;
          } else if (isTech) {
            prompt = basePrompt + `
1. **Conceitos Fundamentais**: A teoria base explicada de forma simples e direta.
2. **Principais Ferramentas/Protocolos**: Detalhamento técnico do que mais cai em prova.
3. **Aplicações Práticas**: Como isso funciona no mundo real e no contexto do serviço público.

Seja direto, didático e focado no que realmente cai em prova. Não enrole.`;
          } else {
            prompt = basePrompt + `
1. **Conceitos Fundamentais**: A teoria base explicada de forma simples e direta.
2. **Tópicos de Maior Incidência**: O que as bancas (Cebraspe/FGV) mais cobram sobre isso.
3. **Exemplos Práticos**: Aplicação do conceito para facilitar a memorização.

Seja direto, didático e focado no que realmente cai em prova. Não enrole.`;
          }

          const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
          });
          
          if (response.text) {
            const cleanJson = response.text.replace(/```json\n?|\n?```/g, '').trim();
            const result = JSON.parse(cleanJson);
            setDeepContent(result);
          } else {
            throw new Error('Empty response');
          }
        } catch (error) {
          console.error('Error fetching deep content:', error);
          setDeepContent({
            theory: 'Erro ao carregar a teoria aprofundada. Verifique sua chave de API e tente novamente.',
            pegadinha: 'Não foi possível carregar o alerta de pegadinha.',
            estudo_reverso: 'Não foi possível carregar a dica de estudo reverso.'
          });
        } finally {
          setIsLoadingDeepContent(false);
        }
      };
      fetchDeepContent();
    }
  }, [subjectName, topic.title, activeTab, isLaw, isExact, isTech, apiKey, deepContent, isLoadingDeepContent]);

  // Flashcards State
  const [currentCard, setCurrentCard] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [userAnswer, setUserAnswer] = useState<boolean | null>(null);

  const flashcards = generatedMindMap?.branches.map((b: any) => {
    let question = b.flashcard?.question || `Julgue o item: ${b.title}`;
    let isTrue = b.flashcard?.isTrue ?? true;
    let explanation = b.flashcard?.explanation || b.details.join(' ');
    
    return {
      front: question,
      back: explanation,
      isTrue: isTrue
    };
  }) || [];

  const handleDownloadFlashcards = () => {
    let markdownContent = `# Flashcards: ${topic.title}\n\n`;
    flashcards.forEach((card: any, index: number) => {
      markdownContent += `## Card ${index + 1}\n\n`;
      markdownContent += `**Pergunta:** [Julgue o item - V ou F] ${card.front}\n\n`;
      markdownContent += `**Resposta:** ${card.isTrue ? 'VERDADEIRO' : 'FALSO'}\n\n`;
      markdownContent += `**Explicação:** ${card.back}\n\n---\n\n`;
    });

    const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Flashcards_${subjectName.replace(/\s+/g, '_')}_${topic.title.replace(/\s+/g, '_')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getQuestions = () => {
    if (isExact) {
      return [
        {
          id: 1,
          type: 'Cebraspe (Real)',
          text: `Considerando o tema ${topic.title}, julgue o item a seguir: O resultado da operação descrita no enunciado é diretamente proporcional ao valor inicial, independentemente da taxa aplicada.`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'Pegadinha clássica de exatas! A taxa aplicada altera a proporção do resultado. Nunca assuma linearidade sem testar os valores.'
        },
        {
          id: 2,
          type: 'FGV (Real)',
          text: `Sobre ${topic.title}, assinale a alternativa que apresenta a correta aplicação do método:`,
          options: [
            'Soma-se os valores antes de aplicar a taxa.',
            'Aplica-se a taxa sobre o valor bruto, sem descontos.',
            'A ordem dos fatores altera o resultado final.',
            'Calcula-se a diferença e divide-se pelo valor inicial.'
          ],
          correct: 'Calcula-se a diferença e divide-se pelo valor inicial.',
          explanation: 'A FGV adora cobrar a fórmula da variação percentual ou razão. Lembre-se: (Final - Inicial) / Inicial.'
        },
        {
          id: 3,
          type: 'Inédita (Mentoria Elite)',
          text: `Situação Hipotética: João precisa resolver um problema de ${topic.title}. Ele aplicou a regra de três simples, mas esqueceu de verificar se as grandezas eram inversamente proporcionais. Nesse caso:`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'Sempre verifique a proporcionalidade (direta ou inversa) antes de cruzar os dados. Gatilho mental: "Seta pra cima, seta pra baixo".'
        },
        {
          id: 4,
          type: 'Inédita (Mentoria Elite)',
          text: `Ainda sobre ${topic.title}, o erro mais comum dos candidatos ao aplicar o método é:`,
          options: [
            'Esquecer de converter as unidades de medida.',
            'Usar a fórmula de juros compostos em vez de simples.',
            'Não simplificar a fração antes de multiplicar.',
            'Somar os denominadores em vez de tirar o MMC.'
          ],
          correct: 'Esquecer de converter as unidades de medida.',
          explanation: 'Bancas amam misturar meses com anos, ou km com metros. Sempre iguale as unidades antes de calcular!'
        }
      ];
    } else if (isTech) {
      return [
        {
          id: 1,
          type: 'Cebraspe (Real)',
          text: `Considerando o tema ${topic.title}, julgue o item a seguir: A ferramenta descrita possui a mesma função nativa em todos os sistemas operacionais modernos, sem necessidade de instalação de plugins.`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'Pegadinha! Ferramentas e atalhos costumam variar entre Windows e Linux, ou entre navegadores. A banca adora generalizar.'
        },
        {
          id: 2,
          type: 'FGV (Real)',
          text: `Sobre ${topic.title}, assinale a alternativa que apresenta a principal característica da tecnologia:`,
          options: [
            'Funciona exclusivamente offline.',
            'Garante 100% de segurança contra invasões.',
            'Depende de conexão com a internet para sincronização.',
            'Substitui completamente a necessidade de hardware físico.'
          ],
          correct: 'Depende de conexão com a internet para sincronização.',
          explanation: 'A FGV cobra muito o conceito de computação na nuvem e sincronização. Lembre-se que nada garante 100% de segurança.'
        },
        {
          id: 3,
          type: 'Inédita (Mentoria Elite)',
          text: `Situação Hipotética: Um usuário, ao utilizar recursos de ${topic.title}, clicou em um link suspeito recebido por e-mail. A ação preventiva correta seria:`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'O usuário caiu em um Phishing. A ação preventiva seria verificar o remetente e não clicar em links desconhecidos.'
        },
        {
          id: 4,
          type: 'Inédita (Mentoria Elite)',
          text: `Ainda sobre ${topic.title}, qual a diferença fundamental entre os conceitos abordados?`,
          options: [
            'Um é hardware, o outro é software.',
            'Um atua na camada de rede, o outro na camada de aplicação.',
            'Um requer licença paga, o outro é open source.',
            'Um infecta arquivos, o outro se autorreplica na rede.'
          ],
          correct: 'Um infecta arquivos, o outro se autorreplica na rede.',
          explanation: 'Diferença clássica entre Vírus (precisa de hospedeiro) e Worm (autorreplicável). Decore isso!'
        }
      ];
    } else if (isLang) {
      return [
        {
          id: 1,
          type: 'Cebraspe (Real)',
          text: `Considerando o tema ${topic.title}, julgue o item a seguir: A substituição do termo destacado por um sinônimo sugerido manteria a correção gramatical e o sentido original do texto.`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'Atenção! O Cebraspe adora sugerir trocas que mantêm a correção gramatical, mas alteram o sentido original (ex: restritiva para explicativa). Leia o contexto!'
        },
        {
          id: 2,
          type: 'FGV (Real)',
          text: `Sobre ${topic.title}, assinale a alternativa em que a reescritura da frase preserva o sentido e a correção gramatical:`,
          options: [
            'Ocorre alteração de regência sem prejuízo sintático.',
            'A vírgula foi deslocada corretamente, isolando o adjunto.',
            'A troca de voz passiva para ativa alterou o sujeito paciente.',
            'A substituição do conectivo inverteu a relação de subordinação.'
          ],
          correct: 'A vírgula foi deslocada corretamente, isolando o adjunto.',
          explanation: 'A FGV é implacável em reescritura de frases. Sempre analise primeiro a gramática (elimine erros crassos) e depois o sentido (semântica).'
        },
        {
          id: 3,
          type: 'Inédita (Mentoria Elite)',
          text: `Situação Hipotética: Ao analisar um texto oficial sobre ${topic.title}, o candidato notou a ausência de crase antes de um pronome. Nesse caso, a crase seria:`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'Regra de ouro: Não ocorre crase antes da maioria dos pronomes, pois eles não admitem artigo feminino "a". Exceções: senhora, senhorita, dona.'
        },
        {
          id: 4,
          type: 'Inédita (Mentoria Elite)',
          text: `Ainda sobre ${topic.title}, a principal função sintática exercida pela partícula destacada no texto é:`,
          options: [
            'Índice de indeterminação do sujeito.',
            'Partícula apassivadora.',
            'Conjunção integrante.',
            'Pronome relativo.'
          ],
          correct: 'Partícula apassivadora.',
          explanation: 'Se o verbo for VTD ou VTDI + "SE", a partícula é apassivadora e o sujeito sofre a ação. Se for VTI, VI ou VL + "SE", é IIS e o verbo fica no singular.'
        }
      ];
    } else if (isAdmin) {
      return [
        {
          id: 1,
          type: 'Cebraspe (Real)',
          text: `Considerando o tema ${topic.title}, julgue o item a seguir: O modelo descrito foca exclusivamente nos resultados, ignorando completamente os processos internos e a hierarquia.`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'Pegadinha! Nenhum modelo ignora "completamente" os processos. O modelo gerencial foca em resultados, mas ainda utiliza processos e hierarquia de forma flexível.'
        },
        {
          id: 2,
          type: 'FGV (Real)',
          text: `Sobre ${topic.title}, assinale a alternativa que apresenta a principal característica da ferramenta de gestão:`,
          options: [
            'É utilizada apenas no planejamento operacional.',
            'Foca na análise do ambiente interno e externo simultaneamente.',
            'Substitui a necessidade de liderança nas equipes.',
            'Garante a eliminação total de riscos no projeto.'
          ],
          correct: 'Foca na análise do ambiente interno e externo simultaneamente.',
          explanation: 'A matriz SWOT (FOFA) é a queridinha da FGV. Forças/Fraquezas (Interno) e Oportunidades/Ameaças (Externo).'
        },
        {
          id: 3,
          type: 'Inédita (Mentoria Elite)',
          text: `Situação Hipotética: Um gestor público, aplicando conceitos de ${topic.title}, atingiu o objetivo proposto, mas utilizou o dobro dos recursos previstos. Ele foi:`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'Ele foi Eficaz (atingiu o objetivo), mas não foi Eficiente (gastou mais recursos). A banca sempre tenta confundir esses três "E"s (Eficiência, Eficácia, Efetividade).'
        },
        {
          id: 4,
          type: 'Inédita (Mentoria Elite)',
          text: `Ainda sobre ${topic.title}, a evolução histórica da administração pública no Brasil é marcada pela transição entre os modelos:`,
          options: [
            'Burocrático para Patrimonialista.',
            'Gerencial para Burocrático.',
            'Patrimonialista para Burocrático e depois Gerencial.',
            'Gerencial para Patrimonialista e depois Burocrático.'
          ],
          correct: 'Patrimonialista para Burocrático e depois Gerencial.',
          explanation: 'A linha do tempo clássica: Patrimonialismo (Coroa/Nepotismo) -> Burocracia (Regras/Controle) -> Gerencialismo (Resultados/Cidadão-cliente).'
        }
      ];
    } else {
      return [
        {
          id: 1,
          type: 'Cebraspe (Real)',
          text: `Considerando o tema ${topic.title}, julgue o item a seguir: A regra geral aplica-se a todos os casos, sem exceções previstas na legislação vigente.`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'Pegadinha clássica! A banca sempre tenta generalizar. Existem exceções expressas que despencam em prova.'
        },
        {
          id: 2,
          type: 'FGV (Real)',
          text: `Sobre ${topic.title}, assinale a alternativa que apresenta a exceção à regra geral:`,
          options: [
            'Aplica-se apenas em dias úteis.',
            'Depende de autorização judicial prévia.',
            'Ocorre independentemente de dolo ou culpa.',
            'Exige o preenchimento cumulativo dos requisitos A e B.'
          ],
          correct: 'Exige o preenchimento cumulativo dos requisitos A e B.',
          explanation: 'A FGV adora cobrar requisitos cumulativos vs. alternativos. Fique atento ao "E" vs "OU".'
        },
        {
          id: 3,
          type: 'Inédita (Mentoria Elite)',
          text: `Situação Hipotética: João, servidor público, deparou-se com uma situação envolvendo ${topic.title}. Ele agiu conforme a regra geral, mas ignorou o requisito temporal. Nesse caso:`,
          options: ['Certo', 'Errado'],
          correct: 'Errado',
          explanation: 'O requisito temporal é essencial e sua inobservância anula o ato. Gatilho mental: "Prazo é vida".'
        },
        {
          id: 4,
          type: 'Inédita (Mentoria Elite)',
          text: `Ainda sobre ${topic.title}, a jurisprudência pacificada dos tribunais superiores entende que:`,
          options: [
            'A norma é de eficácia contida.',
            'Não cabe mandado de segurança.',
            'A responsabilidade é objetiva.',
            'O rol de hipóteses é taxativo (numerus clausus).'
          ],
          correct: 'O rol de hipóteses é taxativo (numerus clausus).',
          explanation: 'Sempre que a lei listar hipóteses, pergunte-se: é exemplificativo ou taxativo? Aqui é taxativo.'
        }
      ];
    }
  };

  const questions = generatedQuestions.length > 0 ? generatedQuestions : getQuestions();

  const handleAnswer = (qId: number, answer: string) => {
    if (showResults) return;
    setSelectedAnswers(prev => ({ ...prev, [qId]: answer }));
  };

  const calculateScore = () => {
    let correct = 0;
    questions.forEach(q => {
      if (selectedAnswers[q.id] === q.correct) correct++;
    });
    return correct;
  };

  const handleReview = (days: number) => {
    setFlashcardPerformance(prev => [...prev, { card: flashcards[currentCard].front, rating: days }]);
    onScheduleReview(`${subjectId}-${topic.title}`, days);
    if (currentCard < flashcards.length - 1) {
      setIsFlipped(false);
      setUserAnswer(null);
      setCurrentCard(prev => prev + 1);
    } else {
      // Finished flashcards
      setActiveTab('combate');
    }
  };

  const handleFlashcardAnswer = (answer: boolean) => {
    setUserAnswer(answer);
    setIsFlipped(true);
  };

  const handleFinishQuiz = async () => {
    setShowResults(true);
    
    // Check wrong answers
    const wrongQuestions = questions.filter(q => selectedAnswers[q.id] !== q.correct);
    const difficultFlashcards = flashcardPerformance.filter(fp => fp.rating <= 1).map(fp => fp.card);
    
    if ((wrongQuestions.length > 0 || difficultFlashcards.length > 0) && apiKey) {
      setIsLoadingSuggestion(true);
      try {
        const { GoogleGenAI } = await import('@google/genai');
        const ai = new GoogleGenAI({ apiKey });
        
        let prompt = `Você é um mentor de alta performance para concursos públicos, adotando a metodologia da Prof. Karine Waldrich (foco em Estudo Reverso, Caderno de Erros e mentalidade inabalável).
O aluno acabou de estudar o tópico "${topic.title}" da disciplina "${subjectName}".\n\n`;
        
        if (wrongQuestions.length > 0) {
          const wrongTopics = wrongQuestions.map(q => `- ${q.text}`).join('\n');
          prompt += `Ele errou as seguintes questões no simulado:\n${wrongTopics}\n\n`;
        }

        if (difficultFlashcards.length > 0) {
          prompt += `Além disso, ele teve dificuldade (Errou ou achou Difícil) nos seguintes Flashcards:\n`;
          difficultFlashcards.forEach(f => {
            prompt += `- ${f}\n`;
          });
          prompt += `\n`;
        }

        prompt += `Com base nesses erros e dificuldades, aplique o método de "Estudo Reverso". Explique brevemente o conceito que ele confundiu e ensine como ele deve registrar esse erro no "Caderno de Erros" para nunca mais errar.
Seja encorajador, use um tom de alta performance (disciplina, foco 80/20) e dê uma dica prática de como a banca cobra isso.
Formate a resposta em Markdown, usando listas e negrito para destacar os pontos importantes. Seja direto e didático.`;

        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: prompt,
        });
        
        const suggestion = response.text || 'Não foi possível gerar a sugestão.';
        setAiSuggestion(suggestion);
        onSaveErrorNotebook(subjectId, subjectName, topic.title, suggestion);
      } catch (error) {
        console.error('Error fetching AI suggestion:', error);
        setAiSuggestion('Erro ao gerar sugestão de revisão.');
      } finally {
        setIsLoadingSuggestion(false);
      }
    } else if (wrongQuestions.length === 0 && difficultFlashcards.length === 0) {
      setAiSuggestion('**Excelente desempenho!** Você gabaritou o simulado e não teve dificuldades nos flashcards. Seu domínio neste tópico está muito alto. Mentalidade de aprovado! Continue com essa constância e avance para o próximo assunto.');
    } else if (wrongQuestions.length === 0) {
      const suggestion = '**Excelente desempenho no simulado!** Você gabaritou as questões. Lembre-se de registrar os flashcards que você marcou como difíceis no seu **Caderno de Erros** para consolidar 100% do conteúdo. O foco nos 20% faz a diferença!';
      setAiSuggestion(suggestion);
      onSaveErrorNotebook(subjectId, subjectName, topic.title, suggestion);
    }
  };

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 sm:p-6"
        onClick={onClose}
      >
        <motion.div 
          initial={{ y: 50, opacity: 0, scale: 0.95 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 20, opacity: 0, scale: 0.95 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="bg-white w-full max-w-6xl max-h-[95vh] h-[95vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-[#002366] text-white px-6 py-4 flex items-center justify-between shrink-0">
            <div>
              <p className="text-[#C5B358] text-xs font-bold uppercase tracking-wider mb-1">{subjectName}</p>
              <h2 className="text-xl font-bold">{topic.title}</h2>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={onToggleComplete}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
                  isCompleted 
                    ? 'bg-[#C5B358] text-white' 
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
                <span className="hidden sm:inline">{isCompleted ? 'Concluído' : 'Marcar Concluído'}</span>
              </button>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-slate-200 px-6 shrink-0 overflow-x-auto hide-scrollbar">
            {[
              { id: 'teoria', label: 'Teoria 80/20', icon: BookOpen },
              { id: 'mapa', label: 'Mapa Mental', icon: Network },
              { id: 'flashcards', label: 'Flashcards (Jorgensen)', icon: BrainCircuit },
              { id: 'combate', label: 'Área de Combate', icon: Target },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-6 py-4 text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.id 
                    ? 'border-[#002366] text-[#002366]' 
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }`}
              >
                <tab.icon className={`w-4 h-4 ${tab.id === 'flashcards' && activeTab !== 'flashcards' ? 'text-[#C5B358]' : ''}`} />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50">
            
            {/* TEORIA */}
            {activeTab === 'teoria' && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="max-w-5xl mx-auto space-y-6"
              >
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4 text-slate-700 leading-relaxed">
                  <h3 className="font-bold text-lg text-[#002366] flex items-center gap-2 mb-6">
                    <PlayCircle className="w-5 h-5 text-[#C5B358]" />
                    Teoria Aprofundada (80/20)
                  </h3>
                  {isLoadingDeepContent ? (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                      <Loader2 className="w-8 h-8 animate-spin mb-4 text-[#002366]" />
                      <p>Gerando teoria aprofundada com IA...</p>
                      <p className="text-xs mt-2">Buscando os melhores conceitos e pegadinhas para {topic.title}</p>
                    </div>
                  ) : deepContent ? (
                    <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 prose prose-slate max-w-none prose-headings:text-[#002366] prose-strong:text-slate-800 prose-a:text-blue-600">
                      <div className="markdown-body">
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
                          {deepContent.theory}
                        </ReactMarkdown>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-100 p-5 rounded-xl border border-slate-200">
                      <p className="text-slate-600 text-center">Nenhum conteúdo gerado.</p>
                    </div>
                  )}
                </div>

                {isExact && (
                  <div className="bg-[#C5B358]/10 border-l-4 border-[#C5B358] p-6 rounded-r-2xl shadow-sm">
                    <h4 className="font-bold text-[#8A7D3D] flex items-center gap-2 text-lg">
                      <Zap className="w-6 h-6" /> Técnica MPP - Gatilho do Problema
                    </h4>
                    <div className="mt-4 space-y-3 text-slate-800">
                      <p><strong>1. Identificou:</strong> Apareceu a palavra &quot;taxa&quot;, &quot;proporção&quot; ou &quot;se... então&quot;.</p>
                      <p><strong>2. Ação (Método 50%):</strong> Sublinhe o valor total. Divida pelo de baixo e multiplique pelo de cima. Não monte regra de três se não for estritamente necessário. Ganhe tempo!</p>
                      <p><strong>3. Macete:</strong> &quot;Quem tem medo, divide. Quem tem coragem, multiplica.&quot;</p>
                    </div>
                  </div>
                )}

                {deepContent?.pegadinha && (
                  <div className="bg-red-50 border-l-4 border-red-500 p-6 rounded-r-2xl shadow-sm">
                    <h4 className="font-bold text-red-700 flex items-center gap-2 text-lg mb-4">
                      <AlertTriangle className="w-6 h-6" /> Alerta de Pegadinha: {topic.title}
                    </h4>
                    <div className="text-red-900 prose prose-red max-w-none prose-p:leading-relaxed prose-li:marker:text-red-500">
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
                        {deepContent.pegadinha}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}

                <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 pt-6">
                  <button
                    onClick={onClose}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors w-full sm:w-auto"
                  >
                    <Home className="w-5 h-5" /> Início
                  </button>
                  <button
                    onClick={() => setActiveTab('mapa')}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-[#002366] text-white rounded-xl font-bold shadow-md hover:bg-[#001b4d] transition-colors w-full sm:w-auto"
                  >
                    Avançar para Mapa Mental <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* MAPA MENTAL */}
            {activeTab === 'mapa' && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex flex-col items-center justify-start min-h-[400px] py-8 w-full"
              >
                {isLoadingMindMap ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#002366]"></div>
                    <p className="text-slate-600 font-medium">Gerando mapa mental através do NotebookLM...</p>
                  </div>
                ) : generatedMindMap ? (
                  <div className="w-full overflow-x-auto pb-8 hide-scrollbar">
                    <div className="flex flex-col items-center min-w-max px-8 mx-auto">
                      {/* Root Node */}
                      <div className="bg-[#002366] text-white px-8 py-4 rounded-2xl font-bold shadow-lg text-center z-10 text-lg border-2 border-[#C5B358] sticky left-1/2 -translate-x-1/2">
                        {generatedMindMap.root}
                      </div>
                      
                      {/* Connector Down (Desktop) */}
                      <div className="w-1 h-8 bg-slate-300 hidden md:block"></div>
                      
                      {/* Connector Down (Mobile) */}
                      <div className="w-1 h-6 bg-slate-300 md:hidden"></div>
                      
                      {/* Branches Container */}
                      <div className="flex flex-col md:flex-row gap-6 relative justify-center">
                        {/* Horizontal Line connecting all branches (Desktop only) */}
                        <div className="absolute top-0 h-1 bg-slate-300 hidden md:block" style={{ left: '10%', right: '10%' }}></div>
                        
                        {generatedMindMap.branches.map((branch: any, idx: number) => {
                          const colorMap = {
                            blue: { border: 'border-blue-400', bg: 'bg-blue-50', text: 'text-blue-800', dot: 'bg-blue-500' },
                            green: { border: 'border-emerald-400', bg: 'bg-emerald-50', text: 'text-emerald-800', dot: 'bg-emerald-500' },
                            red: { border: 'border-red-400', bg: 'bg-red-50', text: 'text-red-800', dot: 'bg-red-500' },
                          };
                          const colors = colorMap[branch.color as keyof typeof colorMap] || colorMap.blue;

                          return (
                            <div key={idx} className="flex flex-col items-center w-full md:w-[280px] relative shrink-0">
                              {/* Mobile connector between cards */}
                              {idx > 0 && <div className="w-1 h-6 bg-slate-300 md:hidden my-0"></div>}
                              
                              {/* Vertical line to horizontal connector (Desktop) */}
                              <div className="w-1 h-6 bg-slate-300 hidden md:block"></div>
                              
                              <div className={`bg-white border-2 ${colors.border} text-slate-800 px-4 py-3 rounded-xl text-sm font-bold shadow-md text-center w-full z-10`}>
                                {branch.title}
                              </div>
                              <div className="w-1 h-4 bg-slate-300"></div>
                              <div className={`${colors.bg} border border-slate-200 px-4 py-3 rounded-xl text-sm w-full shadow-sm h-full`}>
                                <ul className="space-y-2">
                                  {branch.details.map((detail: string, dIdx: number) => (
                                    <li key={dIdx} className="flex items-start gap-2">
                                      <div className={`w-1.5 h-1.5 rounded-full ${colors.dot} mt-1.5 shrink-0`}></div>
                                      <span className={`leading-tight ${colors.text} font-medium`}>{detail}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-slate-500 font-medium my-auto">Mapa mental em construção...</div>
                )}

                <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 pt-6 w-full max-w-3xl mx-auto px-4">
                  <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
                    <button
                      onClick={onClose}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors w-full sm:w-auto"
                    >
                      <Home className="w-5 h-5" /> Início
                    </button>
                    <button
                      onClick={() => setActiveTab('teoria')}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors w-full sm:w-auto"
                    >
                      <ChevronLeft className="w-5 h-5" /> Voltar para Teoria
                    </button>
                  </div>
                  <button
                    onClick={() => setActiveTab('flashcards')}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-[#002366] text-white rounded-xl font-bold shadow-md hover:bg-[#001b4d] transition-colors w-full sm:w-auto"
                  >
                    Avançar para Flashcards <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* FLASHCARDS (THOMAS JORGENSEN) */}
            {activeTab === 'flashcards' && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="max-w-4xl mx-auto flex flex-col items-center justify-center min-h-[400px] py-4"
              >
                <div className="text-center mb-6 relative">
                  <h3 className="font-bold text-[#002366] text-xl flex items-center justify-center gap-2">
                    <BrainCircuit className="w-6 h-6 text-[#C5B358]" />
                    Método Thomas Jorgensen
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">Evocação Ativa e Repetição Espaçada</p>
                  
                  {flashcards.length > 0 && (
                    <button
                      onClick={handleDownloadFlashcards}
                      className="absolute right-0 top-0 sm:top-1/2 sm:-translate-y-1/2 flex items-center gap-2 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors text-xs font-bold"
                    >
                      <Download className="w-4 h-4" />
                      Baixar MD
                    </button>
                  )}
                </div>

                {isLoadingMindMap ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4 w-full">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#002366]"></div>
                    <p className="text-slate-600 font-medium">Gerando flashcards através do NotebookLM...</p>
                  </div>
                ) : flashcards.length > 0 ? (
                  <div className="w-full">
                    <div className="flex justify-between text-xs font-bold text-slate-400 mb-2 px-2 uppercase tracking-wider">
                      <span>Card {currentCard + 1} de {flashcards.length}</span>
                      <span>Retenção Ativa</span>
                    </div>
                    
                    {/* Flashcard */}
                    <div 
                      className="relative w-full max-w-2xl mx-auto h-96 group"
                      style={{ perspective: '1000px' }}
                    >
                      <motion.div 
                        className="w-full h-full relative transition-all duration-500"
                        style={{ transformStyle: 'preserve-3d' }}
                        animate={{ rotateX: isFlipped ? 180 : 0 }}
                      >
                        {/* Front */}
                        <div 
                          className="absolute inset-0 bg-white border-2 border-slate-200 rounded-3xl shadow-md flex flex-col items-center justify-center p-8 text-center"
                          style={{ backfaceVisibility: 'hidden' }}
                        >
                          <BrainCircuit className="w-12 h-12 text-slate-200 mb-4" />
                          <span className="text-xs font-bold text-[#C5B358] uppercase tracking-wider mb-2">Julgue o item</span>
                          <h4 className="text-xl font-bold text-slate-800 mb-8">{flashcards[currentCard].front}</h4>
                          
                          <div className="flex gap-4 mt-auto w-full max-w-xs">
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleFlashcardAnswer(true); }}
                              className="flex-1 py-3 bg-emerald-50 text-emerald-700 font-bold rounded-xl border border-emerald-200 hover:bg-emerald-100 transition-colors"
                            >
                              Verdadeiro
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleFlashcardAnswer(false); }}
                              className="flex-1 py-3 bg-red-50 text-red-700 font-bold rounded-xl border border-red-200 hover:bg-red-100 transition-colors"
                            >
                              Falso
                            </button>
                          </div>
                        </div>

                        {/* Back */}
                        <div 
                          className="absolute inset-0 bg-[#002366] text-white border-2 border-[#002366] rounded-3xl shadow-lg flex flex-col items-center justify-center p-6 sm:p-8 text-center overflow-y-auto hide-scrollbar" 
                          style={{ backfaceVisibility: 'hidden', transform: 'rotateX(180deg)' }}
                        >
                          <span className="text-xs font-bold text-[#C5B358] uppercase tracking-wider mb-2">Resultado</span>
                          
                          {userAnswer !== null && (
                            <div className={`text-xl font-black mb-2 ${userAnswer === flashcards[currentCard].isTrue ? 'text-emerald-400' : 'text-red-400'}`}>
                              {userAnswer === flashcards[currentCard].isTrue ? '🎉 VOCÊ ACERTOU!' : '❌ VOCÊ ERROU'}
                            </div>
                          )}

                          <h4 className="text-lg font-medium text-slate-200 mb-4 shrink-0">{flashcards[currentCard].front}</h4>
                          <div className={`text-2xl font-black mb-4 ${flashcards[currentCard].isTrue ? 'text-emerald-400' : 'text-red-400'}`}>
                            Gabarito: {flashcards[currentCard].isTrue ? 'VERDADEIRO' : 'FALSO'}
                          </div>
                          <p className="text-sm sm:text-base text-left w-full max-w-md bg-white/10 p-4 rounded-xl">
                            {flashcards[currentCard].back}
                          </p>
                        </div>
                      </motion.div>
                    </div>

                    {/* Spaced Repetition Controls */}
                    <AnimatePresence>
                      {isFlipped && (
                        <motion.div 
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="grid grid-cols-4 gap-2 sm:gap-4 mt-8 w-full max-w-2xl mx-auto"
                        >
                          <button onClick={(e) => { e.stopPropagation(); handleReview(0); }} className="flex flex-col items-center p-3 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors">
                            <span className="font-bold text-sm">Errei</span>
                            <span className="text-xs opacity-70">&lt; 10 min</span>
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); handleReview(1); }} className="flex flex-col items-center p-3 rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200 transition-colors">
                            <span className="font-bold text-sm">Difícil</span>
                            <span className="text-xs opacity-70">1 dia</span>
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); handleReview(3); }} className="flex flex-col items-center p-3 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors">
                            <span className="font-bold text-sm">Bom</span>
                            <span className="text-xs opacity-70">3 dias</span>
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); handleReview(7); }} className="flex flex-col items-center p-3 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors">
                            <span className="font-bold text-sm">Fácil</span>
                            <span className="text-xs opacity-70">7 dias</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div className="text-slate-500 font-medium">Nenhum flashcard disponível para este tópico.</div>
                )}

                <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 pt-6 w-full">
                  <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
                    <button
                      onClick={onClose}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors w-full sm:w-auto"
                    >
                      <Home className="w-5 h-5" /> Início
                    </button>
                    <button
                      onClick={() => setActiveTab('mapa')}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors w-full sm:w-auto"
                    >
                      <ChevronLeft className="w-5 h-5" /> Voltar para Mapa
                    </button>
                  </div>
                  <button
                    onClick={() => setActiveTab('combate')}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-[#002366] text-white rounded-xl font-bold shadow-md hover:bg-[#001b4d] transition-colors w-full sm:w-auto"
                  >
                    Avançar para Combate <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* ÁREA DE COMBATE */}
            {activeTab === 'combate' && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="max-w-5xl mx-auto space-y-8 pb-12"
              >
                {isLoadingQuestions ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#002366]"></div>
                    <p className="text-slate-600 font-medium">Gerando questões inéditas focadas na PF e PRF...</p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
                      <div>
                        <h3 className="font-bold text-[#002366]">Simulado Rápido</h3>
                        <p className="text-sm text-slate-500">{questions.length} Questões Focadas</p>
                      </div>
                      {showResults && (
                        <div className="text-right">
                          <p className="text-sm text-slate-500 font-medium">Seu Desempenho</p>
                          <p className={`text-2xl font-bold ${calculateScore() >= Math.ceil(questions.length * 0.7) ? 'text-green-600' : 'text-[#C5B358]'}`}>
                            {calculateScore()}/{questions.length}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-6">
                      {questions.map((q, index) => (
                    <div key={q.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                      <div className="flex items-center gap-2 mb-4 flex-wrap">
                        <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2 py-1 rounded">Q{index + 1}</span>
                        <span className="text-xs font-bold text-[#C5B358] uppercase tracking-wider">
                          {q.type} {q.exam && `| ${q.exam}`} {q.year && `| ${q.year}`}
                        </span>
                      </div>
                      
                      <p className="text-slate-800 font-medium mb-6 leading-relaxed">{q.text}</p>
                      
                      <div className="space-y-3">
                        {q.options.map((opt: string) => {
                          const isSelected = selectedAnswers[q.id] === opt;
                          const isCorrect = q.correct === opt;
                          
                          let btnClass = "w-full text-left px-4 py-3 rounded-xl border-2 transition-all text-sm font-medium ";
                          
                          if (!showResults) {
                            btnClass += isSelected 
                              ? "border-[#002366] bg-[#002366]/5 text-[#002366]" 
                              : "border-slate-100 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100";
                          } else {
                            if (isCorrect) {
                              btnClass += "border-green-500 bg-green-50 text-green-800";
                            } else if (isSelected && !isCorrect) {
                              btnClass += "border-red-500 bg-red-50 text-red-800";
                            } else {
                              btnClass += "border-slate-100 bg-slate-50 text-slate-400 opacity-50";
                            }
                          }

                          return (
                            <button
                              key={opt}
                              onClick={() => handleAnswer(q.id, opt)}
                              disabled={showResults}
                              className={btnClass}
                            >
                              <div className="flex items-center justify-between">
                                <span>{opt}</span>
                                {showResults && isCorrect && <Check className="w-5 h-5 text-green-600" />}
                                {showResults && isSelected && !isCorrect && <X className="w-5 h-5 text-red-600" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {showResults && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="mt-6 bg-slate-50 p-4 rounded-xl border border-slate-200"
                        >
                          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Comentário do Professor</p>
                          <p className="text-sm text-slate-700">{q.explanation}</p>
                        </motion.div>
                      )}
                    </div>
                  ))}
                </div>

                {!showResults ? (
                  <button
                    onClick={handleFinishQuiz}
                    disabled={Object.keys(selectedAnswers).length < 4}
                    className="w-full py-4 bg-[#002366] text-white rounded-xl font-bold shadow-md hover:bg-[#001b4d] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    Finalizar Simulado <ChevronRight className="w-5 h-5" />
                  </button>
                ) : (
                  <div className="space-y-6">
                    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6">
                      <h4 className="font-bold text-[#002366] flex items-center gap-2 mb-4">
                        <BrainCircuit className="w-5 h-5 text-[#C5B358]" />
                        Análise Inteligente de Desempenho
                      </h4>
                      {isLoadingSuggestion ? (
                        <div className="flex flex-col items-center justify-center py-6 text-slate-500">
                          <Loader2 className="w-6 h-6 animate-spin mb-2 text-[#002366]" />
                          <p className="text-sm">Analisando seus erros e gerando plano de revisão...</p>
                        </div>
                      ) : aiSuggestion ? (
                        <div className="prose prose-sm prose-slate max-w-none prose-headings:text-[#002366] prose-strong:text-slate-800">
                          <div className="markdown-body bg-transparent">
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
                              {aiSuggestion}
                            </ReactMarkdown>
                          </div>
                        </div>
                      ) : null}
                    </div>
                    
                    <button
                      onClick={() => {
                        setShowResults(false);
                        setSelectedAnswers({});
                        setAiSuggestion(null);
                        setFlashcardPerformance([]);
                        setCurrentCard(0);
                      }}
                      className="w-full py-4 bg-white border-2 border-[#002366] text-[#002366] rounded-xl font-bold hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
                    >
                      Refazer Simulado
                    </button>

                    {playlist && onCompleteTopic && (
                      <button
                        onClick={onCompleteTopic}
                        className="w-full py-4 bg-[#C5B358] text-[#002366] rounded-xl font-bold hover:bg-[#b3a14d] shadow-md transition-colors flex items-center justify-center gap-2 mt-4"
                      >
                        {playlist.length > 1 ? 'Concluir e Ir para o Próximo' : 'Concluir Plano de Ação'} <ChevronRight className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 pt-6">
                  <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
                    {playlist && onExitPlaylist ? (
                      <button
                        onClick={onExitPlaylist}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors w-full sm:w-auto"
                      >
                        <Home className="w-5 h-5" /> Sair do Plano
                      </button>
                    ) : (
                      <button
                        onClick={onClose}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors w-full sm:w-auto"
                      >
                        <Home className="w-5 h-5" /> Início
                      </button>
                    )}
                    <button
                      onClick={() => setActiveTab('flashcards')}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors w-full sm:w-auto"
                    >
                      <ChevronLeft className="w-5 h-5" /> Voltar para Flashcards
                    </button>
                  </div>
                </div>
                </>
                )}
              </motion.div>
            )}

          </div>
        </motion.div>
        <TeacherChat subjectName={subjectName} topicTitle={topic.title} apiKey={apiKey} />
      </motion.div>
    </AnimatePresence>
  );
}
