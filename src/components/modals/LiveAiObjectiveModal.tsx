import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Sparkles } from 'lucide-react';
import Markdown from 'react-markdown';

interface LiveAiObjectiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartLive: (objective: string) => void;
}

export function LiveAiObjectiveModal({ isOpen, onClose, onStartLive }: LiveAiObjectiveModalProps) {
  const [objective, setObjective] = useState('');

  const handleStart = () => {
    if (objective.trim()) {
      onStartLive(objective);
      onClose();
      setObjective('');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Gemini 3.1 Flash Live">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col">
          <span className="text-sm font-medium text-white mb-2">What's the objective?</span>
          <textarea
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="I want to do this..., how do I do it? Or just let's talk!"
            className="w-full h-32 bg-[#0a0f1c] border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-[var(--theme-color)] transition-colors resize-none"
            spellCheck={false}
          />
        </div>

        {/* Live Preview of Markdown */}
        {objective.trim() && (
          <div className="flex flex-col gap-2 p-4 bg-white/5 rounded-xl border border-white/5 max-h-32 overflow-y-auto">
            <span className="text-xs text-white/40 uppercase tracking-widest font-semibold">Preview</span>
            <div className="text-sm text-white/80 prose prose-invert prose-sm max-w-none">
              <div className="markdown-body">
                <Markdown>{objective}</Markdown>
              </div>
            </div>
          </div>
        )}

        <button
          onClick={handleStart}
          disabled={!objective.trim()}
          className="w-full flex items-center justify-center gap-2 py-3 bg-[var(--theme-color)] hover:bg-[var(--theme-color-secondary)] active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 disabled:hover:bg-[var(--theme-color)] text-white text-sm font-medium rounded-xl transition-all"
        >
          <Sparkles className="w-4 h-4" />
          Start Live Session
        </button>
      </div>
    </Modal>
  );
}
