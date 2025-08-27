import { app, BrowserWindow, Menu, screen, ipcMain } from "electron";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDev = process.env.NODE_ENV === "development";

let mainWindow;
let nextServer;
let verseWindows = new Map(); // Store verse display windows

async function startNextServer() {
  return new Promise((resolve, reject) => {
    if (isDev) {
      // In development, assume Next.js is already running or will be started separately
      resolve("http://localhost:3000");
      return;
    }

    // In production, start the standalone Next.js server
    const serverPath = path.join(__dirname, "../.next/standalone/server.js");
    console.log("Starting Next.js server from:", serverPath);

    nextServer = spawn("node", [serverPath], {
      cwd: path.join(__dirname, ".."),
      stdio: "pipe",
      env: {
        ...process.env,
        PORT: "3000",
        HOSTNAME: "localhost",
      },
    });

    nextServer.stdout.on("data", (data) => {
      const output = data.toString();
      console.log(`Next.js: ${output}`);
      if (
        output.includes("ready") ||
        output.includes("started server") ||
        output.includes("listening")
      ) {
        resolve("http://localhost:3000");
      }
    });

    nextServer.stderr.on("data", (data) => {
      console.error(`Next.js error: ${data}`);
    });

    nextServer.on("error", (error) => {
      console.error("Failed to start Next.js server:", error);
      reject(error);
    });

    // Fallback timeout
    setTimeout(() => {
      console.log("Timeout reached, assuming server is ready");
      resolve("http://localhost:3000");
    }, 5000);
  });
}

async function createWindow() {
  // Start Next.js server first in production
  let startUrl;
  if (isDev) {
    startUrl = process.env.NEXT_DEV_URL || "http://localhost:3000";
  } else {
    try {
      startUrl = await startNextServer();
      console.log("Next.js server ready at:", startUrl);
    } catch (error) {
      console.error("Failed to start Next.js server:", error);
      startUrl = "http://localhost:3000"; // fallback
    }
  }

  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      webSecurity: true,
      preload: path.join(__dirname, "preload.js"),
    },
    icon: path.join(__dirname, "../public/favicon.ico"),
    show: false, // Don't show until ready-to-show
    titleBarStyle: "default",
  });

  // Load the app
  mainWindow.loadURL(startUrl);

  // Show window when ready to prevent visual flash
  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  // Open DevTools in development
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  // Handle window closed
  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Create application menu
  createMenu();
}

// Create verse display window on specified screen
function createVerseWindow(verseData, screenNumber = 2) {
  const displays = screen.getAllDisplays();
  const targetDisplay =
    displays[Math.min(screenNumber - 1, displays.length - 1)] || displays[0];

  // Check if verse window already exists for this screen
  const existingWindow = verseWindows.get(screenNumber);
  if (existingWindow && !existingWindow.isDestroyed()) {
    // Update existing window with new verse content
    updateVerseWindow(existingWindow, verseData);
    existingWindow.focus();
    return existingWindow;
  }

  const verseWindow = new BrowserWindow({
    x: targetDisplay.bounds.x,
    y: targetDisplay.bounds.y,
    width: targetDisplay.bounds.width,
    height: targetDisplay.bounds.height,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      webSecurity: true,
    },
    frame: false, // No window frame for fullscreen experience
    alwaysOnTop: false,
    fullscreen: true,
    kiosk: false, // Set to true for kiosk mode (locks fullscreen)
    autoHideMenuBar: true,
    titleBarStyle: "hidden",
    show: false, // Don't show until ready
    title: `Bible Verse Display`,
    icon: path.join(__dirname, "../public/favicon.ico"),
    skipTaskbar: false,
    resizable: false,
    maximizable: false,
    minimizable: true,
    simpleFullscreen: false, // Use native fullscreen on macOS
    fullscreenWindowTitle: true,
  });

  // Store the window reference
  verseWindows.set(screenNumber, verseWindow);

  // Load initial verse content
  updateVerseWindow(verseWindow, verseData);

  // Show window after content is loaded and ensure fullscreen
  verseWindow.once("ready-to-show", () => {
    console.log("Verse window ready to show, attempting fullscreen...");
    verseWindow.show();

    // Force fullscreen mode after window is shown
    setTimeout(() => {
      console.log("Setting fullscreen mode...");
      verseWindow.setFullScreen(true);
      verseWindow.setMenuBarVisibility(false);
      verseWindow.focus();

      // Double-check fullscreen mode
      setTimeout(() => {
        const isFullscreen = verseWindow.isFullScreen();
        console.log("Fullscreen status:", isFullscreen);

        if (!isFullscreen) {
          console.log("Not fullscreen, trying alternative methods...");
          verseWindow.maximize();
          verseWindow.setFullScreen(true);

          // Try kiosk mode as last resort
          if (!verseWindow.isFullScreen()) {
            console.log("Trying kiosk mode...");
            verseWindow.setKiosk(true);
          }
        }
      }, 200);
    }, 100);
  }); // Clean up when window is closed
  verseWindow.on("closed", () => {
    verseWindows.delete(screenNumber);
  });

  // Add escape key handler to exit fullscreen
  verseWindow.webContents.on("before-input-event", (event, input) => {
    if (input.key === "Escape") {
      verseWindow.close();
    }
  });

  return verseWindow;
}

// Update existing verse window with new content
function updateVerseWindow(verseWindow, verseData) {
  // Check if this is a particle display request
  if (verseData.verse.Scripture === "PARTICLES") {
    createParticleDisplay(verseWindow);
    return;
  }

  // Check if this is a welcome display request
  if (
    verseData.verse.Scripture === "WELCOME" ||
    verseData.translation === "Welcome Message"
  ) {
    createWelcomeDisplay(verseWindow, verseData.verse.Scripture);
    return;
  }

  // Create the HTML content for the verse display
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Bible Verse Display</title>
      <meta charset="utf-8">
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
          margin: 0;
          padding: 0;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          width: 100vw;
          height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          overflow: hidden;
          position: fixed;
          top: 0;
          left: 0;
        }
        .verse-container {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          border-radius: 30px;
          padding: 5vh 4vw;
          text-align: center;
          box-shadow: 0 30px 60px rgba(0,0,0,0.2);
          border: 2px solid rgba(255, 255, 255, 0.2);
          max-width: 85vw;
          max-height: 85vh;
          width: 100%;
          transition: all 0.5s ease;
          overflow-y: auto;
        }
        .reference {
          font-size: clamp(36px, 6vw, 72px);
          font-weight: 800;
          margin-bottom: 3vh;
          color: #ffd700;
          text-shadow: 0 4px 8px rgba(0,0,0,0.3);
          letter-spacing: 2px;
        }
        .scripture {
          font-size: clamp(24px, 4vw, 48px);
          line-height: 1.6;
          margin-bottom: 3vh;
          text-shadow: 0 2px 4px rgba(0,0,0,0.3);
          font-weight: 300;
          max-width: 80%;
          margin-left: auto;
          margin-right: auto;
        }
        .translation {
          font-size: clamp(16px, 2vw, 32px);
          opacity: 0.9;
          font-weight: 700;
          letter-spacing: 3px;
          color: #ffd700;
          text-transform: uppercase;
        }
        .instructions {
          position: absolute;
          bottom: 30px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 16px;
          opacity: 0.7;
          color: rgba(255, 255, 255, 0.8);
          text-align: center;
        }
        .close-hint {
          position: absolute;
          top: 30px;
          right: 30px;
          font-size: 18px;
          opacity: 0.6;
          color: rgba(255, 255, 255, 0.8);
          background: rgba(0, 0, 0, 0.2);
          padding: 10px 20px;
          border-radius: 25px;
          border: 1px solid rgba(255, 255, 255, 0.2);
        }
      </style>
    </head>
    <body>
      <div class="close-hint">Press ESC to close</div>
      <div class="verse-container">
        <div class="reference">
          ${verseData.verse.bookName} ${verseData.verse.Chapter}:${
    verseData.verse.Verse
  }
        </div>
        <div class="scripture">
          ${verseData.verse.Scripture.replace(/<[^>]*>/g, "")}
        </div>
        <div class="translation">
          ${verseData.translation}
        </div>
      </div>
      <div class="instructions">
        Click on any verse in the main app to update this display
      </div>
    </body>
    </html>
  `;

  verseWindow.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`
  );
}

// Create particle display for the window
function createParticleDisplay(verseWindow) {
  const particleHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Bible Verse Display - Ready</title>
      <meta charset="utf-8">
      <script src="https://cdn.jsdelivr.net/npm/particles.js@2.0.0/particles.min.js"></script>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
          margin: 0;
          padding: 0;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          width: 100vw;
          height: 100vh;
          color: white;
          overflow: hidden;
          position: fixed;
          top: 0;
          left: 0;
        }
        
        #particles-js {
          position: absolute;
          width: 100%;
          height: 100%;
          background: transparent;
        }
        
        .ready-message {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          border-radius: 30px;
          padding: 5vh 4vw;
          text-align: center;
          box-shadow: 0 30px 60px rgba(0,0,0,0.2);
          border: 2px solid rgba(255, 255, 255, 0.2);
          max-width: 85vw;
          max-height: 85vh;
          width: auto;
          transition: all 0.5s ease;
          animation: pulse 4s ease-in-out infinite;
          z-index: 10;
        }
        
        @keyframes pulse {
          0%, 100% { transform: translate(-50%, -50%) scale(1); }
          50% { transform: translate(-50%, -50%) scale(1.05); }
        }
        
        .ready-title {
          font-size: clamp(36px, 6vw, 72px);
          font-weight: 800;
          margin-bottom: 3vh;
          color: #ffd700;
          text-shadow: 0 4px 8px rgba(0,0,0,0.3);
          letter-spacing: 2px;
        }
        
        .ready-subtitle {
          font-size: clamp(24px, 4vw, 48px);
          line-height: 1.6;
          margin-bottom: 3vh;
          text-shadow: 0 2px 4px rgba(0,0,0,0.3);
          font-weight: 300;
          opacity: 0.9;
        }
        
        .close-hint {
          position: absolute;
          top: 30px;
          right: 30px;
          font-size: 18px;
          opacity: 0.6;
          color: rgba(255, 255, 255, 0.8);
          background: rgba(0, 0, 0, 0.2);
          padding: 10px 20px;
          border-radius: 25px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          cursor: pointer;
          z-index: 20;
        }
        
        .close-hint:hover {
          opacity: 0.9;
          background: rgba(255, 255, 255, 0.1);
        }
      </style>
    </head>
    <body>
      <div id="particles-js"></div>
      <div class="close-hint" onclick="closeDisplay()">Press ESC to close</div>
      <div class="ready-message">
        <div class="ready-title">Ready for Verse Display</div>
        <div class="ready-subtitle">Click any verse in the main app to display here</div>
      </div>
      
      <script>
        // Initialize particles.js
        particlesJS("particles-js", {
          "particles": {
            "number": {
              "value": 120,
              "density": {
                "enable": true,
                "value_area": 800
              }
            },
            "color": {
              "value": "#ffffff"
            },
            "shape": {
              "type": "circle",
              "stroke": {
                "width": 0,
                "color": "#000000"
              },
              "polygon": {
                "nb_sides": 5
              }
            },
            "opacity": {
              "value": 0.3,
              "random": true,
              "anim": {
                "enable": true,
                "speed": 1,
                "opacity_min": 0.1,
                "sync": false
              }
            },
            "size": {
              "value": 5,
              "random": true,
              "anim": {
                "enable": true,
                "speed": 2,
                "size_min": 0.1,
                "sync": false
              }
            },
            "line_linked": {
              "enable": true,
              "distance": 150,
              "color": "#ffffff",
              "opacity": 0.2,
              "width": 1
            },
            "move": {
              "enable": true,
              "speed": 2,
              "direction": "none",
              "random": false,
              "straight": false,
              "out_mode": "out",
              "bounce": false,
              "attract": {
                "enable": false,
                "rotateX": 600,
                "rotateY": 1200
              }
            }
          },
          "interactivity": {
            "detect_on": "canvas",
            "events": {
              "onhover": {
                "enable": true,
                "mode": "repulse"
              },
              "onclick": {
                "enable": true,
                "mode": "push"
              },
              "resize": true
            },
            "modes": {
              "grab": {
                "distance": 400,
                "line_linked": {
                  "opacity": 1
                }
              },
              "bubble": {
                "distance": 400,
                "size": 40,
                "duration": 2,
                "opacity": 8,
                "speed": 3
              },
              "repulse": {
                "distance": 200,
                "duration": 0.4
              },
              "push": {
                "particles_nb": 4
              },
              "remove": {
                "particles_nb": 2
              }
            }
          },
          "retina_detect": true
        });
        
        // Handle keyboard shortcuts
        document.addEventListener('keydown', function(e) {
          if (e.key === 'Escape' || e.key === 'F11') {
            closeDisplay();
          }
        });
        
        // Close function that works in Electron
        function closeDisplay() {
          if (typeof window !== 'undefined' && window.close) {
            window.close();
          } else if (typeof require !== 'undefined') {
            const { remote } = require('electron');
            if (remote && remote.getCurrentWindow) {
              remote.getCurrentWindow().close();
            }
          }
        }
        
        // Auto-focus the window for keyboard events
        window.focus();
      </script>
    </body>
    </html>
  `;

  verseWindow.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(particleHTML)}`
  );
}

function createWelcomeDisplay(
  verseWindow,
  message = "Welcome to Our Church Service"
) {
  // Split the message into title and subtitle for better display
  const sentences = message.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const welcomeTitle = sentences[0]?.trim() || "Welcome";
  const welcomeSubtitle =
    sentences.slice(1).join(". ").trim() || "To Our Church Service";
  const welcomeHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Welcome Display</title>
      <meta charset="utf-8">
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap');
        
        body {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          margin: 0;
          padding: 0;
          background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%);
          width: 100vw;
          height: 100vh;
          overflow: hidden;
          position: fixed;
          top: 0;
          left: 0;
          color: white;
        }
        
        .welcome-container {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100vh;
          text-align: center;
          z-index: 10;
          position: relative;
        }
        
        .welcome-content {
          animation: fadeInUp 2s ease-out;
        }
        
        .welcome-title {
          font-size: clamp(48px, 8vw, 120px);
          font-weight: 700;
          margin-bottom: 2vh;
          text-shadow: 0 4px 8px rgba(0,0,0,0.3);
          background: linear-gradient(45deg, #fff, #e3f2fd);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        
        .welcome-subtitle {
          font-size: clamp(24px, 4vw, 48px);
          line-height: 1.6;
          font-weight: 300;
          opacity: 0.9;
          text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        
        .close-hint {
          position: absolute;
          top: 30px;
          right: 30px;
          font-size: 18px;
          opacity: 0.6;
          color: rgba(255, 255, 255, 0.8);
          background: rgba(0, 0, 0, 0.2);
          padding: 10px 20px;
          border-radius: 25px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          cursor: pointer;
          z-index: 20;
        }
        
        .close-hint:hover {
          opacity: 0.9;
          background: rgba(255, 255, 255, 0.1);
        }
        
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(60px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        /* Particle background */
        .particles {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          z-index: 1;
        }
        
        .particle {
          position: absolute;
          width: 4px;
          height: 4px;
          background: rgba(255, 255, 255, 0.3);
          border-radius: 50%;
          animation: float 6s infinite linear;
        }
        
        @keyframes float {
          0% {
            transform: translateY(100vh) translateX(-10px);
            opacity: 0;
          }
          10% {
            opacity: 1;
          }
          90% {
            opacity: 1;
          }
          100% {
            transform: translateY(-100px) translateX(10px);
            opacity: 0;
          }
        }
      </style>
    </head>
    <body>
      <div class="particles" id="particles"></div>
      <div class="close-hint" onclick="closeDisplay()">Press ESC to close</div>
      <div class="welcome-container">
        <div class="welcome-content">
          <div class="welcome-title">${welcomeTitle}</div>
          <div class="welcome-subtitle">${welcomeSubtitle}</div>
        </div>
      </div>
      
      <script>
        // Create floating particles
        function createParticle() {
          const particle = document.createElement('div');
          particle.className = 'particle';
          particle.style.left = Math.random() * 100 + 'vw';
          particle.style.animationDelay = Math.random() * 6 + 's';
          particle.style.animationDuration = (Math.random() * 3 + 4) + 's';
          document.getElementById('particles').appendChild(particle);
          
          // Remove particle after animation
          setTimeout(() => {
            particle.remove();
          }, 8000);
        }
        
        // Create particles continuously
        setInterval(createParticle, 200);
        
        // Handle keyboard shortcuts
        document.addEventListener('keydown', function(e) {
          if (e.key === 'Escape' || e.key === 'F11') {
            closeDisplay();
          }
        });
        
        // Close function that works in Electron
        function closeDisplay() {
          if (typeof window !== 'undefined' && window.close) {
            window.close();
          } else if (typeof require !== 'undefined') {
            const { remote } = require('electron');
            if (remote && remote.getCurrentWindow) {
              remote.getCurrentWindow().close();
            }
          }
        }
        
        // Auto-focus the window for keyboard events
        window.focus();
      </script>
    </body>
    </html>
  `;

  verseWindow.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(welcomeHTML)}`
  );
}

// IPC handlers for verse window management
ipcMain.handle("open-verse-window", (event, verseData, screenNumber = 2) => {
  return createVerseWindow(verseData, screenNumber);
});

ipcMain.handle("close-verse-window", (event, screenNumber = 2) => {
  const verseWindow = verseWindows.get(screenNumber);
  if (verseWindow && !verseWindow.isDestroyed()) {
    verseWindow.close();
    verseWindows.delete(screenNumber);
  }
});

ipcMain.handle("get-available-screens", () => {
  return screen.getAllDisplays().length;
});

ipcMain.handle("is-verse-display-open", (event, screenNumber = 2) => {
  const verseWindow = verseWindows.get(screenNumber);
  return verseWindow && !verseWindow.isDestroyed();
});

ipcMain.handle("toggle-verse-display", (event, screenNumber = 2) => {
  const verseWindow = verseWindows.get(screenNumber);
  if (verseWindow && !verseWindow.isDestroyed()) {
    // Close if open
    verseWindow.close();
    verseWindows.delete(screenNumber);
    return false; // closed
  } else {
    // Open with particle display if closed
    const particleData = {
      verse: {
        Scripture: "PARTICLES",
        bookName: "",
        Chapter: 0,
        Verse: 0,
      },
      translation: "",
    };
    createVerseWindow(particleData, screenNumber);
    return true; // opened
  }
});

ipcMain.handle("open-welcome-display", (event, screenNumber = 2) => {
  const welcomeData = {
    verse: {
      Scripture: "WELCOME",
      bookName: "",
      Chapter: 0,
      Verse: 0,
    },
    translation: "",
  };
  return createVerseWindow(welcomeData, screenNumber);
});

function createMenu() {
  const template = [
    {
      label: "File",
      submenu: [
        {
          label: "Quit",
          accelerator: process.platform === "darwin" ? "Cmd+Q" : "Ctrl+Q",
          click: () => {
            app.quit();
          },
        },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectall" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Window",
      submenu: [{ role: "minimize" }, { role: "close" }],
    },
  ];

  // macOS specific menu adjustments
  if (process.platform === "darwin") {
    template.unshift({
      label: app.getName(),
      submenu: [
        { role: "about" },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    });

    // Window menu
    template[4].submenu = [
      { role: "close" },
      { role: "minimize" },
      { role: "zoom" },
      { type: "separator" },
      { role: "front" },
    ];
  }

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// App event handlers
app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  // Stop Next.js server when quitting
  if (nextServer) {
    nextServer.kill();
  }

  // On macOS, keep app running even when all windows are closed
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  // Stop Next.js server before quitting
  if (nextServer) {
    nextServer.kill();
  }
});

app.on("activate", () => {
  // On macOS, re-create window when dock icon is clicked
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Security: Prevent new window creation
app.on("web-contents-created", (event, contents) => {
  contents.on("new-window", (navigationEvent) => {
    navigationEvent.preventDefault();
  });
});
