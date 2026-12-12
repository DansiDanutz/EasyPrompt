const {app,BrowserWindow,ipcMain,dialog,clipboard}=require('electron')
const {execFile}=require('node:child_process')
const path=require('node:path'),os=require('node:os'),fs=require('node:fs')
const {names,develop,combine,delivery}=require('./engine')
const home=os.homedir()
process.env.PATH=[home+'/.local/bin',home+'/.npm-global/bin','/opt/homebrew/bin','/usr/local/bin',process.env.PATH].join(':')
const db=path.join(process.env.T3CODE_HOME||home+'/.t3','userdata/statev2.sqlite')
function run(bin,args,input='',timeout=30000,cwd=home){
  return new Promise((resolve,reject)=>{
    const child=execFile(bin,args,{cwd,timeout,maxBuffer:8*1024*1024},(err,out,stderr)=>{
      if(err) return reject(Error(err.killed?bin+' timed out':err.code==='ENOENT'?bin+' is missing':stderr.trim().slice(-350)||bin+' failed'))
      resolve(out.trim())
    })
    child.stdin.on('error',()=>{})
    child.stdin.end(input)
  })
}
async function ask(name,message){
  if(Buffer.byteLength(message)>110000) throw Error('Please shorten the request.')
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'easy-prompt-'))
  try{
    if(name==='Gemini') return await run('gemini',['--approval-mode','plan','-o','text','-p',message],'',240000,cwd)
    const flags=name==='Claude'?['-p','--tools','','--no-session-persistence']:['exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only']
    return await run('jev-start',[name.toLowerCase(),message,'--',...flags],'',240000,cwd)
  }finally{try{fs.rmdirSync(cwd)}catch{}}
}
const projects=async()=>JSON.parse(await run('/usr/bin/sqlite3',['-readonly','-json',db,'SELECT title,workspace_root AS folder,project_id AS id FROM projection_projects WHERE deleted_at IS NULL AND archived_at IS NULL ORDER BY updated_at DESC'])||'[]')
const threads=async id=>JSON.parse(await run('t3',['thread','list','--project',id,'--json']))
let draft,chosen,busy=false
const actions={
  projects,threads,
  async folder(){
    const r=await dialog.showOpenDialog({properties:['openDirectory','createDirectory']})
    return chosen=r.filePaths[0]
  },
  async develop(input,event){
    draft=await develop(input,ask,(name,state)=>event.sender.send('progress',name,state))
    return draft
  },
  async finish(values){
    const answers=draft.questions.map((question,i)=>({question,answer:values[i]}))
    return draft=await combine(draft,ask,answers)
  },
  async route({folder,prompt}){
    if(!prompt.trim())throw Error('Empty prompt')
    return JSON.parse(await run('t3-route',[folder||home,prompt,'--dry-run']))
  },
  copy(text){clipboard.writeText(text)},
  async send(data){
    const cmd=delivery(data)
    if(data.newProject){
      if(!chosen||chosen!==data.folder||data.thread)throw Error('Choose a project folder first.')
      if(!(await projects()).some(p=>p.folder===chosen))await run('t3',['project','add',chosen])
    }else{
      const project=(await projects()).find(p=>p.folder===data.folder)
      if(!project)throw Error('Project unavailable.')
      if(data.thread&&!(await threads(project.id)).some(t=>t.threadId===data.thread))throw Error('Session unavailable.')
    }
    const result=await run('t3',cmd.args,cmd.input)
    try{const r=JSON.parse(result);return r.threadId||data.thread||result.slice(0,120)}catch{return result.slice(0,120)}
  }
}
for(const [key,fn] of Object.entries(actions))ipcMain.handle(key,async(e,arg)=>{
  const lock=['develop','finish','send'].includes(key)
  if(lock&&busy)throw Error('Already working')
  if(lock)busy=true
  try{return await fn(arg,e)}finally{if(lock)busy=false}
})
app.whenReady().then(async()=>{
  const win=new BrowserWindow({width:1060,height:780,minWidth:840,minHeight:650,titleBarStyle:'hiddenInset',backgroundColor:'#faf9f6',webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  await win.loadFile('index.html')
})
app.on('window-all-closed',()=>app.quit())
