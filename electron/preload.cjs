// única ponte entre a página e o aplicativo: prender o mouse sem clique, quando é o líder da sala que começa a partida, e a tela cheia de Settings
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aplicativo', { prende: () => ipcRenderer.send('prende'), cheia: on => ipcRenderer.send('cheia', !!on) });
