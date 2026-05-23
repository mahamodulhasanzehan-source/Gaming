import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Shield, Medal, Trophy, Star, Zap } from 'lucide-react';

export function AchievementsCard() {
  const [achievements, setAchievements] = useState<any[]>([]);

  useEffect(() => {
    const fetchAchievements = async () => {
      if (window.electronAPI) {
        const achs = await window.electronAPI.getAchievements();
        achs.sort((a: any, b: any) => {
          if (a.unlocked && !b.unlocked) return -1;
          if (!a.unlocked && b.unlocked) return 1;
          return 0;
        });
        setAchievements(achs);
      } else {
        // Mock for web preview
        const mockAchs = [
          { title: 'First Blood', desc: 'Tracked your first hour', unlocked: true, icon: 'Trophy', color: 'text-yellow-400', border: 'border-yellow-400/30' },
          { title: 'Getting Started', desc: 'Tracked 10 hours total', unlocked: true, icon: 'Star', color: 'text-purple-400', border: 'border-purple-400/30' },
          { title: 'Dedicated', desc: 'Tracked 50 hours total', unlocked: false, icon: 'Medal', color: 'text-blue-400', border: 'border-blue-400/30' },
          { title: 'Century', desc: 'Tracked 100 hours total', unlocked: false, icon: 'Zap', color: 'text-[var(--theme-color)]', border: 'border-[var(--theme-color)]/30' },
          { title: 'Half-Day', desc: 'Tracked 12 hours in a single day', unlocked: false, icon: 'Zap', color: 'text-orange-400', border: 'border-orange-400/30' },
          { title: 'App Explorer', desc: 'Used 10 different apps', unlocked: false, icon: 'Star', color: 'text-pink-400', border: 'border-pink-400/30' },
          { title: 'Software Connoisseur', desc: 'Used 25 different apps', unlocked: false, icon: 'Trophy', color: 'text-fuchsia-400', border: 'border-fuchsia-400/30' },
          { title: 'Night Owl', desc: 'Active between 2 AM and 5 AM', unlocked: false, icon: 'Star', color: 'text-indigo-400', border: 'border-indigo-400/30' },
          { title: 'Early Bird', desc: 'Active between 5 AM and 8 AM', unlocked: false, icon: 'Zap', color: 'text-yellow-300', border: 'border-yellow-300/30' },
          { title: 'Consistent', desc: 'Tracked for 7 days', unlocked: false, icon: 'Shield', color: 'text-emerald-400', border: 'border-emerald-400/30' },
          { title: 'Habit Builder', desc: 'Tracked for 30 days', unlocked: false, icon: 'Shield', color: 'text-emerald-500', border: 'border-emerald-500/30' },
          { title: "Grass Toucher", desc: "Average under 2 hours/day", unlocked: false, icon: "Shield", color: "text-green-400", border: "border-green-400/30" },
          { title: "Monk Mode", desc: "Average under 1 hour/day", unlocked: false, icon: "Shield", color: "text-green-300", border: "border-green-300/30" },
          { title: "Gamer", desc: "Tracked 24 hours total", unlocked: false, icon: "Trophy", color: "text-red-400", border: "border-red-400/30" },
          { title: "Hardcore", desc: "Tracked 250 hours total", unlocked: false, icon: "Zap", color: "text-red-500", border: "border-red-500/30" },
          { title: "No-Lifer", desc: "Tracked 500 hours total", unlocked: false, icon: "Trophy", color: "text-red-600", border: "border-red-600/30" },
          { title: "Multitasker", desc: "Used 5 apps in one day", unlocked: false, icon: "Star", color: "text-cyan-400", border: "border-cyan-400/30" },
          { title: "Focus Master", desc: "Used only 1 app for over 4 hours in a day", unlocked: false, icon: "Shield", color: "text-teal-400", border: "border-teal-400/30" },
          { title: "Weekend Warrior", desc: "Tracked over 10 hours on a weekend", unlocked: false, icon: "Zap", color: "text-orange-500", border: "border-orange-500/30" },
          { title: "One Year", desc: "Tracked for 365 days", unlocked: false, icon: "Trophy", color: "text-yellow-600", border: "border-yellow-600/30" }
        ];
        
        mockAchs.sort((a, b) => {
          if (a.unlocked && !b.unlocked) return -1;
          if (!a.unlocked && b.unlocked) return 1;
          return 0;
        });
        setAchievements(mockAchs);
      }
    };
    
    fetchAchievements();
    
    if (window.electronAPI) {
      return window.electronAPI.onUsageUpdate(fetchAchievements);
    }
  }, []);

  const getIcon = (name: string, color: string) => {
    const props = { className: `w-5 h-5 ${color}` };
    if (name === 'Trophy') return <Trophy {...props} />;
    if (name === 'Star') return <Star {...props} />;
    if (name === 'Zap') return <Zap {...props} />;
    if (name === 'Shield') return <Shield {...props} />;
    return <Medal {...props} />;
  };

  return (
    <Card className="flex flex-col relative overflow-hidden h-full">
      <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/5 to-transparent pointer-events-none" />
      <div className="flex justify-between items-center mb-6 relative z-10">
        <h3 className="text-lg tracking-wide font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] uppercase drop-shadow-sm">Achievements</h3>
        <span className="text-xs text-white/50 bg-white/5 px-2 py-1 rounded-md border border-white/5">{achievements.filter(a => a.unlocked).length} / {achievements.length} Unlocked</span>
      </div>
      
      <div className="flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar relative z-10 flex-1 min-h-0">
        {achievements.map((ach, i) => (
          <div key={i} className={`flex items-center gap-4 border rounded-xl p-3.5 transition-all duration-300 hover:scale-[1.02] ${ach.unlocked ? 'bg-white/5 border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.2)] hover:bg-white/10' : 'bg-transparent border-white/5 opacity-50 grayscale hover:opacity-70'}`}>
            <div className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center border relative overflow-hidden ${ach.unlocked ? ach.border : 'border-white/10'}`}>
              {ach.unlocked && <div className={`absolute inset-0 opacity-20 ${ach.color.replace('text-', 'bg-')}`} />}
              {getIcon(ach.icon, ach.unlocked ? ach.color : 'text-white/50')}
            </div>
            <div className="flex flex-col flex-1 min-w-0">
              <div className="text-sm text-white/90 font-medium truncate">{ach.title}</div>
              <div className="text-xs text-white/50 truncate">{ach.desc}</div>
            </div>
            {ach.unlocked && (
              <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)] shrink-0" />
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
