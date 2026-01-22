import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('desktop', {
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url)
})
