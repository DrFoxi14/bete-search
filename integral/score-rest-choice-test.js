'use strict'
const assert=require('node:assert/strict')
const {resolve}=require('./score-system')
function reading(kind,flag=false){
	const head={id:1,staff:0,x:1,y:0,stems:[2],hollow:false}
	const stem={id:2,staff:0,heads:[1],beams:[],beamCount:0}
	const prior={head,stem}
	if(flag)prior.flag={kind:'steag-ambiguu',heads:[1],stems:[2],flags:1}
	const relations={frame:{d:[1,0]},heads:[],stems:[],beams:[],staves:[{id:0},{id:1}],
		signals:[{source:'pen-turn',symbol:3,prior}],
		symbols:[{id:3,staff:0,kind:'pauză-optime',edges:[0],source:'pen-turn'},{id:4,staff:1,kind,edges:[1]}],
		barlines:[{id:0,staves:[0,1],U:0},{id:1,staves:[0,1],U:2}]}
	const res={graph:{edges:[{id:0,points:[[1,0]]},{id:1,points:[[1,1]]}]}}
	const m=resolve({relations,res},true,true)
	assert.equal(m.vars.length,2)
	assert.equal(m.vars[0].duration,null)
	assert.deepEqual(m.vars[0].retained,flag?[0,1,2]:[0,1])
	assert.equal(m.rows.length,1)
	const c=m.components.find(q=>q.ids.includes(0))
	return c.support[c.ids.indexOf(0)].map(i=>m.vars[0].choices[i].reading)
}
assert.deepEqual(reading('pauză-optime'),['rest'])
assert.deepEqual(reading('pauză-pătrime'),['note'])
assert.deepEqual(reading('pauză-optime',true),['rest','note'])
assert.deepEqual(reading('pauză-șaisprezecime'),[])
// An optional mark contributes no elapsed time when left unassigned.
// Neither a silent event nor a zero-length voice may be fabricated.
{
	const res={graph:{edges:[{id:0,points:[[1,0]]},{id:1,points:[[1,1]]}]}}
	const mark={id:3,staff:0,kind:'pauză-pătrime',edges:[0],source:'pen-rest-walk'}
	const beat={id:4,staff:1,kind:'pauză-pătrime',edges:[1]}
	const relations={frame:{d:[1,0]},heads:[],stems:[],beams:[],staves:[{id:0},{id:1}],signals:[],
		symbols:[mark,beat],barlines:[{id:0,staves:[0,1],U:0},{id:1,staves:[0,1],U:2}]}
	const model=()=>resolve({relations,res},true,true)
	assert(model().spans[0].reasons.includes('empty-side'))
	relations.symbols.push({...beat,id:5,staff:0,edges:[0]})
	const m=model(),v=m.vars[0]
	assert.deepEqual(v.retained,[0,1])
	assert.equal(v.choices[1].ticks,0n)
	const {analyze}=require('./score-voices')
	const solution=analyze(m)
	const side=solution.sides[0]
	assert(side.options.every(o=>o.voices.flat().includes(0)===(o.picks[side.ids.indexOf(0)]===0)))
	assert.equal(solution.systems[0].mono.length,1)
	const witness=side.options[solution.systems[0].mono[0].witness[0]]
	assert.deepEqual(witness.voices,[[2]])
}
