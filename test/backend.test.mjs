import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {activate,parse,clean} from '../backend/index.mjs'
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
