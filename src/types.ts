declare global {
  interface Window {
    electronAPI?: {
      startSystemAuth: (origin: string) => Promise<{ idToken: string, accessToken: string }>;
      minimize: () => void;
      maximize: () => void;
      close: () => void;
      getSettings: () => Promise<any>;
      setSetting: (key: string, value: any) => Promise<void>;
      getStats: () => Promise<{ current: number, week: number, month: number, total: number, weekData?: (number | null)[], monthData?: {name: string, value: number}[], daysCount?: number, dayHourlyData?: {name: string, value: number}[] }>;
      getHistory: (type: 'day' | 'week' | 'month') => Promise<any[]>;
      getRawUsage: () => Promise<Record<string, Record<string, number>>>;
      mergeRawUsage: (cloudUsage: Record<string, Record<string, number>>) => Promise<boolean>;
      exportData: () => void;
      deductTime: (options: { seconds?: number, startTime?: string, endTime?: string, reason: string }) => Promise<number>;
      addTime: (options: { seconds: number, reason: string }) => Promise<number>;
      undoDeduct: () => Promise<boolean>;
      toggleCompanionMode: () => void;
      togglePause: (paused: boolean) => Promise<void>;
      setIgnoreMouseEvents: (ignore: boolean, options?: { forward: boolean }) => void;
      onCompanionModeChanged: (callback: (isCompanion: boolean) => void) => () => void;
      getTopApps: (timeframe: string) => Promise<any[]>;
      editAppName: (oldName: string, newName: string) => Promise<void>;
      deleteApp: (appName: string) => Promise<void>;
      getAchievements: () => Promise<any[]>;
      getPeakHours: () => Promise<number[]>;
      saveNotes: (notes: any[]) => Promise<void>;
      getNotes: () => Promise<any[]>;
      getAllData: () => Promise<any>;
      overwriteAllData: (data: any) => Promise<boolean>;
      onUsageUpdate: (callback: () => void) => () => void;
      logError?: (err: any) => void;
      captureDesktop?: () => Promise<string | null>;
      getErrors?: () => Promise<any[]>;
      onErrorLogged?: (callback: (err: any) => void) => () => void;
      clearErrors?: () => Promise<boolean>;
    };
  }
}

export {};
