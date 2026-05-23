import React, { useState, useEffect, useRef } from 'react';
import { Play, Square, RotateCcw } from 'lucide-react';

interface StopwatchProps {
  isCompanion?: boolean;
}

export function Stopwatch({ isCompanion = false }: StopwatchProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0); // in milliseconds
  const startTimeRef = useRef<number | null>(null);
  const requestRef = useRef<number | null>(null);

  useEffect(() => {
    if (isRunning) {
      startTimeRef.current = performance.now() - elapsedTime;
      requestRef.current = requestAnimationFrame(updateTime);
    } else {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    }
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isRunning]);

  const updateTime = (time: number) => {
    if (startTimeRef.current !== null) {
      setElapsedTime(time - startTimeRef.current);
      requestRef.current = requestAnimationFrame(updateTime);
    }
  };

  const handleStartStop = () => {
    setIsRunning(!isRunning);
  };

  const handleReset = () => {
    setIsRunning(false);
    setElapsedTime(0);
    startTimeRef.current = null;
  };

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const milliseconds = Math.floor((ms % 1000) / 10); // 2 digits

    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className={`flex flex-col items-center justify-center h-full w-full flex-1 min-h-0 ${isCompanion ? 'p-0' : 'p-6 bg-[#0f1524] border border-white/10 rounded-2xl'}`}>
      <div className={`font-mono font-bold text-transparent bg-clip-text bg-gradient-to-br from-white to-white/70 tracking-tight flex-shrink-0 ${isCompanion ? 'text-[max(16px,8cqw)] mb-[max(4px,2cqw)]' : 'text-6xl mb-8'}`}>
        {formatTime(elapsedTime)}
      </div>
      
      <div className="flex items-center gap-4 flex-shrink-0">
        <button
          onClick={handleStartStop}
          className={`flex items-center justify-center rounded-full transition-all ${
            isRunning 
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' 
              : 'bg-[var(--theme-color)]/20 text-[var(--theme-color)] hover:bg-[var(--theme-color)]/30'
          } ${isCompanion ? 'w-[max(24px,10cqw)] h-[max(24px,10cqw)]' : 'w-16 h-16'}`}
        >
          {isRunning ? (
            <Square className={isCompanion ? 'w-[max(10px,4cqw)] h-[max(10px,4cqw)]' : 'w-6 h-6'} fill="currentColor" />
          ) : (
            <Play className={isCompanion ? 'w-[max(10px,4cqw)] h-[max(10px,4cqw)] ml-1' : 'w-6 h-6 ml-1'} fill="currentColor" />
          )}
        </button>
        
        <button
          onClick={handleReset}
          disabled={isRunning || elapsedTime === 0}
          className={`flex items-center justify-center rounded-full bg-white/5 text-white/70 hover:bg-white/10 hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed ${isCompanion ? 'w-[max(24px,10cqw)] h-[max(24px,10cqw)]' : 'w-16 h-16'}`}
        >
          <RotateCcw className={isCompanion ? 'w-[max(10px,4cqw)] h-[max(10px,4cqw)]' : 'w-6 h-6'} />
        </button>
      </div>
    </div>
  );
}
