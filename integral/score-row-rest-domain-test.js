'use strict'
const assert=require('node:assert/strict')
const {requests}=require('./score-row-rest-domain')
const {resolve}=require('./score-system')
const mark={staff:0,bars:[0,1]},model={unit:'16'}
const side=(staff,ticks,pick=0)=>({staff,ids:[0],options:[{ticks,picks:[pick],voices:[[0]]}]})
function test(sides,marks=[mark]){
	const v={sides,systems:[{bars:mark.bars,sides:sides.map((_,i)=>i)}]}
	const before=structuredClone(v)
	const result=requests(model,v,marks)
	assert.deepEqual(v,before)
	return result[0]
}
const local=side(0,'32'),peer=side(1,'64')
assert(test([local,peer]).proposed)
assert(test([local,side(1,'96')]).proposed)
assert(!test([local,side(1,'48')]).proposed)
assert(!test([local,peer,side(2,'64',1)]).proposed)
assert(!test([local,peer,side(2,'96')]).proposed)
assert(!test([local,peer],[mark,{...mark,mass:1}]).proposed)
assert(!test([local]).proposed)
assert(!test([{...local,options:[...local.options,...peer.options]},peer]).proposed)
assert(!test([local,{...peer,options:[{...peer.options[0],voices:[[0],[1]]}]}]).proposed)
const relations={frame:{d:[1,0]},heads:[],stems:[],beams:[],staves:[{id:0}],signals:[],barlines:[],
	symbols:[{staff:0,id:0,kind:'pauză-ambiguă',edges:[],masses:[0],source:'pen-row-rest-domain'}]}
const m=resolve({relations,res:{graph:{edges:[],masses:[{runs:[[0,1,2]]}]}}},true,true)
assert.equal(m.vars[0].duration,null)
assert.deepEqual(m.vars[0].choices.map(t=>BigInt(t.ticks)/BigInt(m.unit)),[2n,4n,0n])
