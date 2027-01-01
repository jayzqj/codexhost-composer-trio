import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {activate,parse,clean,route} from '../backend/index.mjs'
test('no output length cap, duplicate rejection and common redaction',()=>{
  const long='示例'.repeat(1000)
  assert.equal(parse(JSON.stringify({suggestions:[long]}),[],1)[0],long)
  assert.throws(()=>parse('{"suggestions":["a","a!"]}',[],2))
  assert(!clean('token=exampleValue').includes('exampleValue'))
})
test('templates survive restart and clearing statistics preserves them',async()=>{
  const dataDir=await mkdtemp(join(tmpdir(),'trio-'))
  const methods={}
  function start(){activate({dataDir,handle:(k,v)=>methods[k]=v})}
  start()
  const id='user-test'
  await methods.modify({op:'save',id,name:'审核',text:'简短',use:true})
  await Promise.all(['设计','实现'].map(tag=>methods.modify({op:'learn',tags:[tag]})))
  start()
  const saved=await methods.library()
  assert.equal(saved.selected,id)
  assert.equal(saved.stats['设计'],1)
  assert.equal(saved.stats['实现'],1)
  assert.equal((await methods.modify({op:'reset'})).templates.length,1)
  assert.equal((await methods.modify({op:'delete',id})).selected,'general')
  const {job}=methods.generate({count:22})
  let result
  do{await new Promise(r=>setImmediate(r));result=methods.poll({job})}while(result.pending)
  assert(result.error)
  assert.match(methods.poll({job}).error,/过期/)
})

test('routes keep bases paired with their own credentials',()=>{
  const cfg='model_provider = "work"\n[model_providers.work]\nbase_url="https://example.org/api/v1"\nenv_key="WORK_KEY"'
  assert.deepEqual(route(cfg,{WORK_KEY:'example'}),{url:'https://example.org/api/v1/responses',key:'example'})
  assert.equal(route(cfg,{OPENAI_API_KEY:'other'}),null)
  assert.equal(route('',{NEXT_LINE_BASE_URL:'http://example.org',NEXT_LINE_API_KEY:'example'}),null)
  assert.equal(route('',{NEXT_LINE_BASE_URL:'http://localhost:1234/v1',NEXT_LINE_API_KEY:'example'}).url,'http://localhost:1234/v1/responses')
})
test('removing a built-in persists the fallback and supports restoring the list',async()=>{
  const dataDir=await mkdtemp(join(tmpdir(),'trio-'))
  const m={}
  activate({dataDir,handle:(k,v)=>m[k]=v})
  const result=await m.modify({op:'removeBuiltin',id:'general',fallback:'dev'})
  assert.equal(result.selected,'dev')
  assert.deepEqual((await m.library()).removed,['general'])
  assert.deepEqual((await m.modify({op:'restore'})).removed,[])
})
