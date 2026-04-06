'use client';

import { useState, useEffect } from 'react';
import DashboardClient from '../components/DashboardClient';
import Login from '../components/Login';

export default function Page() {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || '';
  const [userName, setUserName] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);
    try {
      const storedName = localStorage.getItem('elite-user-name');
      if (storedName) {
        setUserName(storedName);
      }
    } catch (e) {
      console.warn('localStorage is not available', e);
    }
  }, []);

  const handleLogin = (name: string) => {
    try {
      localStorage.setItem('elite-user-name', name);
    } catch (e) {
      console.warn('localStorage is not available', e);
    }
    setUserName(name);
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('elite-user-name');
    } catch (e) {
      console.warn('localStorage is not available', e);
    }
    setUserName(null);
  };

  if (!isMounted) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center">Carregando...</div>;
  }

  if (!userName) {
    return <Login onLogin={handleLogin} />;
  }

  return <DashboardClient apiKey={apiKey} userName={userName} onLogout={handleLogout} />;
}
