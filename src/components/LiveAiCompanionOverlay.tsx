import React, { useState, useEffect } from 'react';
import { Mic, MicOff, Camera, PhoneOff, Loader2 } from 'lucide-react';
import { connectLiveAI, disconnectLiveAI, setMicMuted, sendImageSnapshot } from '../lib/geminiLive';

interface LiveAiCompanionOverlayProps {
  objective: string;
  onClose: () => void;
  opacity?: number;
}

export function LiveAiCompanionOverlay({ objective, onClose, opacity = 1 }: LiveAiCompanionOverlayProps) {
  const [isMicMuted, setIsMicMutedState] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [errorDetails, setErrorDetails] = useState('');
  const [isSnapshotting, setIsSnapshotting] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const isConnecting = React.useRef(false);

  useEffect(() => {
    if (isConnecting.current) return;
    isConnecting.current = true;
    
    let _mounted = true;
    const storedKey = localStorage.getItem('geminiLiveApiKey');
    const apiKey = (storedKey && storedKey.trim() !== '') ? storedKey : 'AQ.Ab8RN6K5bU1TwwPhYhW0AvDjZ_PPb3kflJwlXSvpmOMW0c74QQ';
    const voiceName = localStorage.getItem('geminiLiveVoice') || 'Orus';

    const connect = async () => {
      try {
        await connectLiveAI({
          apiKey,
          voiceName,
          objective,
          onConnect: () => {
            if (_mounted) {
               setIsConnected(true);
               isConnecting.current = false;
            }
          },
          onDisconnect: () => {
            if (_mounted) setIsConnected(false);
          },
          onAudioOutput: (base64) => {
            if (_mounted) {
              setAudioLevel(prev => Math.min(100, prev + 20));
              setTimeout(() => { if(_mounted) setAudioLevel(0); }, 500);
            }
          },
          onError: (err: any) => {
            isConnecting.current = false;
            console.error("Live AI Error:", err);
            if (_mounted) {
              let displayError = err.message || 'Connection failed';
              if (displayError.includes('429') || displayError.includes('Too Many Requests')) {
                displayError = 'Rate Limited (429). The API is rejecting rapid connection attempts. Please wait 10 seconds before trying again.';
              }
              setErrorDetails(displayError);
              
              if (window.electronAPI) {
                window.electronAPI.logError({
                  message: displayError,
                  stack: err.stack,
                  timestamp: new Date().toISOString(),
                  source: 'Live AI Connection'
                });
              }
            }
          }
        });
      } catch (e: any) {
        isConnecting.current = false;
        if (_mounted) setErrorDetails(e.message);
      }
    };

    connect();

    return () => {
      _mounted = false;
      isConnecting.current = false;
      disconnectLiveAI();
    };
  }, [objective]);

  const toggleMic = () => {
    setIsMicMutedState(!isMicMuted);
    setMicMuted(!isMicMuted);
  };

  const handleSnapshot = async () => {
    setIsSnapshotting(true);
    if (window.electronAPI && window.electronAPI.captureDesktop) {
      const dataUrl = await window.electronAPI.captureDesktop();
      if (dataUrl) {
        sendImageSnapshot(dataUrl);
      }
    }
    setTimeout(() => setIsSnapshotting(false), 800);
  };

  const handleStop = () => {
    if (window.confirm("Do you want to end the session?")) {
      disconnectLiveAI();
      onClose();
    }
  };

  return (
    <div style={{ opacity }} className="relative h-full flex flex-col items-center justify-center bg-[#070b19] border border-white/10 rounded-2xl p-6 overflow-hidden transition-opacity">
      <div className="absolute inset-0 bg-gradient-to-br from-[var(--theme-color)]/5 via-transparent to-transparent opacity-50" />
      
      {/* Visualizer Ring */}
      <div className="relative mb-8">
        <div 
          className="absolute inset-0 bg-[var(--theme-color)] rounded-full blur-xl transition-all duration-300 pointer-events-none"
          style={{ transform: `scale(${1 + audioLevel / 100})`, opacity: 0.2 + (audioLevel / 200) }}
        />
        <div className="w-24 h-24 rounded-full border border-white/20 flex items-center justify-center bg-black/40 z-10 relative">
          {errorDetails ? (
            <div className="text-red-400 text-xs text-center px-2">{errorDetails}</div>
          ) : !isConnected ? (
            <Loader2 className="w-8 h-8 text-[var(--theme-color)] animate-spin" />
          ) : (
             <div className="flex gap-1 items-center justify-center h-10 w-10">
               {[...Array(4)].map((_, i) => (
                  <div key={i} className="w-1 bg-[var(--theme-color)] rounded-full animate-pulse transition-all duration-100" style={{ height: `${Math.max(20, audioLevel * (Math.random() * 0.8 + 0.2))}%` }} />
               ))}
             </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-6 z-10 w-full justify-center">
        {/* Mic Toggle */}
        <button 
          onClick={toggleMic}
          className={`w-14 h-14 flex items-center justify-center rounded-full transition-all ${isMicMuted ? 'bg-white/10 border-white/20' : 'bg-[var(--theme-color)] border-[var(--theme-color)]'} border hover:scale-105 active:scale-95`}
        >
          {isMicMuted ? <MicOff className="w-6 h-6 text-white/50" /> : <Mic className="w-6 h-6 text-white" />}
        </button>

        {/* Snapshot Button */}
        <button 
          onClick={handleSnapshot}
          disabled={!isConnected || isSnapshotting}
          className="w-14 h-14 flex items-center justify-center rounded-full bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all hover:scale-105 active:scale-95 disabled:opacity-50 disabled:active:scale-100"
        >
          {isSnapshotting ? <Loader2 className="w-6 h-6 text-white animate-spin" /> : <Camera className="w-6 h-6 text-white" />}
        </button>

        {/* End Call */}
        <button 
          onClick={handleStop}
          className="w-14 h-14 flex items-center justify-center rounded-full bg-red-500/20 border border-red-500/50 hover:bg-red-500/30 transition-all hover:scale-105 active:scale-95 text-red-500"
        >
          <PhoneOff className="w-6 h-6" />
        </button>
      </div>

      <span className="text-white/40 text-xs mt-6 uppercase tracking-wider font-semibold z-10 bg-black/20 px-3 py-1 rounded-full border border-white/5">
        Live AI Connected
      </span>
    </div>
  );
}
