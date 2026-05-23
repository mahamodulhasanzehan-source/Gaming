import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { Terminal, Trash2, XCircle } from 'lucide-react';

interface TerminalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TerminalModal({ isOpen, onClose }: TerminalModalProps) {
  const [errors, setErrors] = useState<any[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && window.electronAPI) {
      window.electronAPI.getErrors().then(setErrors);

      const unsubscribe = window.electronAPI.onErrorLogged((newErrors: any[]) => {
        setErrors(newErrors);
      });

      return () => unsubscribe();
    }
  }, [isOpen]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [errors, isOpen]);

  const handleClear = async () => {
    if (window.electronAPI) {
      await window.electronAPI.clearErrors();
      setErrors([]);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Terminal (App Logs)">
      <div className="flex flex-col h-[60vh]">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2 text-white/50 text-sm">
            <Terminal className="w-4 h-4" />
            <span>Developer Terminal {errors.length > 0 && `(${errors.length} errors)`}</span>
          </div>
          <button 
            onClick={handleClear}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 bg-red-400/10 hover:bg-red-400/20 rounded-md transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Logs
          </button>
        </div>

        <div 
          ref={containerRef}
          className="flex-1 bg-[#0c0c0c] rounded-lg border border-white/10 p-4 font-mono text-sm overflow-y-auto"
        >
          {errors.length === 0 ? (
            <div className="h-full flex items-center justify-center text-white/30 italic">
              No errors logged yet.
            </div>
          ) : (
            <div className="space-y-4">
              {errors.map((error, idx) => (
                <div key={idx} className="pb-4 border-b border-white/5 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <XCircle className="w-4 h-4 text-red-500" />
                    <span className="text-red-400 font-bold">
                      [{new Date(error.timestamp).toLocaleString()}]
                    </span>
                    <span className="text-yellow-300 text-xs px-1.5 py-0.5 bg-yellow-400/10 rounded">
                      {error.source || 'frontend'}
                    </span>
                  </div>
                  <div className="text-red-300 pl-6 break-words whitespace-pre-wrap">
                    {error.message}
                  </div>
                  {error.stack && (
                    <div className="mt-2 pl-6 text-red-500/70 text-xs whitespace-pre-wrap">
                      {error.stack}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
