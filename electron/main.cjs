const { app, BrowserWindow, ipcMain, Tray, Menu, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

// Register custom protocol
if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('screen-ttker', process.execPath, [path.resolve(process.argv[1])]);
  }
} else {
  app.setAsDefaultProtocolClient('screen-ttker');
}

// Enforce single instance
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  let mainWindow;
  let tray;
  let isTrackingPaused = false;
  let overlayWindows = [];
  let lastDeduction = null;

  // Simple local storage for demo
  const dataPath = path.join(app.getPath('userData'), 'tracking-data.json');
  let trackingData = {
    settings: {
      openAtLogin: true,
      runInBackground: true,
    },
    usage: {}, // Format: { "YYYY-MM-DD": { "AppName": seconds } }
    hourlyUsage: {}, // Format: { "0": seconds, "1": seconds, ... "23": seconds }
    dailyHourlyUsage: {}, // Format: { "YYYY-MM-DD": { "0": seconds, ... "23": seconds } }
    notes: [], // Persist notes here
    lastUpdated: 0 // Initialize to 0 so cloud overrides if local file is wiped
  };

  const backupPath = path.join(app.getPath('userData'), 'tracking-data.backup.json');
  const rollingBackupsDir = path.join(app.getPath('userData'), 'backups');
  let dataLoadedSuccessfully = false;

  // Ensure backups directory exists
  if (!fs.existsSync(rollingBackupsDir)) {
    fs.mkdirSync(rollingBackupsDir, { recursive: true });
  }

  function validateAndLoad(rawContent) {
    if (!rawContent || rawContent.trim() === '') return false;
    try {
      const loadedData = JSON.parse(rawContent);
      // Basic schema validation
      if (typeof loadedData === 'object' && loadedData !== null) {
         trackingData = {
           settings: { ...trackingData.settings, ...(loadedData.settings || {}) },
           usage: loadedData.usage || {},
           hourlyUsage: loadedData.hourlyUsage || {},
            dailyHourlyUsage: loadedData.dailyHourlyUsage || {},
           notes: loadedData.notes || [],
           lastUpdated: loadedData.lastUpdated || Date.now()
         };
         return true;
      }
    } catch (e) {
      // JSON parse failed
    }
    return false;
  }

  // Attempt to load primary data file
  if (fs.existsSync(dataPath)) {
    try {
      dataLoadedSuccessfully = validateAndLoad(fs.readFileSync(dataPath, 'utf8'));
    } catch (e) {
      console.error('Failed to load primary data file:', e.message);
    }
  }

  // If primary failed or was empty, attempt to load last known good startup backup
  if (!dataLoadedSuccessfully && fs.existsSync(backupPath)) {
    try {
      if (validateAndLoad(fs.readFileSync(backupPath, 'utf8'))) {
        dataLoadedSuccessfully = true;
        console.log('Recovered data successfully from backup file');
      }
    } catch (e) {
      console.error('Failed to load backup data file:', e.message);
    }
  }

  // If both failed, attempt to find the newest rolling backup
  if (!dataLoadedSuccessfully) {
     try {
       const backups = fs.readdirSync(rollingBackupsDir)
         .filter(f => f.endsWith('.json'))
         .sort((a, b) => b.localeCompare(a)); // Newest first based on YYYY-MM-DD
       
       for (const backupFile of backups) {
         if (validateAndLoad(fs.readFileSync(path.join(rollingBackupsDir, backupFile), 'utf8'))) {
            dataLoadedSuccessfully = true;
            console.log(`Recovered data from rolling backup: ${backupFile}`);
            break;
         }
       }
     } catch (e) {
       console.error('Failed to scan rolling backups:', e.message);
     }
  }

  let isRecoveredState = !dataLoadedSuccessfully;
  
  // Create a startup backup ONLY if we loaded valid data successfully
  if (dataLoadedSuccessfully) {
    try {
      fs.copyFileSync(dataPath, backupPath);
    } catch(e) {}
  }

  let lastRollingBackupDate = null;

  function saveData() {
    if (!isRecoveredState) {
      trackingData.lastUpdated = Date.now();
    }
    const jsonStr = JSON.stringify(trackingData, null, 2);
    
    // Atomic write to prevent file corruption on system crash
    const tempPath = path.join(app.getPath('userData'), 'tracking-data.tmp.json');
    try {
      fs.writeFileSync(tempPath, jsonStr);
      fs.renameSync(tempPath, dataPath);
      
      // Update rolling daily backup
      const today = new Date().toISOString().split('T')[0];
      if (lastRollingBackupDate !== today && trackingData.lastUpdated !== 0) {
        fs.copyFileSync(dataPath, path.join(rollingBackupsDir, `tracking-data-${today}.json`));
        lastRollingBackupDate = today;
      }
    } catch (e) {
      console.error('Error during atomic file save:', e.message);
    }
  }

  function animateWindowBounds(targetBounds, duration = 300) {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    
    const startBounds = mainWindow.getBounds();
    const startTime = Date.now();
    
    const animate = () => {
      const now = Date.now();
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing function (easeOutQuart)
      const ease = 1 - Math.pow(1 - progress, 4);
      
      const currentBounds = {
        x: Math.round(startBounds.x + (targetBounds.x - startBounds.x) * ease),
        y: Math.round(startBounds.y + (targetBounds.y - startBounds.y) * ease),
        width: Math.round(startBounds.width + (targetBounds.width - startBounds.width) * ease),
        height: Math.round(startBounds.height + (targetBounds.height - startBounds.height) * ease)
      };
      
      if (!mainWindow.isDestroyed()) {
        mainWindow.setBounds(currentBounds);
      }
      
      if (progress < 1) {
        setTimeout(animate, 16); // ~60fps
      }
    };
    
    animate();
  }

  function createWindow() {
    const isHiddenLogin = process.argv.includes('--hidden');
    const isDev = process.env.NODE_ENV === 'development';

    mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      frame: false, // Frameless window to match the custom UI
      transparent: false, // Transparency can cause invisible windows on some Windows machines
      backgroundColor: '#050505', // Match the dark theme background
      show: !isHiddenLogin, // Show immediately unless hidden
      icon: isDev ? path.join(__dirname, '../public/Icon.png') : path.join(__dirname, '../dist/Icon.png'),
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('http:') || url.startsWith('https:')) {
        require('electron').shell.openExternal(url);
        return { action: 'deny' };
      }
      return { action: 'allow' };
    });

    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (url.startsWith('http:') || url.startsWith('https:')) {
        event.preventDefault();
        require('electron').shell.openExternal(url);
      }
    });

    if (isDev) {
      mainWindow.loadURL('http://localhost:3000');
    } else {
      // Serve via localhost in production to support Firebase Auth (which blocks file://)
      const http = require('http');
      const distPath = path.join(__dirname, '../dist');
      
      const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
        '.woff': 'font/woff',
        '.woff2': 'font/woff2',
        '.ttf': 'font/ttf',
        '.eot': 'application/vnd.ms-fontobject',
        '.otf': 'font/otf'
      };

      const server = http.createServer((req, res) => {
        // Remove query strings
        const urlPath = req.url.split('?')[0];
        let filePath = path.join(distPath, urlPath === '/' ? 'index.html' : urlPath);
        
        // Handle SPA routing (fallback to index.html if file doesn't exist)
        if (!fs.existsSync(filePath)) {
          filePath = path.join(distPath, 'index.html');
        }

        const extname = String(path.extname(filePath)).toLowerCase();
        const contentType = mimeTypes[extname] || 'application/octet-stream';

        fs.readFile(filePath, (error, content) => {
          if (error) {
            res.writeHead(500);
            res.end('Server error: ' + error.code);
          } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
          }
        });
      });
      
      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        mainWindow.loadURL(`http://localhost:${port}`).catch(err => console.error('Failed to load URL:', err));
      });
    }

    mainWindow.on('close', (event) => {
      if (isTrackingPaused) {
        togglePause(false);
      }
      
      // Save bounds before closing or hiding
      if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
        if (isCompanionMode) {
          trackingData.settings.companionBounds = mainWindow.getBounds();
        } else {
          trackingData.settings.normalBounds = mainWindow.getBounds();
        }
        saveData();
      }

      if (!app.isQuiting && trackingData.settings.runInBackground) {
        event.preventDefault();
        mainWindow.hide();
      }
    });

    let saveBoundsTimeout;
    const saveBounds = () => {
      if (mainWindow && mainWindow.isVisible() && !mainWindow.isMinimized() && !mainWindow.isMaximized()) {
        if (isCompanionMode) {
          trackingData.settings.companionBounds = mainWindow.getBounds();
        } else {
          trackingData.settings.normalBounds = mainWindow.getBounds();
        }
        saveData();
      }
    };

    mainWindow.on('resize', () => {
      clearTimeout(saveBoundsTimeout);
      saveBoundsTimeout = setTimeout(saveBounds, 500);
    });

    mainWindow.on('move', () => {
      clearTimeout(saveBoundsTimeout);
      saveBoundsTimeout = setTimeout(saveBounds, 500);
    });
  }

  app.on('before-quit', () => {
    app.isQuiting = true;
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
        if (isCompanionMode) {
          trackingData.settings.companionBounds = mainWindow.getBounds();
        } else {
          trackingData.settings.normalBounds = mainWindow.getBounds();
        }
        saveData();
      }
    }
  });

  function createTray() {
    const isDev = process.env.NODE_ENV === 'development';
    const iconPath = isDev ? path.join(__dirname, '../public/Icon.png') : path.join(__dirname, '../dist/Icon.png');
    
    let icon;
    if (fs.existsSync(iconPath)) {
      icon = iconPath;
    } else {
      const { nativeImage } = require('electron');
      icon = nativeImage.createEmpty();
    }

    tray = new Tray(icon); 
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Show App', click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.setAlwaysOnTop(true);
          mainWindow.focus();
          mainWindow.setAlwaysOnTop(false);
        }
      }},
      { label: 'Quit', click: () => {
        app.isQuiting = true;
        app.quit();
      }}
    ]);
    tray.setToolTip('Gaming? Tracker');
    tray.setContextMenu(contextMenu);
    
    tray.on('click', () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.setAlwaysOnTop(true);
        mainWindow.focus();
        mainWindow.setAlwaysOnTop(false);
      }
    });
  }

  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.setAlwaysOnTop(true);
      mainWindow.focus();
      mainWindow.setAlwaysOnTop(false);
    }
  });

  app.on('open-url', (event, url) => {
    // Handle custom protocol on macOS
    event.preventDefault();
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.setAlwaysOnTop(true);
      mainWindow.focus();
      mainWindow.setAlwaysOnTop(false);
    }
  });

  app.whenReady().then(async () => {
    // Spoof user agent for Google Sign-In to avoid disallowed_useragent error
    app.userAgentFallback = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

    createTray();
    createWindow();

    // Setup auto-launch
    app.setLoginItemSettings({
      openAtLogin: trackingData.settings.openAtLogin,
      path: app.getPath('exe'),
      args: []
    });

    // Load active-win dynamically
    let activeWin;
    try {
      // In production, active-win needs to be unpacked from app.asar
      activeWin = require('active-win');
    } catch (e) {
      console.log('active-win not available, using mock tracking for preview', e);
    }

    // Start tracking loop
    let lastAppName = 'Unknown';
    
    const recordUsage = (appName) => {
      if (isTrackingPaused) return;
      if (!appName || appName === 'Unknown') return;
      
      const today = getLocalISODate(new Date());
      if (!trackingData.usage[today]) trackingData.usage[today] = {};
      if (!trackingData.usage[today][appName]) trackingData.usage[today][appName] = 0;
      
      trackingData.usage[today][appName] += 1; // Add 1 second
      
      const currentHour = new Date().getHours().toString();
      if (!trackingData.hourlyUsage) trackingData.hourlyUsage = {};
      if (!trackingData.hourlyUsage[currentHour]) trackingData.hourlyUsage[currentHour] = 0;
      trackingData.hourlyUsage[currentHour] += 1;

      if (!trackingData.dailyHourlyUsage) trackingData.dailyHourlyUsage = {};
      if (!trackingData.dailyHourlyUsage[today]) trackingData.dailyHourlyUsage[today] = {};
      if (!trackingData.dailyHourlyUsage[today][currentHour]) trackingData.dailyHourlyUsage[today][currentHour] = 0;
      trackingData.dailyHourlyUsage[today][currentHour] += 1;

      // Save periodically to avoid disk spam
      if (trackingData.usage[today][appName] % 5 === 0) {
        saveData();
      }

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('usage-update');
      }
    };

    if (process.platform === 'win32') {
      // Use PowerShell fallback for Windows since active-win native modules often fail in Electron
      const { spawn } = require('child_process');
      const script = `
        Add-Type @"
          using System;
          using System.Runtime.InteropServices;
          using System.Text;
          public class Win32 {
            [DllImport("user32.dll")]
            public static extern IntPtr GetForegroundWindow();
            [DllImport("user32.dll")]
            public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint lpdwProcessId);
            [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
            public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
          }
"@
        while ($true) {
          try {
            $hwnd = [Win32]::GetForegroundWindow()
            if ($hwnd -ne [IntPtr]::Zero) {
              $sb = New-Object System.Text.StringBuilder 256
              $ret = [Win32]::GetWindowText($hwnd, $sb, $sb.Capacity)
              if ($ret -gt 0) {
                $title = $sb.ToString()
                
                # Try to get process name as fallback or for cleaner names
                $activePid = 0
                [Win32]::GetWindowThreadProcessId($hwnd, [ref]$activePid) | Out-Null
                if ($activePid -gt 0) {
                  $process = Get-Process -Id $activePid -ErrorAction SilentlyContinue
                  if ($process) {
                    $desc = $process.Description
                    if ([string]::IsNullOrWhiteSpace($desc)) {
                      $desc = $process.ProcessName
                    }
                    Write-Output $desc
                  } else {
                    Write-Output $title
                  }
                } else {
                  Write-Output $title
                }
              } else {
                Write-Output "Unknown"
              }
            } else {
              Write-Output "Unknown"
            }
          } catch {
            Write-Output "Unknown"
          }
          Start-Sleep -Seconds 1
        }
      `;
      
      let psChild;
      const startTracking = () => {
        const encodedScript = Buffer.from(script, 'utf16le').toString('base64');
        psChild = spawn('powershell', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encodedScript]);
        let buffer = '';
        psChild.stdout.on('data', (data) => {
          buffer += data.toString();
          let lines = buffer.split('\n');
          buffer = lines.pop(); // Keep the last incomplete line in the buffer
          
          for (let line of lines) {
            const appName = line.trim();
            if (appName && appName !== 'Unknown') {
              recordUsage(appName);
            }
          }
        });
        psChild.on('error', (err) => {
          console.error('PowerShell tracking failed:', err);
        });
        psChild.on('exit', () => {
          console.log('PowerShell tracking exited, restarting in 5s...');
          setTimeout(startTracking, 5000);
        });
      };
      
      startTracking();
    } else {
      // For macOS/Linux or web preview
      setInterval(async () => {
        try {
          let appName = 'Unknown';
          
          if (activeWin) {
            const win = await activeWin();
            if (win && win.owner && win.owner.name) {
              appName = win.owner.name;
            } else {
              return; // No active window
            }
          } else {
            // Mock tracking for web preview
            appName = ['Visual Studio Code', 'Google Chrome', 'Discord'][Math.floor(Math.random() * 3)];
          }
          recordUsage(appName);
        } catch (e) {
          console.error('Tracking error:', e);
        }
      }, 1000);
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  // --- IPC Handlers ---

  function togglePause(paused) {
    isTrackingPaused = paused;
    if (paused) {
      const displays = screen.getAllDisplays();
      displays.forEach(display => {
        const overlay = new BrowserWindow({
          x: display.bounds.x,
          y: display.bounds.y,
          width: display.bounds.width,
          height: display.bounds.height,
          transparent: true,
          backgroundColor: '#CC000000', // 80% opacity black
          frame: false,
          alwaysOnTop: true,
          skipTaskbar: true,
          enableLargerThanScreen: true,
          hasShadow: false,
          webPreferences: { nodeIntegration: false }
        });
        overlay.setAlwaysOnTop(true, 'screen-saver');
        overlay.show();
        overlayWindows.push(overlay);
      });

      if (mainWindow) {
        mainWindow.setAlwaysOnTop(true, 'screen-saver');
        setTimeout(() => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.setAlwaysOnTop(true, 'screen-saver');
            mainWindow.focus();
          }
        }, 100);
      }

      const shortcutsToBlock = ['Alt+F4', 'CommandOrControl+W', 'CommandOrControl+Q', 'Alt+Tab'];
      shortcutsToBlock.forEach(sc => {
        try { globalShortcut.register(sc, () => {}); } catch(e) {}
      });
    } else {
      overlayWindows.forEach(w => {
        if (!w.isDestroyed()) w.close();
      });
      overlayWindows = [];
      globalShortcut.unregisterAll();
      if (mainWindow && isCompanionMode) {
        mainWindow.setAlwaysOnTop(true, 'floating');
      }
    }
  }

  ipcMain.handle('toggle-pause', (event, paused) => {
    togglePause(paused);
  });

  ipcMain.handle('undo-deduct', () => {
    if (lastDeduction) {
      trackingData.usage[lastDeduction.date] = lastDeduction.previousState;
      saveData();
      lastDeduction = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('usage-update');
      }
      return true;
    }
    return false;
  });

  ipcMain.on('minimize-window', () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on('maximize-window', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.on('close-window', () => {
    if (mainWindow) {
      if (trackingData.settings.runInBackground) {
        mainWindow.hide();
      } else {
        app.quit();
      }
    }
  });

  ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setIgnoreMouseEvents(ignore, options);
      // Disable resizing when locked to prevent accidental resizing
      mainWindow.setResizable(!ignore);
    }
  });

  ipcMain.handle('get-settings', () => {
    return trackingData.settings;
  });

  ipcMain.handle('set-setting', (event, key, value) => {
    trackingData.settings[key] = value;
    saveData();
    
    if (key === 'openAtLogin') {
      app.setLoginItemSettings({
        openAtLogin: value,
        path: app.getPath('exe'),
        args: []
      });
    } else if (key === 'companionOpacity' && isCompanionMode && mainWindow) {
      mainWindow.setOpacity(value);
    }
  });

  function getLocalISODate(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function getSecondsForDateRange(daysAgoStart, daysAgoEnd) {
    let total = 0;
    const now = new Date();
    for (let i = daysAgoStart; i <= daysAgoEnd; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (trackingData.usage[dateStr]) {
        total += Object.values(trackingData.usage[dateStr]).reduce((a, b) => a + b, 0);
      }
    }
    return total;
  }

  ipcMain.handle('get-stats', () => {
    let totalAllTime = 0;
    Object.values(trackingData.usage).forEach(day => {
      totalAllTime += Object.values(day).reduce((a, b) => a + b, 0);
    });

    const now = new Date();
    
    // Calculate weekData (Sun-Sat)
    const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    const daysSinceSunday = dayOfWeek; // 0 for Sun, 6 for Sat
    const weekData = Array(7).fill(null);
    for (let i = 0; i <= daysSinceSunday; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - (daysSinceSunday - i));
      const dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      let dayTotal = 0;
      if (trackingData.usage[dateStr]) {
        dayTotal = Object.values(trackingData.usage[dateStr]).reduce((a, b) => a + b, 0);
      }
      weekData[i] = dayTotal;
    }

    // Calculate monthData (1st to end of month)
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const monthData = [];
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), i);
      const dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      let dayTotal = 0;
      if (trackingData.usage[dateStr]) {
        dayTotal = Object.values(trackingData.usage[dateStr]).reduce((a, b) => a + b, 0);
      }
      monthData.push({ name: i.toString(), value: dayTotal });
    }

    const weekTotal = weekData.reduce((a, b) => a + (b || 0), 0);
    const monthTotal = monthData.reduce((a, b) => a + (b.value || 0), 0);

    const todayStr = getLocalISODate(now);
    const dayHourlyData = Array(24).fill(0).map((_, i) => ({ name: `${i}:00`, value: 0 }));
    if (trackingData.dailyHourlyUsage && trackingData.dailyHourlyUsage[todayStr]) {
      for (let i = 0; i < 24; i++) {
        dayHourlyData[i].value = trackingData.dailyHourlyUsage[todayStr][i.toString()] || 0;
      }
    } else {
      const currentHour = now.getHours();
      const currentTotal = getSecondsForDateRange(0, 0);
      dayHourlyData[currentHour].value = currentTotal;
    }

    return {
      current: getSecondsForDateRange(0, 0),
      week: weekTotal,
      month: monthTotal,
      total: totalAllTime,
      weekData,
      monthData,
      daysCount: Object.keys(trackingData.usage || {}).length || 1,
      dayHourlyData
    };
  });

  ipcMain.handle('get-peak-hours', () => {
    const hours = Array(24).fill(0);
    if (trackingData.hourlyUsage) {
      for (let i = 0; i < 24; i++) {
        hours[i] = trackingData.hourlyUsage[i.toString()] || 0;
      }
    }
    return hours;
  });

  ipcMain.handle('get-top-apps', (event, timeframe) => {
    const appTotals = {};
    const now = new Date();
    
    let datesToInclude = [];
    
    if (timeframe === 'Day') {
      datesToInclude.push(getLocalISODate(now));
    } else if (timeframe === 'Week') {
      const dayOfWeek = now.getDay();
      for (let i = 0; i <= dayOfWeek; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        datesToInclude.push(getLocalISODate(d));
      }
    } else if (timeframe === 'Month') {
      const dateOfMonth = now.getDate();
      for (let i = 1; i <= dateOfMonth; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), i);
        datesToInclude.push(getLocalISODate(d));
      }
    } else if (timeframe === 'Overall') {
      datesToInclude = Object.keys(trackingData.usage);
    }

    for (const dateStr of datesToInclude) {
      if (trackingData.usage[dateStr]) {
        for (const [appName, seconds] of Object.entries(trackingData.usage[dateStr])) {
          if (appName === '__Deducted__') continue;
          if (!appTotals[appName]) appTotals[appName] = 0;
          appTotals[appName] += seconds;
        }
      }
    }

    const totalSeconds = Object.values(appTotals).reduce((a, b) => a + b, 0) || 1;
    
    return Object.entries(appTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, seconds]) => {
        const hours = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        return {
          name,
          time: hours > 0 ? `${hours}h ${mins}m` : `${mins}m`,
          percentage: (seconds / totalSeconds) * 100
        };
      });
  });

  ipcMain.handle('edit-app-name', (event, oldName, newName) => {
    if (!oldName || !newName || oldName === newName) return;
    let updated = false;
    for (const date in trackingData.usage) {
      if (trackingData.usage[date][oldName] !== undefined) {
        if (trackingData.usage[date][newName] === undefined) {
          trackingData.usage[date][newName] = 0;
        }
        trackingData.usage[date][newName] += trackingData.usage[date][oldName];
        delete trackingData.usage[date][oldName];
        updated = true;
      }
    }
    if (updated) {
      saveData();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('usage-update');
      }
    }
  });

  ipcMain.handle('delete-app', (event, appName) => {
    if (!appName) return;
    let updated = false;
    for (const date in trackingData.usage) {
      if (trackingData.usage[date][appName] !== undefined) {
        delete trackingData.usage[date][appName];
        updated = true;
      }
    }
    if (updated) {
      saveData();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('usage-update');
      }
    }
  });

  ipcMain.handle('deduct-time', (event, options) => {
    const { seconds, startTime, endTime, reason } = options;
    let secondsToDeduct = 0;
    
    if (seconds) {
      secondsToDeduct = seconds;
    } else if (startTime && endTime) {
      const now = new Date();
      const [startH, startM, startS = 0] = startTime.split(':').map(Number);
      const [endH, endM, endS = 0] = endTime.split(':').map(Number);
      
      let start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), startH, startM, startS);
      let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), endH, endM, endS);
      
      if (end < start) {
        end.setDate(end.getDate() + 1);
      }
      if (end > now) {
        end = now;
      }
      
      secondsToDeduct = Math.floor((end.getTime() - start.getTime()) / 1000);
    }
    
    if (secondsToDeduct > 0) {
      const today = getLocalISODate(new Date());
      if (!trackingData.usage[today]) trackingData.usage[today] = {};
      
      const alreadyDeducted = Math.abs(trackingData.usage[today]['__Deducted__'] || 0);
      const remainingAllowance = Math.max(0, 1800 - alreadyDeducted); // 30 mins = 1800s
      if (secondsToDeduct > remainingAllowance) {
        secondsToDeduct = remainingAllowance;
      }

      if (secondsToDeduct <= 0) {
        return 0;
      }

      // Save state for undo
      lastDeduction = {
        date: today,
        previousState: JSON.parse(JSON.stringify(trackingData.usage[today]))
      };
      
      let currentTotal = 0;
      for (const [app, secs] of Object.entries(trackingData.usage[today])) {
        currentTotal += secs;
      }
      
      if (secondsToDeduct > currentTotal) {
        secondsToDeduct = currentTotal;
      }
      
      if (!trackingData.usage[today]['__Deducted__']) trackingData.usage[today]['__Deducted__'] = 0;
      trackingData.usage[today]['__Deducted__'] -= secondsToDeduct;
      
      saveData();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('usage-update');
      }
      return secondsToDeduct;
    }
    return 0;
  });

  ipcMain.handle('add-time', (event, options) => {
    const { seconds, reason } = options;
    if (seconds > 0) {
      const today = getLocalISODate(new Date());
      if (!trackingData.usage[today]) trackingData.usage[today] = {};
      
      // Save state for undo
      lastDeduction = {
        date: today,
        previousState: JSON.parse(JSON.stringify(trackingData.usage[today]))
      };
      
      if (!trackingData.usage[today]['Manual Addition']) {
        trackingData.usage[today]['Manual Addition'] = 0;
      }
      trackingData.usage[today]['Manual Addition'] += seconds;
      
      // Specifically avoid saving manual additions to hourlyUsage and dailyHourlyUsage
      // as requested, so that the day graph line/bars do not change, but totals increase normally.
      
      saveData();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('usage-update');
      }
      return seconds;
    }
    return 0;
  });

  ipcMain.handle('get-achievements', () => {
    let totalSeconds = 0;
    let maxSecondsInOneDay = 0;
    const allApps = new Set();
    let daysTracked = 0;

    Object.values(trackingData.usage).forEach(day => {
      daysTracked++;
      let dayTotal = 0;
      Object.entries(day).forEach(([app, secs]) => {
        dayTotal += secs;
        allApps.add(app);
      });
      totalSeconds += dayTotal;
      if (dayTotal > maxSecondsInOneDay) maxSecondsInOneDay = dayTotal;
    });

    const hours = totalSeconds / 3600;
    const dailyAvgHours = daysTracked > 0 ? hours / daysTracked : 0;
    const totalAppsUsed = allApps.size;

    const nightOwl = trackingData.hourlyUsage && (trackingData.hourlyUsage['2'] > 0 || trackingData.hourlyUsage['3'] > 0 || trackingData.hourlyUsage['4'] > 0);
    const earlyBird = trackingData.hourlyUsage && (trackingData.hourlyUsage['5'] > 0 || trackingData.hourlyUsage['6'] > 0 || trackingData.hourlyUsage['7'] > 0);

    const achievements = [
      { title: "First Blood", desc: "Tracked your first hour", unlocked: hours >= 1, icon: "Trophy", color: "text-yellow-400", border: "border-yellow-400/30" },
      { title: "Getting Started", desc: "Tracked 10 hours total", unlocked: hours >= 10, icon: "Star", color: "text-purple-400", border: "border-purple-400/30" },
      { title: "Dedicated", desc: "Tracked 50 hours total", unlocked: hours >= 50, icon: "Medal", color: "text-blue-400", border: "border-blue-400/30" },
      { title: "Century", desc: "Tracked 100 hours total", unlocked: hours >= 100, icon: "Zap", color: "text-[var(--theme-color)]", border: "border-[var(--theme-color)]/30" },
      { title: "Half-Day", desc: "Tracked 12 hours in a single day", unlocked: maxSecondsInOneDay >= 12 * 3600, icon: "Zap", color: "text-orange-400", border: "border-orange-400/30" },
      { title: "App Explorer", desc: "Used 10 different apps", unlocked: totalAppsUsed >= 10, icon: "Star", color: "text-pink-400", border: "border-pink-400/30" },
      { title: "Software Connoisseur", desc: "Used 25 different apps", unlocked: totalAppsUsed >= 25, icon: "Trophy", color: "text-fuchsia-400", border: "border-fuchsia-400/30" },
      { title: "Night Owl", desc: "Active between 2 AM and 5 AM", unlocked: !!nightOwl, icon: "Star", color: "text-indigo-400", border: "border-indigo-400/30" },
      { title: "Early Bird", desc: "Active between 5 AM and 8 AM", unlocked: !!earlyBird, icon: "Zap", color: "text-yellow-300", border: "border-yellow-300/30" },
      { title: "Consistent", desc: "Tracked for 7 days", unlocked: daysTracked >= 7, icon: "Shield", color: "text-emerald-400", border: "border-emerald-400/30" },
      { title: "Habit Builder", desc: "Tracked for 30 days", unlocked: daysTracked >= 30, icon: "Shield", color: "text-emerald-500", border: "border-emerald-500/30" },
      { title: "Grass Toucher", desc: "Average under 2 hours/day (min 3 days)", unlocked: daysTracked >= 3 && dailyAvgHours < 2, icon: "Shield", color: "text-green-400", border: "border-green-400/30" },
      { title: "Monk Mode", desc: "Average under 1 hour/day (min 3 days)", unlocked: daysTracked >= 3 && dailyAvgHours < 1, icon: "Shield", color: "text-green-300", border: "border-green-300/30" },
      { title: "Gamer", desc: "Tracked 24 hours total", unlocked: hours >= 24, icon: "Trophy", color: "text-red-400", border: "border-red-400/30" },
      { title: "Hardcore", desc: "Tracked 250 hours total", unlocked: hours >= 250, icon: "Zap", color: "text-red-500", border: "border-red-500/30" },
      { title: "No-Lifer", desc: "Tracked 500 hours total", unlocked: hours >= 500, icon: "Trophy", color: "text-red-600", border: "border-red-600/30" },
      { title: "Multitasker", desc: "Used 5 apps in one day", unlocked: Array.from(Object.values(trackingData.usage)).some(day => Object.keys(day).length >= 5), icon: "Star", color: "text-cyan-400", border: "border-cyan-400/30" },
      { title: "Focus Master", desc: "Used only 1 app for over 4 hours in a day", unlocked: Array.from(Object.values(trackingData.usage)).some(day => Object.keys(day).length === 1 && Object.values(day)[0] >= 4 * 3600), icon: "Shield", color: "text-teal-400", border: "border-teal-400/30" },
      { title: "Weekend Warrior", desc: "Tracked over 10 hours on a weekend", unlocked: false, icon: "Zap", color: "text-orange-500", border: "border-orange-500/30" }, // Hard to calculate without full history, leaving as placeholder logic
      { title: "One Year", desc: "Tracked for 365 days", unlocked: daysTracked >= 365, icon: "Trophy", color: "text-yellow-600", border: "border-yellow-600/30" }
    ];

    return achievements;
  });

  let isCompanionMode = false;

  ipcMain.on('toggle-companion-mode', () => {
    if (!mainWindow) return;
    
    isCompanionMode = !isCompanionMode;
    
    if (isCompanionMode) {
      trackingData.settings.normalBounds = mainWindow.getBounds();
      saveData();
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      }
      mainWindow.setAspectRatio(1);
      
      const targetBounds = trackingData.settings.companionBounds || { width: 250, height: 250, x: mainWindow.getBounds().x, y: mainWindow.getBounds().y };
      animateWindowBounds(targetBounds);
      
      mainWindow.setAlwaysOnTop(true);
      mainWindow.setResizable(true);
      mainWindow.setOpacity(trackingData.settings.companionOpacity || 1.0);
      mainWindow.webContents.send('companion-mode-changed', true);
    } else {
      trackingData.settings.companionBounds = mainWindow.getBounds();
      saveData();
      mainWindow.setAspectRatio(0);
      
      const targetBounds = trackingData.settings.normalBounds || { width: 1200, height: 800, x: mainWindow.getBounds().x, y: mainWindow.getBounds().y };
      animateWindowBounds(targetBounds);
      
      mainWindow.setAlwaysOnTop(false);
      mainWindow.setResizable(true);
      mainWindow.setOpacity(1.0);
      mainWindow.webContents.send('companion-mode-changed', false);
    }
  });

  ipcMain.handle('get-notes', () => {
    return trackingData.notes || [];
  });

  ipcMain.handle('save-notes', (event, notes) => {
    trackingData.notes = notes;
    saveData();
    return true;
  });

  ipcMain.handle('get-all-data', () => {
    return trackingData;
  });

  ipcMain.handle('overwrite-all-data', (event, cloudData) => {
    if (!cloudData) return false;
    isRecoveredState = false; // We have synced with cloud and restored, so we are no longer in a recovered/blank state
    trackingData = {
      settings: cloudData.settings || trackingData.settings,
      usage: cloudData.usage || {},
      hourlyUsage: cloudData.hourlyUsage || {},
      dailyHourlyUsage: cloudData.dailyHourlyUsage || {},
      notes: cloudData.notes || [],
      lastUpdated: cloudData.lastUpdated || Date.now()
    };
    fs.writeFileSync(dataPath, JSON.stringify(trackingData, null, 2));
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('usage-update');
    }
    return true;
  });

  ipcMain.handle('get-raw-usage', () => {
    return trackingData.usage;
  });

  ipcMain.handle('get-history', (event, type) => {
    const now = new Date();
    const history = [];

    if (type === 'day') {
      for (let i = 0; i < 30; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dateStr = getLocalISODate(d);
        
        let seconds = 0;
        const details = Array(24).fill(0).map((_, i) => ({ name: `${i}:00`, value: 0 }));
        
        if (trackingData.usage[dateStr]) {
          seconds = Object.values(trackingData.usage[dateStr]).reduce((a, b) => a + b, 0);
          
          let hasHourly = false;
          if (trackingData.dailyHourlyUsage && trackingData.dailyHourlyUsage[dateStr]) {
            for (let h = 0; h < 24; h++) {
              const val = trackingData.dailyHourlyUsage[dateStr][h.toString()];
              if (val !== undefined && val > 0) {
                details[h].value = val;
                hasHourly = true;
              }
            }
          }
          
          if (!hasHourly) {
            const avg = seconds / 24;
            details.forEach(d => d.value = avg); 
          }
        }

        history.push({
          id: i,
          label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
          seconds,
          details
        });
      }
    } else if (type === 'week') {
      for (let i = 0; i < 12; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - (i * 7));
        
        // Find the Sunday of this week
        const dayOfWeek = d.getDay();
        const daysSinceSunday = dayOfWeek;
        const sunday = new Date(d);
        sunday.setDate(d.getDate() - daysSinceSunday);
        
        const saturday = new Date(sunday);
        saturday.setDate(sunday.getDate() + 6);

        let seconds = 0;
        const details = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => ({ name: day, value: 0 }));

        for (let j = 0; j < 7; j++) {
          const currentDay = new Date(sunday);
          currentDay.setDate(sunday.getDate() + j);
          const dateStr = getLocalISODate(currentDay);
          
          if (trackingData.usage[dateStr]) {
            const dayTotal = Object.values(trackingData.usage[dateStr]).reduce((a, b) => a + b, 0);
            seconds += dayTotal;
            details[j].value = dayTotal;
          }
        }

        history.push({
          id: i,
          label: `${sunday.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${saturday.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
          seconds,
          details
        });
      }
    } else if (type === 'month') {
      for (let i = 0; i < 12; i++) {
        // Set to the 1st of the current month to avoid rollover issues (e.g., March 31 -> Feb 31 -> March 3)
        const d = new Date(now.getFullYear(), now.getMonth(), 1);
        d.setMonth(d.getMonth() - i);
        
        const year = d.getFullYear();
        const month = d.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        let seconds = 0;
        const details = Array(daysInMonth).fill(0).map((_, i) => ({ name: `${i+1}`, value: 0 }));

        for (let j = 1; j <= daysInMonth; j++) {
          const currentDay = new Date(year, month, j);
          const dateStr = getLocalISODate(currentDay);
          
          if (trackingData.usage[dateStr]) {
            const dayTotal = Object.values(trackingData.usage[dateStr]).reduce((a, b) => a + b, 0);
            seconds += dayTotal;
            details[j - 1].value = dayTotal;
          }
        }

        history.push({
          id: i,
          label: d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
          seconds,
          details
        });
      }
    }

    return history;
  });

  ipcMain.on('export-data', async () => {
    const { dialog } = require('electron');
    const { filePath } = await dialog.showSaveDialog({
      title: 'Export Tracking Data',
      defaultPath: `gaming-tracker-export-${new Date().toISOString().split('T')[0]}.csv`,
      filters: [{ name: 'CSV Files', extensions: ['csv'] }]
    });

    if (filePath) {
      try {
        let csvContent = "Date,App Name,Seconds Used\n";
        for (const [date, apps] of Object.entries(trackingData.usage)) {
          for (const [appName, seconds] of Object.entries(apps)) {
            csvContent += `${date},"${appName.replace(/"/g, '""')}",${seconds}\n`;
          }
        }
        fs.writeFileSync(filePath, csvContent);
      } catch (e) {
        console.error("Failed to export data:", e);
      }
    }
  });
}
