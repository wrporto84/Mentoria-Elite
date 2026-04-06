import React, { useState } from 'react';
import { Target, ArrowLeft, Download, Trash2, Search } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface CadernoErrosProps {
  errorNotebooks: Record<string, { subjectName: string, topicTitle: string, content: string, date: string }>;
  onDelete: (key: string) => void;
  onBack: () => void;
}

export default function CadernoErros({ errorNotebooks, onDelete, onBack }: CadernoErrosProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('Todos');

  const notebooks = Object.entries(errorNotebooks).map(([key, data]) => ({ key, ...data }));
  
  const subjects = ['Todos', ...Array.from(new Set(notebooks.map(n => n.subjectName)))];

  const filteredNotebooks = notebooks.filter(n => {
    const matchesSearch = n.topicTitle.toLowerCase().includes(searchTerm.toLowerCase()) || n.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = selectedSubject === 'Todos' || n.subjectName === selectedSubject;
    return matchesSearch && matchesSubject;
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const handleDownload = (notebook: any) => {
    const markdownContent = `# Caderno de Erros\n\n## Disciplina: ${notebook.subjectName}\n### Tópico: ${notebook.topicTitle}\n\n*Data: ${new Date(notebook.date).toLocaleDateString()}*\n\n---\n\n${notebook.content}`;
    
    const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Caderno_Erros_${notebook.subjectName.replace(/\s+/g, '_')}_${notebook.topicTitle.replace(/\s+/g, '_')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-600"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <h2 className="text-2xl font-bold text-[#002366] flex items-center gap-2">
              <Target className="w-6 h-6 text-[#C5B358]" />
              Caderno de Erros
            </h2>
            <p className="text-slate-500 text-sm mt-1">Revise seus erros e aplique o Estudo Reverso.</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input 
            type="text"
            placeholder="Buscar por tópico ou conteúdo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#002366] focus:border-transparent"
          />
        </div>
        <select 
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          className="px-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#002366] bg-white"
        >
          {subjects.map(sub => (
            <option key={sub} value={sub}>{sub}</option>
          ))}
        </select>
      </div>

      {filteredNotebooks.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl shadow-sm border border-slate-200 text-center">
          <Target className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700 mb-2">Nenhum erro registrado</h3>
          <p className="text-slate-500">
            Faça simulados na Área de Combate. Seus erros e dificuldades serão registrados aqui automaticamente para revisão.
          </p>
        </div>
      ) : (
        <div className="grid gap-6">
          {filteredNotebooks.map(notebook => (
            <div key={notebook.key} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C5B358]">{notebook.subjectName}</span>
                  <h3 className="text-lg font-bold text-[#002366]">{notebook.topicTitle}</h3>
                  <p className="text-xs text-slate-500 mt-1">Registrado em {new Date(notebook.date).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownload(notebook)}
                    className="flex items-center gap-2 px-4 py-2 bg-[#002366] text-white rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
                  >
                    <Download className="w-4 h-4" />
                    Baixar MD
                  </button>
                  <button
                    onClick={() => onDelete(notebook.key)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    title="Excluir registro"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="p-6 prose prose-slate max-w-none prose-headings:text-[#002366] prose-strong:text-slate-800">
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
                    {notebook.content}
                  </ReactMarkdown>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
