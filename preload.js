const {contextBridge,ipcRenderer}=require('electron')
const api={}
for(const key of ['develop','finish','projects','threads','route','send','copy','folder'])api[key]=value=>ipcRenderer.invoke(key,value)
api.progress=fn=>ipcRenderer.on('progress',(_,name,state)=>fn(name,state))
contextBridge.exposeInMainWorld('api',api)
