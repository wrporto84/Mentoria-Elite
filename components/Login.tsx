'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { Target, User, ChevronRight } from 'lucide-react';

interface LoginProps {
  onLogin: (name: string) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onLogin(name.trim());
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-xl overflow-hidden"
      >
        <div className="bg-[#002366] p-8 text-center text-white">
          <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
            <Target className="w-8 h-8 text-[#C5B358]" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Mentoria Elite</h1>
          <p className="text-blue-200 text-sm">Preparação de Alta Performance para PRF e RFB</p>
        </div>
        
        <div className="p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="name" className="block text-sm font-bold text-slate-700 mb-2">
                Como devemos chamar você?
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type="text"
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="block w-full pl-11 pr-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-slate-800 focus:ring-0 focus:border-[#002366] transition-colors"
                  placeholder="Seu nome ou apelido"
                  required
                />
              </div>
            </div>
            
            <button
              type="submit"
              disabled={!name.trim()}
              className="w-full py-4 bg-[#C5B358] hover:bg-[#b3a14d] text-[#002366] rounded-xl font-bold shadow-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              Acessar Plataforma <ChevronRight className="w-5 h-5" />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
