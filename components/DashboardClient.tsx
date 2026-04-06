'use client';

import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  BookOpen, Calculator, Scale, Landmark, FileText, 
  Car, Globe, Zap, PieChart, Ship, Search, 
  Target, Clock, BarChart3, ChevronRight, CheckCircle2, BrainCircuit,
  Route, TrendingUp, ShieldCheck, AlertCircle, Loader2, LogOut, Download
} from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import subjectsData from '../data/subjects.json';
import { useLocalStorage } from '../hooks/use-local-storage';
import Microlearning from '../components/Microlearning';
import TopicImage from '../components/TopicImage';
import DownloadCenter from '../components/DownloadCenter';
import CadernoErros from '../components/CadernoErros';

type FocusMode = 'hibrido' | 'prf' | 'rfb';

const iconMap: Record<string, React.ElementType> = {
  BookOpen, Calculator, Scale, Landmark, FileText,
  Car, Globe, Zap, PieChart, Ship, Search
};

export default function DashboardClient({ apiKey, userName, onLogout }: { apiKey: string, userName?: string, onLogout?: () => void }) {
  const [focusMode, setFocusMode] = useLocalStorage<FocusMode>('elite-focus-mode', 'hibrido');
  const [progress, setProgress] = useLocalStorage<Record<string, number>>('elite-progress', {});
  const [reviews, setReviews] = useLocalStorage<Record<string, string>>('elite-reviews', {});
  const [errorNotebooks, setErrorNotebooks] = useLocalStorage<Record<string, { subjectName: string, topicTitle: string, content: string, date: string }>>('elite-error-notebooks', {});
  const [mounted, setMounted] = useState(false);
  
  const [selectedTopic, setSelectedTopic] = useState<{
    subjectId: string;
    subjectName: string;
    topic: { title: string; weight: number };
  } | null>(null);

  const [editalStatus, setEditalStatus] = useState<{ prf: string | null, rfb: string | null }>({ prf: null, rfb: null });
  const [isCheckingEdital, setIsCheckingEdital] = useState(false);

  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planMinutes, setPlanMinutes] = useState<number>(30);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [activePlaylist, setActivePlaylist] = useState<{ subjectId: string; subjectName: string; topicTitle: string; topicWeight: number }[]>([]);
  const [view, setView] = useState<'dashboard' | 'downloads' | 'caderno-erros'>('dashboard');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);

    const checkEdital = async () => {
      setIsCheckingEdital(true);
      try {
        if (!apiKey) throw new Error('API key is missing');
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: 'Verifique se houve publicação recente (em 2025 ou 2026) de um novo edital para o concurso da PRF (Polícia Rodoviária Federal) ou RFB (Receita Federal do Brasil). Responda APENAS com um objeto JSON válido no formato: {"prf": "status", "rfb": "status"}. Não inclua markdown ou texto adicional.',
          config: {
            tools: [{ googleSearch: {} }]
          }
        });
        
        if (response.text) {
          // Remove markdown code blocks if the model still returns them
          const cleanJson = response.text.replace(/```json\n?|\n?```/g, '').trim();
          const result = JSON.parse(cleanJson);
          setEditalStatus(result);
        }
      } catch (error: any) {
        console.error('Erro ao checar edital:', error);
        setEditalStatus({ prf: `Erro: ${error.message || String(error)}`, rfb: `Erro: ${error.message || String(error)}` });
      } finally {
        setIsCheckingEdital(false);
      }
    };

    checkEdital();
  }, [apiKey]);

  const generateActionPlan = async (minutes: number) => {
    if (!apiKey) return;
    
    setIsPlanModalOpen(false);
    setIsGeneratingPlan(true);

    const activeSubjects = [
      ...subjectsData.common,
      ...(focusMode === 'prf' || focusMode === 'hibrido' ? subjectsData.prf : []),
      ...(focusMode === 'rfb' || focusMode === 'hibrido' ? subjectsData.rfb : [])
    ];

    const pendingTopicsList: { subjectId: string; subjectName: string; topicTitle: string; topicWeight: number }[] = [];

    activeSubjects.forEach(subject => {
      subject.topics.forEach(topic => {
        if (!progress[`${subject.id}-${topic.title}`]) {
          pendingTopicsList.push({
            subjectId: subject.id,
            subjectName: subject.name,
            topicTitle: topic.title,
            topicWeight: topic.weight
          });
        }
      });
    });

    if (pendingTopicsList.length === 0) {
      setToastMessage("Parabéns! Você já concluiu todos os tópicos do seu foco atual.");
      setTimeout(() => setToastMessage(null), 5000);
      setIsGeneratingPlan(false);
      return;
    }

    const numTopics = Math.max(1, Math.floor(minutes / 20));

    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `Você é um mentor de estudos de alta performance para concursos públicos, adotando a metodologia da Prof. Karine Waldrich (foco na Lei de Pareto 80/20, Estudo Reverso, e mentalidade inabalável).
O aluno se chama ${userName || 'Estudante'}. O foco atual dele é: ${focusMode.toUpperCase()}.
Ele tem ${minutes} minutos disponíveis para estudar agora.

Aqui está uma amostra dos tópicos que ele AINDA NÃO ESTUDOU:
${JSON.stringify(pendingTopicsList.slice(0, 20))}

Com base no tempo disponível (${minutes} min), escolha EXATAMENTE ${Math.min(numTopics, pendingTopicsList.length)} tópicos dessa lista para ele estudar agora.
Aplique a Lei de Pareto: escolha os tópicos que mais caem (maior peso/relevância) e que vão gerar 80% dos resultados com 20% do esforço.

Responda APENAS com um array JSON válido no seguinte formato:
[
  {
    "subjectId": "id_da_disciplina",
    "subjectName": "Nome da Disciplina",
    "topicTitle": "Título do Tópico",
    "topicWeight": 2
  }
]
Não inclua markdown \`\`\`json em volta da resposta, apenas o array JSON puro.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      
      if (response.text) {
        const cleanJson = response.text.replace(/```json\n?|\n?```/g, '').trim();
        const result = JSON.parse(cleanJson);
        
        if (Array.isArray(result) && result.length > 0) {
          setActivePlaylist(result);
          setSelectedTopic({
            subjectId: result[0].subjectId,
            subjectName: result[0].subjectName,
            topic: { title: result[0].topicTitle, weight: result[0].topicWeight }
          });
        } else {
          throw new Error("Formato inválido retornado pela IA");
        }
      }
    } catch (error) {
      console.error('Erro ao gerar plano:', error);
      // Fallback: select sequentially if AI fails
      const fallbackPlaylist = pendingTopicsList.slice(0, Math.min(numTopics, pendingTopicsList.length));
      setActivePlaylist(fallbackPlaylist);
      setSelectedTopic({
        subjectId: fallbackPlaylist[0].subjectId,
        subjectName: fallbackPlaylist[0].subjectName,
        topic: { title: fallbackPlaylist[0].topicTitle, weight: fallbackPlaylist[0].topicWeight }
      });
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const handleCompleteTopicInPlaylist = () => {
    if (!selectedTopic || activePlaylist.length === 0) return;

    // Mark current topic as completed
    setProgress(prev => ({
      ...prev,
      [`${selectedTopic.subjectId}-${selectedTopic.topic.title}`]: 100
    }));

    // Move to next topic in playlist
    const newPlaylist = activePlaylist.slice(1);
    setActivePlaylist(newPlaylist);

    if (newPlaylist.length > 0) {
      setSelectedTopic({
        subjectId: newPlaylist[0].subjectId,
        subjectName: newPlaylist[0].subjectName,
        topic: { title: newPlaylist[0].topicTitle, weight: newPlaylist[0].topicWeight }
      });
    } else {
      // Playlist finished
      setSelectedTopic(null);
      setToastMessage("🎉 Missão Cumprida! Você concluiu seu Plano de Ação Inteligente com mentalidade de aprovado. Lembre-se: a constância vence o talento!");
      setTimeout(() => setToastMessage(null), 5000);
    }
  };

  const handleExitPlaylist = () => {
    setActivePlaylist([]);
    setSelectedTopic(null);
  };

  // Calculate days until estimated exams (Early 2027)
  const prfDate = new Date('2027-03-15T00:00:00');
  const rfbDate = new Date('2027-04-10T00:00:00');
  const today = new Date();
  
  const daysToPrf = Math.max(0, Math.floor((prfDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
  const daysToRfb = Math.max(0, Math.floor((rfbDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));

  const activeSubjects = [
    ...subjectsData.common,
    ...(focusMode === 'prf' || focusMode === 'hibrido' ? subjectsData.prf : []),
    ...(focusMode === 'rfb' || focusMode === 'hibrido' ? subjectsData.rfb : [])
  ];

  const totalTopics = activeSubjects.reduce((acc, subj) => acc + subj.topics.length, 0);
  const completedTopics = Object.values(progress).filter(Boolean).length;
  const overallProgress = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const toggleTopic = (topicId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setProgress(prev => ({
      ...prev,
      [topicId]: prev[topicId] ? 0 : 1
    }));
  };

  const handleScheduleReview = (topicId: string, days: number) => {
    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + days);
    setReviews(prev => ({
      ...prev,
      [topicId]: nextReviewDate.toISOString()
    }));
  };

  const handleSaveErrorNotebook = (subjectId: string, subjectName: string, topicTitle: string, content: string) => {
    const key = `${subjectId}-${topicTitle}`;
    setErrorNotebooks(prev => ({
      ...prev,
      [key]: {
        subjectName,
        topicTitle,
        content,
        date: new Date().toISOString()
      }
    }));
  };

  const checkNeedsReview = (topicId: string) => {
    const reviewDateStr = reviews[topicId];
    if (!reviewDateStr) return false;
    const reviewDate = new Date(reviewDateStr);
    const today = new Date();
    return reviewDate <= today;
  };

  const pendingReviewsCount = activeSubjects.reduce((acc, subject) => {
    return acc + subject.topics.filter(t => checkNeedsReview(`${subject.id}-${t.title}`)).length;
  }, 0);

  const openMicrolearning = (subjectId: string, subjectName: string, topic: { title: string; weight: number }) => {
    setSelectedTopic({ subjectId, subjectName, topic });
  };

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-[#002366]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-20">
      {/* Header / Nav */}
      <header className="bg-[#002366] text-white sticky top-0 z-50 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="w-6 h-6 text-[#C5B358]" />
            <h1 className="font-bold text-xl tracking-tight">Mentoria Elite</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-xs text-right hidden sm:block">
              <p className="text-slate-300">Princípio de Pareto</p>
              <p className="font-semibold text-[#C5B358]">Foco nos 20% que geram 80%</p>
            </div>
            <button 
              onClick={() => setView(view === 'dashboard' ? 'downloads' : 'dashboard')}
              className={`p-2 rounded-full transition-colors flex items-center gap-2 ${view === 'downloads' ? 'bg-white/20 text-white' : 'hover:bg-white/10 text-slate-300 hover:text-white'}`}
              title={view === 'dashboard' ? "Central de Downloads" : "Voltar ao Dashboard"}
            >
              <Download className="w-5 h-5" />
              <span className="hidden sm:inline font-medium">{view === 'dashboard' ? "Downloads" : "Dashboard"}</span>
            </button>
            <button 
              onClick={() => setView(view === 'dashboard' ? 'caderno-erros' : 'dashboard')}
              className={`p-2 rounded-full transition-colors flex items-center gap-2 ${view === 'caderno-erros' ? 'bg-white/20 text-white' : 'hover:bg-white/10 text-slate-300 hover:text-white'}`}
              title={view === 'dashboard' ? "Caderno de Erros" : "Voltar ao Dashboard"}
            >
              <Target className="w-5 h-5" />
              <span className="hidden sm:inline font-medium">{view === 'dashboard' ? "Erros" : "Dashboard"}</span>
            </button>
            {onLogout && (
              <button 
                onClick={onLogout}
                className="p-2 hover:bg-white/10 rounded-full transition-colors text-slate-300 hover:text-white"
                title="Sair"
              >
                <LogOut className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {view === 'downloads' ? (
        <DownloadCenter apiKey={apiKey} onBack={() => setView('dashboard')} />
      ) : view === 'caderno-erros' ? (
        <CadernoErros 
          errorNotebooks={errorNotebooks} 
          onDelete={(key) => {
            const newNotebooks = { ...errorNotebooks };
            delete newNotebooks[key];
            setErrorNotebooks(newNotebooks);
          }}
          onBack={() => setView('dashboard')} 
        />
      ) : (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          
          {/* Focus Selector */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Direcionamento Tático</h2>
          <div className="grid grid-cols-3 gap-2 sm:gap-4 bg-white p-2 rounded-2xl shadow-sm border border-slate-200">
            {(['hibrido', 'prf', 'rfb'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFocusMode(mode)}
                className={`
                  py-3 px-2 sm:px-4 rounded-xl text-sm sm:text-base font-semibold transition-all duration-200
                  ${focusMode === mode 
                    ? 'bg-[#002366] text-white shadow-md transform scale-[1.02]' 
                    : 'text-slate-600 hover:bg-slate-100'}
                `}
              >
                {mode === 'hibrido' && 'Híbrido'}
                {mode === 'prf' && 'Foco PRF'}
                {mode === 'rfb' && 'Foco Receita'}
              </button>
            ))}
          </div>
        </section>

        {/* Action Plan Button */}
        <section className="space-y-4">
          <button
            onClick={() => setIsPlanModalOpen(true)}
            disabled={isGeneratingPlan}
            className="w-full py-6 bg-gradient-to-r from-[#002366] to-[#003399] text-white rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1 flex flex-col items-center justify-center gap-2 relative overflow-hidden group"
          >
            <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out"></div>
            {isGeneratingPlan ? (
              <>
                <Loader2 className="w-8 h-8 animate-spin text-[#C5B358]" />
                <span className="font-bold text-lg">Gerando Plano de Ação...</span>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <Zap className="w-8 h-8 text-[#C5B358]" />
                  <span className="font-bold text-xl">Iniciar Plano de Ação (Método Waldrich)</span>
                </div>
                <span className="text-blue-200 text-sm">A IA monta sua playlist focada nos 20% que cobram 80%</span>
              </>
            )}
          </button>
        </section>

        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Countdown PRF */}
          {(focusMode === 'prf' || focusMode === 'hibrido') && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex items-center gap-4"
            >
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-[#002366]">
                <Clock className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-slate-500 font-medium">Edital PRF (Est.)</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-slate-900">{daysToPrf}</span>
                  <span className="text-sm text-slate-500">dias</span>
                </div>
                {isCheckingEdital ? (
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> Verificando status...
                  </p>
                ) : editalStatus.prf ? (
                  <p className="text-xs text-[#002366] mt-1 font-medium bg-slate-50 p-1 rounded">
                    {editalStatus.prf}
                  </p>
                ) : null}
              </div>
            </motion.div>
          )}

          {/* Countdown RFB */}
          {(focusMode === 'rfb' || focusMode === 'hibrido') && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex items-center gap-4"
            >
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-[#002366]">
                <Clock className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-slate-500 font-medium">Edital RFB (Est.)</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-slate-900">{daysToRfb}</span>
                  <span className="text-sm text-slate-500">dias</span>
                </div>
                {isCheckingEdital ? (
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> Verificando status...
                  </p>
                ) : editalStatus.rfb ? (
                  <p className="text-xs text-[#002366] mt-1 font-medium bg-slate-50 p-1 rounded">
                    {editalStatus.rfb}
                  </p>
                ) : null}
              </div>
            </motion.div>
          )}

          {/* Pending Reviews */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-[#002366] relative">
              <BrainCircuit className="w-6 h-6" />
              {pendingReviewsCount > 0 && (
                <span className="absolute top-0 right-0 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                </span>
              )}
            </div>
            <div>
              <p className="text-sm text-slate-500 font-medium">Revisões Pendentes</p>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold text-slate-900">{pendingReviewsCount}</span>
                <span className="text-sm text-slate-500">tópicos</span>
              </div>
            </div>
          </motion.div>

          {/* Progress */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#002366] text-white rounded-2xl p-6 shadow-md md:col-span-full lg:col-span-1"
          >
            <div className="flex justify-between items-end mb-4">
              <div>
                <p className="text-sm text-slate-300 font-medium mb-1">Progresso 80/20</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-[#C5B358]">{overallProgress}%</span>
                </div>
              </div>
              <BarChart3 className="w-8 h-8 text-slate-400 opacity-50" />
            </div>
            <div className="w-full bg-slate-800 rounded-full h-2.5">
              <div 
                className="bg-[#C5B358] h-2.5 rounded-full transition-all duration-500 ease-out" 
                style={{ width: `${overallProgress}%` }}
              ></div>
            </div>
            <p className="text-xs text-slate-400 mt-3">
              {completedTopics} de {totalTopics} tópicos de alto peso concluídos
            </p>
          </motion.div>
        </div>

        {/* Jornada 2027 Roadmap */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Planejamento Estratégico 2027</h2>
            <span className="text-xs font-semibold bg-blue-100 text-blue-800 px-2 py-1 rounded-md flex items-center gap-1">
              <Route className="w-3 h-3" /> Longo Prazo
            </span>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <div className="relative">
              {/* Connecting Line */}
              <div className="absolute top-1/2 left-0 w-full h-1 bg-slate-100 -translate-y-1/2 hidden md:block rounded-full"></div>
              <div className="absolute top-1/2 left-0 h-1 bg-[#002366] -translate-y-1/2 hidden md:block rounded-full transition-all duration-1000" style={{ width: `${Math.min(100, overallProgress * 1.5)}%` }}></div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                {/* Phase 1 */}
                <div className={`flex flex-col items-center text-center p-4 rounded-xl transition-colors ${overallProgress >= 0 ? 'bg-white border-2 border-[#002366] shadow-md' : 'bg-slate-50 border-2 border-transparent opacity-50'}`}>
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${overallProgress >= 30 ? 'bg-[#C5B358] text-white' : 'bg-[#002366] text-white'}`}>
                    {overallProgress >= 30 ? <CheckCircle2 className="w-6 h-6" /> : <BookOpen className="w-6 h-6" />}
                  </div>
                  <h3 className="font-bold text-slate-800">Fase 1: Base Forte</h3>
                  <p className="text-xs text-slate-500 mt-1">Português, RLM, Const, Adm</p>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mt-2">2024 - 2025</span>
                </div>

                {/* Phase 2 */}
                <div className={`flex flex-col items-center text-center p-4 rounded-xl transition-colors ${overallProgress >= 30 ? 'bg-white border-2 border-[#002366] shadow-md' : 'bg-slate-50 border-2 border-transparent opacity-50'}`}>
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${overallProgress >= 70 ? 'bg-[#C5B358] text-white' : overallProgress >= 30 ? 'bg-[#002366] text-white' : 'bg-slate-200 text-slate-400'}`}>
                    {overallProgress >= 70 ? <CheckCircle2 className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
                  </div>
                  <h3 className="font-bold text-slate-800">Fase 2: Específicas</h3>
                  <p className="text-xs text-slate-500 mt-1">Penal, Trânsito, Tributário</p>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mt-2">2025 - 2026</span>
                </div>

                {/* Phase 3 */}
                <div className={`flex flex-col items-center text-center p-4 rounded-xl transition-colors ${overallProgress >= 70 ? 'bg-white border-2 border-[#002366] shadow-md' : 'bg-slate-50 border-2 border-transparent opacity-50'}`}>
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${overallProgress >= 100 ? 'bg-[#C5B358] text-white' : overallProgress >= 70 ? 'bg-[#002366] text-white' : 'bg-slate-200 text-slate-400'}`}>
                    {overallProgress >= 100 ? <CheckCircle2 className="w-6 h-6" /> : <TrendingUp className="w-6 h-6" />}
                  </div>
                  <h3 className="font-bold text-slate-800">Fase 3: Lapidação</h3>
                  <p className="text-xs text-slate-500 mt-1">Simulados, Revisões, Juris</p>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mt-2">2026 - 2027</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Subjects Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Trilha de Combate</h2>
            <span className="text-xs font-semibold bg-[#C5B358]/20 text-[#8A7D3D] px-2 py-1 rounded-md">
              Foco nos 20%
            </span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeSubjects.map((subject, idx) => {
              const Icon = iconMap[subject.icon] || BookOpen;
              const subjCompleted = subject.topics.filter(t => progress[`${subject.id}-${t.title}`]).length;
              const subjTotal = subject.topics.length;
              const isDone = subjCompleted === subjTotal;

              return (
                <motion.div 
                  key={subject.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.05 }}
                  className={`
                    bg-white rounded-2xl p-5 shadow-sm border transition-all flex flex-col
                    ${isDone ? 'border-[#C5B358] bg-[#C5B358]/5' : 'border-slate-200 hover:border-[#002366]/30'}
                  `}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isDone ? 'bg-[#C5B358] text-white' : 'bg-slate-100 text-[#002366]'}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-slate-800">{subject.name}</h3>
                    </div>
                    {isDone && <CheckCircle2 className="w-5 h-5 text-[#C5B358]" />}
                  </div>

                  <div className="space-y-3 mt-4 flex-1">
                    {subject.topics.map((topic) => {
                      const topicId = `${subject.id}-${topic.title}`;
                      const isTopicDone = !!progress[topicId];
                      const needsReview = checkNeedsReview(topicId);
                      return (
                        <div 
                          key={topicId}
                          onClick={() => openMicrolearning(subject.id, subject.name, topic)}
                          className={`
                            flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors group
                            ${isTopicDone ? 'bg-slate-50' : 'bg-slate-50 hover:bg-slate-100'}
                          `}
                        >
                          <div className="flex items-center gap-3">
                            <button 
                              onClick={(e) => toggleTopic(topicId, e)}
                              className={`
                                w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors
                                ${isTopicDone ? 'border-[#C5B358] bg-[#C5B358]' : 'border-slate-300 hover:border-[#002366]'}
                              `}
                            >
                              {isTopicDone && <CheckCircle2 className="w-3 h-3 text-white" />}
                            </button>
                            <TopicImage 
                              topicTitle={topic.title} 
                              subjectName={subject.name} 
                              apiKey={apiKey} 
                              className="w-10 h-10 rounded-lg shadow-sm shrink-0" 
                            />
                            <span className={`text-sm font-medium transition-colors ${isTopicDone ? 'text-slate-400 line-through' : 'text-slate-700 group-hover:text-[#002366]'}`}>
                              {topic.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {needsReview && (
                              <span className="text-[10px] font-bold text-white bg-red-500 px-2 py-1 rounded flex items-center gap-1 shadow-sm shrink-0 uppercase tracking-wider">
                                <BrainCircuit className="w-3 h-3" /> Revisar
                              </span>
                            )}
                            {topic.weight >= 95 ? (
                              <span className="text-xs font-bold text-white bg-red-500 px-2 py-1 rounded flex items-center gap-1 shadow-sm shrink-0">
                                <Zap className="w-3 h-3" /> Aposta
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-[#002366] bg-[#002366]/10 px-2 py-1 rounded shrink-0">
                                Peso {topic.weight}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
                  <button 
                    onClick={() => openMicrolearning(subject.id, subject.name, subject.topics[0])}
                    className="w-full mt-4 py-2 flex items-center justify-center gap-2 text-sm font-semibold text-[#002366] hover:bg-slate-50 rounded-xl transition-colors"
                  >
                    Acessar Microlearning <ChevronRight className="w-4 h-4" />
                  </button>
                </motion.div>
              );
            })}
          </div>
        </section>

      </main>
      )}

      {/* Microlearning Modal */}
      {selectedTopic && (
        <Microlearning
          subjectId={selectedTopic.subjectId}
          subjectName={selectedTopic.subjectName}
          topic={selectedTopic.topic}
          isCompleted={!!progress[`${selectedTopic.subjectId}-${selectedTopic.topic.title}`]}
          focusMode={focusMode}
          onClose={() => {
            if (activePlaylist.length > 0) {
              handleExitPlaylist();
            } else {
              setSelectedTopic(null);
            }
          }}
          onToggleComplete={() => toggleTopic(`${selectedTopic.subjectId}-${selectedTopic.topic.title}`)}
          onScheduleReview={handleScheduleReview}
          onSaveErrorNotebook={handleSaveErrorNotebook}
          apiKey={apiKey}
          playlist={activePlaylist.length > 0 ? activePlaylist : undefined}
          onCompleteTopic={activePlaylist.length > 0 ? handleCompleteTopicInPlaylist : undefined}
          onExitPlaylist={activePlaylist.length > 0 ? handleExitPlaylist : undefined}
        />
      )}

      {/* Plan Time Modal */}
      {isPlanModalOpen && (
        <div className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="bg-[#002366] p-6 text-white text-center">
              <Zap className="w-10 h-10 text-[#C5B358] mx-auto mb-3" />
              <h2 className="text-xl font-bold">Plano de Ação Inteligente</h2>
              <p className="text-blue-200 text-sm mt-1">Quanto tempo você tem disponível agora?</p>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-3">
                {[15, 30, 60, 120].map(mins => (
                  <button
                    key={mins}
                    onClick={() => setPlanMinutes(mins)}
                    className={`py-3 rounded-xl font-bold border-2 transition-all ${
                      planMinutes === mins 
                        ? 'border-[#002366] bg-[#002366]/5 text-[#002366]' 
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {mins} min
                  </button>
                ))}
              </div>
              
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Outro tempo (minutos):</label>
                <input 
                  type="number" 
                  min="5"
                  value={planMinutes}
                  onChange={(e) => setPlanMinutes(Number(e.target.value))}
                  className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-[#002366] focus:ring-0"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  onClick={() => setIsPlanModalOpen(false)}
                  className="flex-1 py-3 text-slate-600 font-bold hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  onClick={() => generateActionPlan(planMinutes)}
                  className="flex-1 py-3 bg-[#C5B358] text-[#002366] font-bold rounded-xl hover:bg-[#b3a14d] transition-colors shadow-md flex items-center justify-center gap-2"
                >
                  {isGeneratingPlan ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Gerar Plano'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Toast Message */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 bg-slate-900 text-white px-6 py-3 rounded-xl shadow-2xl z-50 flex items-center gap-3 animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5 text-green-400" />
          <p className="font-medium text-sm">{toastMessage}</p>
        </div>
      )}
    </div>
  );
}
