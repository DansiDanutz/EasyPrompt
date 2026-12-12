const $=id=>document.getElementById(id)
const stages=['compose','working','clarify','review','done']
let projects=[],sessions=[],folder='',revision=0,locked=false,timer
function show(stage){
  stages.forEach((s,i)=>{
    $(s).hidden=s!==stage
    document.querySelectorAll('nav div')[i]?.classList.toggle('active',s===stage)
  })
  $('drafts').hidden=!['clarify','review'].includes(stage)
  document.querySelector('main').scrollTop=0
}
function element(tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  return node
}
function report(err){$('error').textContent=err.message.replace(/^Error invoking remote method .*?: Error: /,'')}
async function task(button,fn){
  if(locked)return
  locked=true
  $('error').textContent=''
  $(button).disabled=$('reset').disabled=true
  try{await fn()}catch(err){report(err)}
  finally{locked=false;$(button).disabled=$('reset').disabled=false}
}
for(const name of ['Codex','Claude','Gemini']){
  const line=element('div',''),state=element('em','Idle')
  state.id=name
  line.append(element('i',name[0]),name,state)
  $('agents').append(line)
}
api.progress((name,state)=>{
  $(name).textContent=state
  if(state==='Combining')$('status').textContent=name+' is combining all three drafts…'
})
$('idea').oninput=()=>{
  $('count').textContent=$('idea').value.length.toLocaleString()+' / 8,000'
  $('start').disabled=!$('idea').value.trim()
}
$('reset').onclick=()=>{
  if(!$('idea').value||!$('done').hidden||confirm('Discard this prompt and start over?'))location.reload()
}
$('start').onclick=()=>task('start',async()=>{
  show('working')
  $('status').textContent='Waiting for all three drafts…'
  let d
  try{d=await api.develop($('idea').value)}catch(e){show('compose');throw e}
  $(d.editor).textContent='Editor'
  $('versions').replaceChildren()
  for(const p of d.proposals)$('versions').append(element('b',p.name),element('p',p.prompt))
  if(!d.questions.length)return review(d)
  $('questions').replaceChildren()
  for(const q of d.questions){
    const label=element('label',q)
    label.append(element('textarea',''))
    $('questions').append(label)
  }
  show('clarify')
})
$('finish').onclick=()=>task('finish',async()=>{
  $('finish').textContent='Finalizing…'
  try{await review(await api.finish([...document.querySelectorAll('#questions textarea')].map(t=>t.value)))}
  finally{$('finish').textContent='Finalize prompt →'}
})
function match(input,items){
  const norm=s=>' '+s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' '
  return items.filter(x=>x.title?.length>=3&&norm(input).includes(norm(x.title))).sort((a,b)=>b.title.length-a.title.length)[0]
}
async function review(d){
  show('review')
  $('editor').textContent='Combined by '+d.editor
  $('final').value=d.prompt
  $('mode').value=d.mode
  $('send').disabled=true
  $('project').replaceChildren(new Option('New project…',''))
  try{projects=await api.projects()}catch(e){report(e)}
  for(const p of projects)$('project').add(new Option(p.title,p.id))
  $('project').value=match(d.input,projects)?.id||match(d.project,projects)?.id||''
  await destination(d.input)
}
async function destination(input=''){
  const id=$('project').value,rev=++revision
  $('send').disabled=true
  $('choose').hidden=!!id
  folder=projects.find(p=>p.id===id)?.folder||''
  $('path').textContent=folder
  $('thread').replaceChildren(new Option('New session',''))
  sessions=[]
  if(id){
    try{
      const list=await api.threads(id)
      if(rev!==revision)return
      sessions=list
      for(const t of list)$('thread').add(new Option(t.title,t.threadId))
      $('thread').value=match(input,list)?.threadId||''
    }catch(e){report(e)}
  }
  await route()
}
async function route(){
  const rev=++revision
  const existing=sessions.find(t=>t.threadId===$('thread').value)
  $('send').disabled=true
  $('provider').disabled=$('model').disabled=!!existing
  $('reason').textContent='Selecting model…'
  try{
    const r=existing||await api.route({folder,prompt:$('final').value})
    if(rev!==revision)return
    $('provider').value=r.providerInstanceId||r.provider||''
    $('model').value=r.model||''
    $('reason').textContent=existing?'Existing session keeps its model and permissions.':'Suggested by t3-route · '+r.reason
  }catch(e){
    if(rev!==revision)return
    $('provider').value=$('model').value=''
    $('reason').textContent='Automatic routing unavailable. Enter a T3 provider and model.'
  }
  $('send').disabled=!folder
}
$('project').onchange=()=>destination()
$('thread').onchange=route
$('choose').onclick=async()=>{
  const selected=await api.folder()
  if(selected){folder=selected;$('path').textContent=folder;await route()}
}
$('final').oninput=()=>{
  $('copy').textContent='Copy prompt'
  $('send').disabled=true
  revision++
  clearTimeout(timer)
  timer=setTimeout(route,500)
}
$('copy').onclick=async()=>{await api.copy($('final').value);$('copy').textContent='Copied'}
$('send').onclick=()=>task('send',async()=>{
  const data={folder,newProject:!$('project').value}
  for(const id of ['thread','provider','model','mode','final'])data[id]=$(id).value.trim()
  if(!data.thread&&(!data.provider||!data.model))throw Error('Choose a provider and model.')
  if(!data.final)throw Error('Enter a final prompt.')
  const controls=document.querySelectorAll('#review input,#review select,#review textarea,#choose')
  const enabled=[...controls].filter(el=>!el.disabled)
  enabled.forEach(el=>el.disabled=true)
  try{
    const receipt=await api.send({...data,prompt:data.final})
    $('receipt').textContent=folder+' · '+receipt
    show('done')
  }finally{enabled.forEach(el=>el.disabled=false)}
})
show('compose')
