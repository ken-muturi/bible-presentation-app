import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  openVerseWindow: (verseData, screenNumber) => 
    ipcRenderer.invoke('open-verse-window', verseData, screenNumber),
  
  closeVerseWindow: (screenNumber) => 
    ipcRenderer.invoke('close-verse-window', screenNumber),
  
  getAvailableScreens: () => 
    ipcRenderer.invoke('get-available-screens'),
    
  isVerseDisplayOpen: (screenNumber) => 
    ipcRenderer.invoke('is-verse-display-open', screenNumber),
    
  toggleVerseDisplay: (screenNumber) => 
    ipcRenderer.invoke('toggle-verse-display', screenNumber),
    
  openWelcomeDisplay: (screenNumber) => 
    ipcRenderer.invoke('open-welcome-display', screenNumber),
});
