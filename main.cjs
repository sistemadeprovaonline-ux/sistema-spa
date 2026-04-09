const { app, BrowserWindow, session, globalShortcut, ipcMain, dialog } = require('electron');
const path = require('path');
const { machineIdSync } = require('node-machine-id'); // 🟢 Biblioteca robusta de ID

app.commandLine.appendSwitch('unsafely-treat-insecure-origin-as-secure', 'file://');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');

let isQuitting = false; 

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    kiosk: true, 
    skipTaskbar: true, 
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');

  // 🛡️ BLINDAGEM AGRESSIVA PURA
  mainWindow.on('blur', () => {
    if (!isQuitting) mainWindow.focus();
  });

  mainWindow.on('minimize', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.restore();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) event.preventDefault();
  });

  // 🔑 ATALHO DE EMERGÊNCIA PARA DESLIGAR (Ctrl/Cmd + Shift + Q)
  globalShortcut.register('CommandOrControl+Shift+Q', () => {
    isQuitting = true; 
    app.quit();        
  });

  // 🎤 PERMISSÃO AUTOMÁTICA DE MICROFONE
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media') return callback(true);
    callback(false);
  });

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  } else {
    mainWindow.loadURL('http://localhost:5173'); 
  }
}

// =========================================================
// 🟢 COMUNICAÇÃO COM O REACT (IPC MAIN)
// =========================================================

// 1. Geração Segura das Informações da Máquina (Nome + MAC + ID)
ipcMain.on('get-machine-info', (event) => {
  try {
    const os = require('os');
    const id = machineIdSync();
    const hostname = os.hostname(); // Ex: LAB-PC-04
    
    let macAddress = "Desconhecido";
    const interfaces = os.networkInterfaces();
    
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (!iface.internal && iface.mac !== '00:00:00:00:00:00') {
          macAddress = iface.mac;
          break;
        }
      }
      if (macAddress !== "Desconhecido") break;
    }
    
    // Devolve o pacote completo!
    event.returnValue = { id, hostname, mac: macAddress }; 
  } catch (error) {
    console.error("Erro ao gerar Machine Info:", error);
    event.returnValue = { id: "FALHA", hostname: "Desconhecido", mac: "00:00:00" };
  }
});

// 2. Alertas Nativos do Windows/Mac (Evita travamento do sendSync)
ipcMain.on('mostrar-alerta', (event, msg) => {
  dialog.showMessageBoxSync({
    type: 'warning',
    title: 'Aviso do Sistema SPA',
    message: msg,
    buttons: ['OK']
  });
  event.returnValue = true; // Libera o React
});

// 3. Confirmações Nativas
ipcMain.on('mostrar-confirmacao', (event, msg) => {
  const response = dialog.showMessageBoxSync({
    type: 'question',
    title: 'Confirmação',
    message: msg,
    buttons: ['Cancelar', 'Confirmar'],
    defaultId: 1,
    cancelId: 0
  });
  event.returnValue = response === 1; // Retorna true se clicou em Confirmar
});

// 4. Fechar Aplicação por Botão
ipcMain.on('fechar-app', () => {
  isQuitting = true;
  app.quit();
});

// 2. Alertas Nativos do Windows/Mac (Evita travamento do sendSync)
ipcMain.on('mostrar-alerta', (event, msg) => {
  dialog.showMessageBoxSync({
    type: 'warning',
    title: 'Aviso do Sistema SPA',
    message: msg,
    buttons: ['OK']
  });
  event.returnValue = true; // Libera o React
});

// 3. Confirmações Nativas
ipcMain.on('mostrar-confirmacao', (event, msg) => {
  const response = dialog.showMessageBoxSync({
    type: 'question',
    title: 'Confirmação',
    message: msg,
    buttons: ['Cancelar', 'Confirmar'],
    defaultId: 1,
    cancelId: 0
  });
  event.returnValue = response === 1; // Retorna true se clicou em Confirmar
});

// 4. Fechar Aplicação por Botão
ipcMain.on('fechar-app', () => {
  isQuitting = true;
  app.quit();
});

// =========================================================
// 🚀 INICIALIZAÇÃO
// =========================================================
app.whenReady().then(createWindow);

app.on('will-quit', () => globalShortcut.unregisterAll());

app.on('window-all-closed', () => { 
  if (process.platform !== 'darwin') app.quit(); 
});