const test=require('node:test')
const assert=require('node:assert/strict')
const {names,develop,combine,delivery}=require('./engine')
for(const [i,name] of names.entries())test(name+' can aggregate every proposal and finalize once',async()=>{
  const calls=[]
  const ask=async(n,msg)=>{
    calls.push(n)
    if(calls.length<=3)return JSON.stringify({prompt:n+' draft'})
    for(const source of names)assert.ok(msg.includes(source+' draft'))
    return JSON.stringify({prompt:'combined',questions:['A','A','B','C','D'],mode:'swarm'})
  }
  const d=await develop('request',ask,undefined,()=>i)
  assert.deepEqual(d.questions,['A','B','C'])
  assert.equal(d.mode,'swarm')
  const result=await combine(d,ask,[{question:'A',answer:'yes'}])
  assert.deepEqual(result.questions,[])
  assert.deepEqual(calls,[...names,name,name])
})
test('one failure prevents aggregation',async()=>{
  let count=0
  await assert.rejects(develop('request',async name=>{
    count++
    return name==='Claude'?'invalid':'{"prompt":"ok"}'
  }),/Claude/)
  assert.equal(count,3)
})
test('no clarification needed',async()=>{
  assert.deepEqual((await develop('request',async()=>'{"prompt":"ok"}')).questions,[])
})
test('delivery uses stdin and respects existing session model',()=>{
  const data={folder:'/my project',provider:'foo',model:'bar',mode:'swarm',prompt:'hello $(example)'}
  const cmd=delivery(data)
  assert.deepEqual(cmd.args,['thread','start',data.folder,'-','--provider','foo','--model','bar','--json'])
  assert.match(cmd.input,/delegate_task/)
  assert.deepEqual(delivery({...data,thread:'abc'}).args,['thread','send','abc','-','--json'])
})
