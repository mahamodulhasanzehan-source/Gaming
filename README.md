# Gaming? - Screen Time Tracking App

This is a web-based prototype of the "Gaming?" Windows Screen Time Tracking App. It replicates the UI and features requested, built with React, Vite, and Tailwind CSS.

## Build Requirements

The project is structured to be built using standard Node.js tools:

1. `npm install`
2. `npm run build`
3. `npm run dev` (to run locally in the browser)

## Running as a Desktop App (Electron)

To convert this web prototype into a fully functional Windows desktop application, you can wrap it in Electron. Here are the steps:

1. **Install Electron:**
   ```bash
   npm install --save-dev electron concurrently wait-on
   ```

2. **Create `electron/main.js`:**
   Create a folder named `electron` and add a `main.js` file with the following content:
   ```javascript
   const { app, BrowserWindow } = require('electron');
   const path = require('path');

   function createWindow() {
     const win = new BrowserWindow({
       width: 1200,
       height: 800,
       webPreferences: {
         nodeIntegration: true,
         contextIsolation: false
       },
       // Optional: Make it frameless to match the custom UI
       // frame: false, 
     });

     // In development, load the Vite dev server
     // In production, load the built index.html
     const isDev = process.env.NODE_ENV === 'development';
     if (isDev) {
       win.loadURL('http://localhost:3000');
     } else {
       win.loadFile(path.join(__dirname, '../dist/index.html'));
     }
   }

   app.whenReady().then(createWindow);

   app.on('window-all-closed', () => {
     if (process.platform !== 'darwin') {
       app.quit();
     }
   });

   app.on('activate', () => {
     if (BrowserWindow.getAllWindows().length === 0) {
       createWindow();
     }
   });
   ```

3. **Update `package.json`:**
   Add a `main` entry and update your scripts:
   ```json
   {
     "main": "electron/main.js",
     "scripts": {
       "dev": "vite",
       "build": "vite build",
       "electron:start": "cross-env NODE_ENV=development electron .",
       "electron:dev": "concurrently -k \"npm run dev\" \"wait-on tcp:3000 && npm run electron:start\""
     }
   }
   ```

4. **System-Level Tracking (Windows):**
   To implement actual screen time tracking on Windows, you would use Node.js native modules within the Electron main process. Libraries like `active-win` can be used to detect the currently active window and track usage durations.

   ```bash
   npm install active-win
   ```
   
   You would then set up an IPC (Inter-Process Communication) bridge to send this data from the Electron main process to the React frontend.

## Features Implemented

* **App Identity:** "Gaming?" header with a clean, dark theme.
* **Time Summary Modules:** Current, Week, Month, and Total screen time cards.
* **Most Used Applications:** A ranked list of top games with visual sparklines.
* **Peak Usage Visualization:** A circular heatmap grid showing peak hours.
* **Achievement System:** Visual badges for milestones.
* **Navigation:** Settings, Reports, and Minimize buttons.
