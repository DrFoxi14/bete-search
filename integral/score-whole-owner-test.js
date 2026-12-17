'use strict'
const assert=require('node:assert/strict')
const {feasible,review,project}=require('./score-whole-owner')
for(let mask=0;mask<512;mask++){
	const rows=[0,1,2].map(i=>({options:[0,1,2].map(key=>({key,blockers:mask&(1<<(3*i+key))?[]:[1]}))}))
	const all=[]
	for(let n=0;n<27;n++){
		const keys=rows.map((_,i)=>Math.floor(n/3**i)%3)
		if(new Set(keys).size===3&&keys.every((k,i)=>!rows[i].options[k].blockers.length))all.push(keys)
	}
	for(const [i,row] of rows.entries())for(const t of row.options)
		assert.equal(feasible(rows,row,t),all.some(keys=>keys[i]===t.key))
}
for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
	const xy=u=>d.map(t=>t*u)
	const [x,y]=xy(5),h={id:1,staff:null,staves:[0,1],stems:[],hollow:true,x,y}
	const r={heads:[h],symbols:[],frame:{d},signals:[{kind:'contur-ambiguu',heads:[1],proof:{edges:[0]}}],
		barlines:[{id:2,staves:[0,1],U:0},{id:3,staves:[0,1],U:10}]}
	const base={relations:r,res:{graph:{edges:[{points:[xy(3),xy(7)]}]}}}
	assert.deepEqual(review(base).rows[0].possible,[0,1])
	r.heads.push({id:2,staff:0,x,y})
	const trial=review(base)
	assert.deepEqual(trial.rows[0].possible,[1])
	const copy=project(base,trial)
	assert.equal(copy.relations.heads[0].staff,1)
	assert.equal(h.staff,null)
	assert.throws(()=>project(copy,trial),/Stale/)
	r.symbols.push({kind:'pauză-doime',staff:1,id:0,edges:[0]})
	assert.deepEqual(review(base).rows[0].possible,[])
	r.symbols=[]
	r.barlines[1].U=7
	assert.deepEqual(review(base).rows[0].open,[0,1])
	assert.deepEqual(review(base).claims,[])
}
const slot={staff:1,bars:[4,5],open:[],measureRest:true,evidence:{claims:[{}],repeats:[]}}
const base={res:{graph:{edges:[{points:[[1,0],[2,0]]}]}},relations:{
	frame:{d:[1,0]},heads:[{id:0,staff:null,staves:[1,2],hollow:true,stems:[]}],
	signals:[{kind:'contur-ambiguu',heads:[0],proof:{edges:[0]}}],symbols:[],
	barlines:[{id:4,U:0,staves:[1,2]},{id:5,U:3,staves:[1,2]}]}}
const options=t=>review(base,{intervals:[t]}).rows[0].possible
assert.deepEqual(options(slot),[2])
for(const change of [{staff:3},{bars:[5,4]},{measureRest:false},{open:['conflict']},
	{evidence:{claims:[{},{}],repeats:[]}},{evidence:{claims:[{}],repeats:[{}]}}])
	assert.deepEqual(options({...slot,...change}),[1,2])
