'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
      <h2 className="text-2xl font-bold text-red-600 mb-4">Algo deu errado!</h2>
      <p className="text-slate-600 mb-6 text-center max-w-md">
        {error.message || 'Ocorreu um erro inesperado.'}
      </p>
      <button
        onClick={() => reset()}
        className="px-4 py-2 bg-[#002366] text-white rounded-lg hover:bg-blue-900 transition-colors"
      >
        Tentar novamente
      </button>
    </div>
  );
}
