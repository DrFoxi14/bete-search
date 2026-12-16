'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {sequence}=require('./page-sequence')
const {stages}=require('./beam-stages')
assert.equal(new Set(sequence.map(t=>t.name)).size,sequence.length)
assert.deepEqual(sequence.slice(sequence.findIndex(t=>t.name===stages[0])).map(t=>t.name),stages)
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const read=fs.readFileSync
const sample=read('data/muscima-pp/images/'+pages[0]+'.png')
const root=path.resolve('data')+path.sep
const input=path.resolve('anonymous-test.png')
let reads=0
// In this process the only permitted dataset input is the anonymous PNG.
fs.readFileSync=function(file,...args){
	if(typeof file==='string'){
		if(path.resolve(file)===input){
			reads++
			return Buffer.from(sample)
		}
		assert(!path.resolve(file).startsWith(root),'Unexpected dataset read '+file)
	}
	return read.call(this,file,...args)
}
const {fromInk}=require('./page-ink')
const {processPage}=require('./page-engine')
const {decodeGray}=require('../tools/muscima/png')
assert.throws(()=>fromInk({width:1,height:1,v:Uint8Array.of(127)}),/binary ink/)
assert.throws(()=>fromInk({width:1,height:2,v:Uint8Array.of(255)}),/binary ink/)
const im=decodeGray(input),original=Buffer.from(im.v)
const run=()=>{
	const result=processPage(fromInk(im),im)
	assert.equal(result.conditional,true)
	assert.equal(result.reconstructed,false)
	assert.equal(result.graph.id,'page')
	assert(original.equals(im.v))
	return require('node:crypto').createHash('sha256').update(JSON.stringify(result)).digest('hex')
}
const digest=run()
assert.equal(run(),digest)
assert.equal(reads,1)
console.log({digest,reads})
