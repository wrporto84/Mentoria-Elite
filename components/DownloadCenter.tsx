'use client';

import React, { useState } from 'react';
import { Download, FileText, Network, ChevronDown, ChevronUp, Loader2, ArrowLeft } from 'lucide-react';
import subjectsData from '../data/subjects.json';
import { GoogleGenAI } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
// import { renderToString } from 'react-dom/server';

interface DownloadCenterProps {
  apiKey: string;
  onBack: () => void;
}

export default function DownloadCenter({ apiKey, onBack }: DownloadCenterProps) {
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [downloadingTopic, setDownloadingTopic] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleDownloadPDF = async (subject: any, topic: any) => {
    setDownloadingTopic(topic.title);
    setDownloadProgress('Gerando conteúdo com IA...');
    
    try {
      const ai = new GoogleGenAI({ apiKey });
      
      const prompt = `Você é um professor especialista em concursos públicos (PRF, Receita Federal, PF), adotando a metodologia de alta performance da Karine Waldrich (foco na Lei de Pareto 80/20, Estudo Reverso e Caderno de Erros).
O aluno está estudando a disciplina "${subject.name}" e o tópico "${topic.title}".

Crie um material de "Teoria Aprofundada" COMPLETO para este tópico específico, ideal para estudo offline.
O material deve ser formatado em Markdown e conter OBRIGATORIAMENTE as seguintes seções:
1. **Conceitos Fundamentais**: A teoria base explicada de forma simples e direta.
2. **Tópicos de Maior Incidência (80/20)**: O que as bancas (Cebraspe/FGV) mais cobram sobre isso.
3. **Pegadinhas Comuns**: Como as bancas tentam confundir o candidato neste tópico.
4. **Estudo Reverso**: Dicas práticas de como aplicar o estudo reverso e montar o caderno de erros.

Seja direto, didático e focado no que realmente cai em prova.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });

      const content = response.text || '';
      
      setDownloadProgress('Gerando PDF...');
      
      const loadHtml2Pdf = () => new Promise((resolve, reject) => {
        if ((window as any).html2pdf) return resolve((window as any).html2pdf);
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
        script.onload = () => resolve((window as any).html2pdf);
        script.onerror = reject;
        document.head.appendChild(script);
      });
      
      const html2pdf = await loadHtml2Pdf() as any;
      
      const { createRoot } = await import('react-dom/client');
      const { flushSync } = await import('react-dom');
      
      const tempDiv = document.createElement('div');
      const root = createRoot(tempDiv);
      flushSync(() => {
        root.render(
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
            {content}
          </ReactMarkdown>
        );
      });
      const markdownHtml = tempDiv.innerHTML;
      root.unmount();
      
      const element = document.createElement('div');
      element.innerHTML = `
        <div style="padding: 40px; font-family: sans-serif; color: #333;">
          <h1 style="color: #002366; border-bottom: 2px solid #C5B358; padding-bottom: 10px; margin-bottom: 30px;">${subject.name} - ${topic.title}</h1>
          <div style="line-height: 1.6; font-size: 14px;" class="markdown-body">
            ${markdownHtml}
          </div>
        </div>
      `;
      
      // Add some basic styles for the markdown content
      const style = document.createElement('style');
      style.id = 'pdf-custom-style';
      style.textContent = `
        .markdown-body h1, .markdown-body h2, .markdown-body h3 { color: #002366; margin-top: 24px; margin-bottom: 16px; }
        .markdown-body p { margin-bottom: 16px; }
        .markdown-body ul, .markdown-body ol { margin-bottom: 16px; padding-left: 24px; }
        .markdown-body li { margin-bottom: 8px; }
        .markdown-body strong { color: #1e293b; }
      `;
      element.appendChild(style);
      
      const opt: any = {
        margin:       10,
        filename:     `${subject.name} - ${topic.title} (Teoria).pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { 
          scale: 2, 
          useCORS: true,
          onclone: (clonedDoc: Document) => {
            const styles = clonedDoc.querySelectorAll('style:not(#pdf-custom-style), link[rel="stylesheet"]');
            styles.forEach(s => s.remove());
          }
        },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };
      
      await html2pdf().set(opt).from(element).save();
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      setToastMessage('Erro ao gerar o PDF. Verifique sua chave de API e tente novamente.');
      setTimeout(() => setToastMessage(null), 5000);
    } finally {
      setDownloadingTopic(null);
      setDownloadProgress('');
    }
  };

  const handleDownloadMindMap = async (subject: any, topic: any) => {
    setDownloadingTopic(`${topic.title}-mindmap`);
    setDownloadProgress('Gerando Mapa Mental...');
    
    try {
      setDownloadProgress('NotebookLM: Criando mapa mental...');
      const { GoogleGenAI } = await import('@google/genai');
      const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
      if (!apiKey) throw new Error('API Key missing');
      
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `Você é um especialista em mapas mentais para concursos públicos (Polícia Federal, PRF, Receita Federal).
Crie um mapa mental sobre o tópico "${topic.title}" da disciplina "${subject.name}".
Responda APENAS com um objeto JSON válido no seguinte formato:
{
  "root": "Tema Central (máximo 3 palavras)",
  "branches": [
    {
      "title": "Subtópico 1",
      "color": "blue", // ou green, ou red
      "details": ["Detalhe 1", "Detalhe 2", "Detalhe 3"]
    }
  ]
}
Crie de 4 a 6 branches. Não inclua markdown \`\`\`json em volta da resposta, apenas o JSON puro.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      
      let mindMapData;
      if (response.text) {
        const cleanJson = response.text.replace(/```json\n?|\n?```/g, '').trim();
        mindMapData = JSON.parse(cleanJson);
      } else {
        throw new Error('Failed to generate mind map');
      }

      setDownloadProgress('Preparando PDF...');
      const loadHtml2Pdf = () => new Promise((resolve, reject) => {
        if ((window as any).html2pdf) return resolve((window as any).html2pdf);
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
        script.onload = () => resolve((window as any).html2pdf);
        script.onerror = reject;
        document.head.appendChild(script);
      });
      
      const html2pdf = await loadHtml2Pdf() as any;
      
      const element = document.createElement('div');
      
      const words = mindMapData.root.split(' ');
      const mid = Math.ceil(words.length / 2);
      const rootText = words.length > 1 ? `${words.slice(0, mid).join(' ')}<br>${words.slice(mid).join(' ')}` : mindMapData.root;

      const leftBranches = mindMapData.branches.slice(0, Math.ceil(mindMapData.branches.length / 2));
      const rightBranches = mindMapData.branches.slice(Math.ceil(mindMapData.branches.length / 2));

      let leftBranchesHtml = leftBranches.map((branch: any) => `
        <div style="display: flex; align-items: center; justify-content: flex-end; width: 100%;">
          <!-- Text Content -->
          <div style="text-align: left; padding: 10px; background: white; z-index: 2; border-radius: 8px; max-width: 85%;">
            <h3 style="color: ${branch.color}; font-size: 20px; margin: 0 0 8px 0;">${branch.title}</h3>
            <div>
              ${branch.details.map((detail: string) => `
                <div style="color: #555; font-size: 13px; margin-bottom: 4px; display: flex; justify-content: flex-start; align-items: flex-start; gap: 6px;">
                  <span style="color: ${branch.color}; font-weight: bold;">↳</span>
                  <span>${detail}</span>
                </div>
              `).join('')}
            </div>
          </div>
          <!-- Arrow pointing left (towards text) -->
          <div style="width: 0; height: 0; border-top: 6px solid transparent; border-bottom: 6px solid transparent; border-right: 12px solid ${branch.color}; flex-shrink: 0; margin-left: 8px;"></div>
          <!-- Line connecting to center -->
          <div style="height: 3px; background-color: ${branch.color}; flex-grow: 1; min-width: 20px;"></div>
        </div>
      `).join('');

      let rightBranchesHtml = rightBranches.map((branch: any) => `
        <div style="display: flex; align-items: center; justify-content: flex-start; width: 100%;">
          <!-- Line connecting to center -->
          <div style="height: 3px; background-color: ${branch.color}; flex-grow: 1; min-width: 20px;"></div>
          <!-- Arrow pointing right (towards text) -->
          <div style="width: 0; height: 0; border-top: 6px solid transparent; border-bottom: 6px solid transparent; border-left: 12px solid ${branch.color}; flex-shrink: 0; margin-right: 8px;"></div>
          <!-- Text Content -->
          <div style="text-align: left; padding: 10px; background: white; z-index: 2; border-radius: 8px; max-width: 85%;">
            <h3 style="color: ${branch.color}; font-size: 20px; margin: 0 0 8px 0;">${branch.title}</h3>
            <div>
              ${branch.details.map((detail: string) => `
                <div style="color: #555; font-size: 13px; margin-bottom: 4px; display: flex; justify-content: flex-start; align-items: flex-start; gap: 6px;">
                  <span style="color: ${branch.color}; font-weight: bold;">↳</span>
                  <span>${detail}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `).join('');

      element.innerHTML = `
        <div style="padding: 40px; font-family: 'Comic Sans MS', 'Chalkboard SE', 'Comic Neue', sans-serif; background-color: #fff; width: 1122px; height: 793px; box-sizing: border-box; display: flex; flex-direction: column; position: relative; overflow: hidden;">
          
          <div style="text-align: center; margin-bottom: 20px; flex-shrink: 0;">
            <h2 style="color: #888; font-size: 16px; margin: 0; font-weight: normal; text-transform: uppercase; letter-spacing: 2px;">Mapa Mental</h2>
            <h1 style="color: #333; font-size: 24px; margin: 5px 0 0 0;">${subject.name} - ${topic.title}</h1>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: stretch; flex-grow: 1; width: 100%;">
            
            <!-- Left Branches -->
            <div style="width: 42%; display: flex; flex-direction: column; justify-content: space-around; z-index: 5;">
              ${leftBranchesHtml}
            </div>

            <!-- Center Root -->
            <div style="width: 16%; display: flex; justify-content: center; align-items: center; z-index: 10;">
              <div style="font-size: 28px; font-weight: bold; color: #111; line-height: 1.2; text-align: center; background: white; padding: 10px;">
                ${rootText}
              </div>
            </div>

            <!-- Right Branches -->
            <div style="width: 42%; display: flex; flex-direction: column; justify-content: space-around; z-index: 5;">
              ${rightBranchesHtml}
            </div>

          </div>
          
          <!-- Footer icon placeholder -->
          <div style="position: absolute; bottom: 30px; right: 30px; width: 50px; height: 50px; background-color: #e07a5f; border-radius: 50%; display: flex; justify-content: center; align-items: center; color: white; font-weight: bold; font-size: 24px; box-shadow: 0 4px 10px rgba(0,0,0,0.1);">
            ⚡
          </div>
        </div>
      `;
      
      const opt: any = {
        margin:       10,
        filename:     `${subject.name} - ${topic.title} (Mapa Mental).pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { 
          scale: 2, 
          useCORS: true,
          onclone: (clonedDoc: Document) => {
            const styles = clonedDoc.querySelectorAll('style, link[rel="stylesheet"]');
            styles.forEach(s => s.remove());
          }
        },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' }
      };
      
      await html2pdf().set(opt).from(element).save();
      
    } catch (error) {
      console.error('Error generating Mind Map PDF:', error);
      setToastMessage('Erro ao gerar o Mapa Mental.');
      setTimeout(() => setToastMessage(null), 5000);
    } finally {
      setDownloadingTopic(null);
      setDownloadProgress('');
    }
  };

  // Combine all subjects and remove duplicates if any (based on ID)
  const allSubjectsMap = new Map();
  [...subjectsData.common, ...subjectsData.prf, ...subjectsData.rfb].forEach(s => {
    if (!allSubjectsMap.has(s.id)) {
      allSubjectsMap.set(s.id, s);
    }
  });
  const allSubjects = Array.from(allSubjectsMap.values());

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex items-center gap-4 mb-8">
        <button 
          onClick={onBack}
          className="p-2 bg-white rounded-full shadow-sm hover:bg-slate-50 transition-colors border border-slate-200"
        >
          <ArrowLeft className="w-6 h-6 text-slate-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Download className="w-6 h-6 text-[#002366]" />
            Central de Downloads
          </h1>
          <p className="text-slate-500">Baixe materiais completos em PDF para estudo offline.</p>
        </div>
      </div>

      <div className="space-y-4">
        {allSubjects.map((subject) => (
          <div key={subject.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => setExpandedSubject(expandedSubject === subject.id ? null : subject.id)}
              className="w-full px-6 py-4 flex items-center justify-between bg-slate-50 hover:bg-slate-100 transition-colors"
            >
              <h2 className="text-lg font-bold text-[#002366]">{subject.name}</h2>
              {expandedSubject === subject.id ? (
                <ChevronUp className="w-5 h-5 text-slate-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-slate-400" />
              )}
            </button>
            
            {expandedSubject === subject.id && (
              <div className="divide-y divide-slate-100">
                {subject.topics.map((topic: any) => (
                  <div key={topic.title} className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-slate-800">{topic.title}</h3>
                      <p className="text-sm text-slate-500">Peso: {topic.weight}</p>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        onClick={() => handleDownloadPDF(subject, topic)}
                        disabled={downloadingTopic !== null}
                        className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {downloadingTopic === topic.title ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <FileText className="w-4 h-4" />
                        )}
                        <span className="text-sm font-medium">
                          {downloadingTopic === topic.title ? downloadProgress : 'PDF Teoria'}
                        </span>
                      </button>
                      
                      <button
                        onClick={() => handleDownloadMindMap(subject, topic)}
                        disabled={downloadingTopic !== null}
                        className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {downloadingTopic === `${topic.title}-mindmap` ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Network className="w-4 h-4" />
                        )}
                        <span className="text-sm font-medium">
                          {downloadingTopic === `${topic.title}-mindmap` ? downloadProgress : 'Mapa Mental'}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Toast Message */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 bg-slate-900 text-white px-6 py-3 rounded-xl shadow-2xl z-50 flex items-center gap-3 animate-in slide-in-from-bottom-5">
          <FileText className="w-5 h-5 text-blue-400" />
          <p className="font-medium text-sm">{toastMessage}</p>
        </div>
      )}
    </div>
  );
}
