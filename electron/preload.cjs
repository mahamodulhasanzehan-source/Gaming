const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  minimize: () => ipcRenderer.send('minimize-window'),
  maximize: () => ipcRenderer.send('maximize-window'),
  close: () => ipcRenderer.send('close-window'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  setSetting: (key, value) => ipcRenderer.invoke('set-setting', key, value),
  getStats: () => ipcRenderer.invoke('get-stats'),
  getTopApps: (timeframe) => ipcRenderer.invoke('get-top-apps', timeframe),
  editAppName: (oldName, newName) => ipcRenderer.invoke('edit-app-name', oldName, newName),
  deleteApp: (appName) => ipcRenderer.invoke('delete-app', appName),
  getAchievements: () => ipcRenderer.invoke('get-achievements'),
  getPeakHours: () => ipcRenderer.invoke('get-peak-hours'),
  getHistory: (type) => ipcRenderer.invoke('get-history', type),
  getRawUsage: () => ipcRenderer.invoke('get-raw-usage'),
  exportData: () => ipcRenderer.send('export-data'),
  deductTime: (options) => ipcRenderer.invoke('deduct-time', options),
  addTime: (options) => ipcRenderer.invoke('add-time', options),
  undoDeduct: () => ipcRenderer.invoke('undo-deduct'),
  getNotes: () => ipcRenderer.invoke('get-notes'),
  saveNotes: (notes) => ipcRenderer.invoke('save-notes', notes),
  getAllData: () => ipcRenderer.invoke('get-all-data'),
  overwriteAllData: (data) => ipcRenderer.invoke('overwrite-all-data', data),
  setIgnoreMouseEvents: (ignore, options) => ipcRenderer.send('set-ignore-mouse-events', ignore, options),
  toggleCompanionMode: () => ipcRenderer.send('toggle-companion-mode'),
  togglePause: (paused) => ipcRenderer.invoke('toggle-pause', paused),
  onCompanionModeChanged: (callback) => {
    const listener = (event, isCompanion) => callback(isCompanion);
    ipcRenderer.on('companion-mode-changed', listener);
    return () => {
      ipcRenderer.removeListener('companion-mode-changed', listener);
    };
  },
  onUsageUpdate: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('usage-update', listener);
    return () => {
      ipcRenderer.removeListener('usage-update', listener);
    };
  }
});
