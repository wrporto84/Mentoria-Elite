'use client';

import { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Loader2, Image as ImageIcon } from 'lucide-react';

// Simple IndexedDB wrapper for caching images
const DB_NAME = 'elite-images-cache';
const STORE_NAME = 'images';

const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
};

const getCachedImage = async (key: string): Promise<string | null> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(key);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result as string | null);
    });
  } catch (e) {
    console.error('IndexedDB error:', e);
    return null;
  }
};

const setCachedImage = async (key: string, data: string): Promise<void> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(data, key);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (e) {
    console.error('IndexedDB error:', e);
  }
};

// Global queue to prevent hitting API rate limits
const imageQueue: (() => Promise<void>)[] = [];
let isProcessingQueue = false;
let isQuotaExhausted = false;

const processQueue = async () => {
  if (isProcessingQueue) return;
  isProcessingQueue = true;
  while (imageQueue.length > 0) {
    if (isQuotaExhausted) {
      // Clear the queue if quota is exhausted
      imageQueue.length = 0;
      break;
    }
    const task = imageQueue.shift();
    if (task) {
      await task();
      // Wait 3 seconds between requests to respect rate limits
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  isProcessingQueue = false;
};

interface TopicImageProps {
  topicTitle: string;
  subjectName: string;
  apiKey: string;
  className?: string;
}

export default function TopicImage({ topicTitle, subjectName, apiKey, className = '' }: TopicImageProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasFetched = useRef(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !hasFetched.current) {
          hasFetched.current = true;
          loadImage();
        }
      },
      { rootMargin: '50px' }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicTitle, subjectName, apiKey]);

  const loadImage = async () => {
    const cacheKey = `${subjectName}-${topicTitle}`;
    
    // Check cache first
    const cached = await getCachedImage(cacheKey);
    if (cached) {
      setImageUrl(cached);
      return;
    }

    if (!apiKey || isQuotaExhausted) {
      if (isQuotaExhausted) setError(true);
      return;
    }

    setIsLoading(true);
    
    const task = async () => {
      // Check cache again just in case another component fetched it while we were waiting
      const cachedAgain = await getCachedImage(cacheKey);
      if (cachedAgain) {
        setImageUrl(cachedAgain);
        setIsLoading(false);
        return;
      }

      try {
        const ai = new GoogleGenAI({ apiKey });
        const prompt = `Uma ilustração minimalista, moderna e limpa, estilo flat design ou ícone detalhado, representando o tópico de estudo "${topicTitle}" da disciplina "${subjectName}". Fundo branco ou muito claro. Sem texto.`;
        
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
            parts: [{ text: prompt }]
          },
          config: {
            imageConfig: {
              aspectRatio: "1:1"
            }
          }
        });

        let base64Image = null;
        for (const part of response.candidates?.[0]?.content?.parts || []) {
          if (part.inlineData) {
            base64Image = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            break;
          }
        }

        if (base64Image) {
          setImageUrl(base64Image);
          await setCachedImage(cacheKey, base64Image);
        } else {
          setError(true);
        }
      } catch (err: any) {
        console.error('Error generating image:', err);
        setError(true);
        // If we hit a rate limit, we might want to pause the queue longer, but for now just log
        if (err?.message?.includes('429') || err?.message?.includes('RESOURCE_EXHAUSTED')) {
          if (err?.message?.toLowerCase().includes('quota')) {
            console.warn('API Quota exhausted. Stopping further image generation.');
            isQuotaExhausted = true;
          } else {
            console.warn('Rate limit hit. Pausing queue for 10 seconds.');
            await new Promise(resolve => setTimeout(resolve, 10000));
          }
        }
      } finally {
        setIsLoading(false);
      }
    };

    imageQueue.push(task);
    processQueue();
  };

  return (
    <div 
      ref={containerRef} 
      className={`relative overflow-hidden bg-slate-100 flex items-center justify-center ${className}`}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={topicTitle} className="w-full h-full object-cover" />
      ) : isLoading && !error ? (
        <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
      ) : (
        <ImageIcon className="w-4 h-4 text-slate-300" />
      )}
    </div>
  );
}
