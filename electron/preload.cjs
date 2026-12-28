// única ponte entre a página e o aplicativo: prender o mouse sem clique, quando é o líder da sala que começa a partida
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aplicativo', { prende: () => ipcRenderer.send('prende') });
