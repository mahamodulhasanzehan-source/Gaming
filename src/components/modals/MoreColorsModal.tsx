import React from 'react';
import { X } from 'lucide-react';

interface MoreColorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectColor: (hue: number, saturation: number, lightness: number) => void;
}

export function MoreColorsModal({ isOpen, onClose, onSelectColor }: MoreColorsModalProps) {
  if (!isOpen) return null;

  // Generate a grid of 504 colors (7 columns x 72 rows)
  // Columns represent different saturation/lightness combinations
  // Rows represent different hues (0 to 360 in steps of 5)
  const columns = [
    { s: 100, l: 85 }, // Lightest
    { s: 100, l: 70 }, // Light
    { s: 100, l: 50 }, // Vibrant
    { s: 80, l: 40 },  // Medium
    { s: 100, l: 30 }, // Dark
    { s: 100, l: 20 }, // Darker
    { s: 50, l: 50 },  // Muted
  ];

  const hues = Array.from({ length: 72 }, (_, i) => i * 5);

  const [hoveredColor, setHoveredColor] = React.useState<{h: number, s: number, l: number} | null>(null);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-2xl bg-[#0f1524] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-white/5 shrink-0">
          <div className="flex items-center gap-4">
            <div 
              className="w-12 h-12 rounded-xl border border-white/10 shadow-lg transition-colors duration-200"
              style={{ backgroundColor: hoveredColor ? `hsl(${hoveredColor.h}, ${hoveredColor.s}%, ${hoveredColor.l}%)` : 'transparent' }}
            />
            <div>
              <h2 className="text-xl font-bold text-white">More Colors</h2>
              <p className="text-sm text-white/50 mt-1">Select from 500+ colors</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors text-white/50 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-7 gap-1.5">
            {hues.map(hue => (
              columns.map((col, i) => (
                <button
                  key={`${hue}-${i}`}
                  onMouseEnter={() => setHoveredColor({ h: hue, s: col.s, l: col.l })}
                  onMouseLeave={() => setHoveredColor(null)}
                  onClick={() => {
                    onSelectColor(hue, col.s, col.l);
                    onClose();
                  }}
                  className="w-full aspect-square rounded-md hover:scale-125 hover:z-10 transition-all cursor-pointer shadow-sm border border-white/5 hover:border-white/40"
                  style={{ backgroundColor: `hsl(${hue}, ${col.s}%, ${col.l}%)` }}
                  title={`HSL: ${hue}, ${col.s}%, ${col.l}%`}
                />
              ))
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
