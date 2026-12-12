// Run with electron smoke.cjs. All external commands are intercepted.
const {app,BrowserWindow}=require('electron')
const assert=require('node:assert/strict')
const calls=[]
let added=false
require('node:child_process').execFile=(bin,args,opts,cb)=>{
  calls.push([bin,...args])
  let response
  if(bin==='jev-start'||bin==='gemini'){
    response=args.some(a=>a.includes('Merge all three'))?{prompt:'combined',questions:['one','two','three','four']}:{prompt:'proposal'}
  }else if(bin.endsWith('sqlite3'))response=[{id:'p',title:'Sample',folder:'/sample'}]
  else if(bin==='t3-route')response={provider:'test',model:'test-model',reason:'test'}
  else if(args[0]==='project'){added=true;response={}}
  else if(args[1]==='list')response=[{threadId:'s',title:'Existing task',model:'existing',providerInstanceId:'test'}]
  else response={threadId:'receipt'}
  setImmediate(()=>cb(null,JSON.stringify(response),''))
  return {stdin:{on(){},end(){}}}
}
require('electron').dialog.showOpenDialog=async()=>({filePaths:['/new']})
app.on('browser-window-created',(_,win)=>{
  win.webContents.once('did-finish-load',async()=>{
    const js=code=>win.webContents.executeJavaScript(code)
    const wait=async condition=>{
      for(let i=0;i<100;i++){
        if(await js(condition))return
        await new Promise(resolve=>setTimeout(resolve,30))
      }
      throw Error(condition+' '+await js('document.body.innerText'))
    }
    try{
      for(const input of ['Sample Existing task','Sample','Brand new']){
        await js("show('compose'); $('idea').value="+JSON.stringify(input)+"; $('idea').oninput(); $('start').click()")
        await wait("!$('clarify').hidden && !$('finish').disabled")
        assert.equal(await js("document.querySelectorAll('#questions textarea').length"),3)
        await js("$('finish').click()")
        await wait("!$('review').hidden && !locked")
        if(input==='Brand new')await js("$('choose').click()")
        await wait("!$('send').disabled")
        await js("$('send').click()")
        await wait("!$('done').hidden")
        console.log(input,calls.at(-1))
        assert.equal(calls.at(-1)[2],input.includes('Existing')?'send':'start')
      }
      assert.ok(added)
      app.exit(0)
    }catch(err){console.error(err);app.exit(1)}
  })
})
require('./main')
