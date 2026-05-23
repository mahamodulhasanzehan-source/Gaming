import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface CardProps extends React.ComponentPropsWithoutRef<"div"> {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className, ...props }: CardProps) {
  return (
    <div 
      className={cn(
        "bg-gradient-to-b from-[#151b2b]/80 to-[#0f1524]/80 backdrop-blur-md border border-white/5 rounded-2xl p-6 flex flex-col relative overflow-hidden transition-all duration-300 hover:border-white/10 hover:shadow-[0_0_30px_var(--theme-color)] group",
        className
      )}
      {...props}
    >
      {/* Subtle top highlight */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent group-hover:via-[var(--theme-color)]/30 transition-colors duration-500" />
      {/* Subtle corner glow */}
      <div className="absolute -top-20 -right-20 w-40 h-40 bg-[var(--theme-color)]/5 rounded-full blur-3xl group-hover:bg-[var(--theme-color)]/10 transition-colors duration-500 pointer-events-none" />
      {children}
    </div>
  );
}
