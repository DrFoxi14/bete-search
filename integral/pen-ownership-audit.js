'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {select}=require('./pen-ownership')
const read=(dir,file)=>JSON.parse(fs.readFileSync('data/int-results/'+dir+'/'+file+'.json','utf8'))
const before=read('pen-motifs','audit'),after=read('pen-ownership','audit')
assert.deepEqual(before.coverage,after.coverage)
assert.deepEqual(Object.keys(after.coverage),pages)
const reasons={}
for(const page of pages){
	const raw=read('pen-motifs',page),next=read('pen-ownership',page)
	const {res,relations}=read('integral-ledger-fragments',page)
	const {readings,...selected}=next
	const removed={note:new Set(),pair:new Set(),flag:new Set()}
	for(const t of next.alternate){
		const k=Object.keys(removed).find(k=>t[k]!==undefined)
		assert(k&&!removed[k].has(t[k]))
		removed[k].add(t[k])
		reasons[t.reason]=(reasons[t.reason]||0)+1
	}
	const kept=raw.notes.map((_,i)=>i).filter(i=>!removed.note.has(i))
	assert.deepEqual(kept.map(i=>raw.notes[i]),next.notes)
	assert.deepEqual(next.pairs.map(t=>({...t,notes:t.notes.map(i=>kept[i])})),raw.pairs.filter((_,i)=>!removed.pair.has(i)))
	assert.deepEqual(next.flags.map(t=>({...t,note:kept[t.note]})),raw.flags.filter((_,i)=>!removed.flag.has(i)))
	assert(readings.every(t=>t.duration===null&&t.conditional))
	for(const e of res.graph.edges){
		e.points.reverse()
		;[e.a,e.b]=[e.b,e.a]
	}
	for(const l of res.lines)l.points.reverse()
	assert.deepEqual(select(res,relations.staves,raw),selected)
}
console.log(reasons)
