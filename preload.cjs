const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // 🟢 A ponte atualizada (Info em vez de Id)
  getMachineInfo: () => ipcRenderer.sendSync('get-machine-info'),
  
  fecharApp: () => ipcRenderer.send('fechar-app'),
  mostrarAlerta: (msg) => ipcRenderer.sendSync('mostrar-alerta', msg),
  mostrarConfirmacao: (msg) => ipcRenderer.sendSync('mostrar-confirmacao', msg)
});