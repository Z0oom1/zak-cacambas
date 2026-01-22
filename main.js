const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#F5F5F7',
    frame: false, // Remove a barra do Windows
    webPreferences: {
      nodeIntegration: true, // Habilita comandos internos
      contextIsolation: false // Simplifica a comunicação para este projeto
    }
  });

  mainWindow.loadFile('src/index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Controles da Janela (Minimizar, Maximizar, Fechar)
ipcMain.on('janela-controle', (event, acao) => {
  if (!mainWindow) return;
  switch (acao) {
    case 'minimizar': mainWindow.minimize(); break;
    case 'maximizar': mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize(); break;
    case 'fechar': mainWindow.close(); break;
  }
});
