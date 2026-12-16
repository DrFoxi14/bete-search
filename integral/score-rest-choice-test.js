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
