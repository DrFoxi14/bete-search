'use strict'
const assert=require('node:assert/strict')
const {order,match,review,project}=require('./score-sign-order')
const p=[{u:-2,v:-3},{u:0,v:2},{u:1,v:-1}]
const q={symbol:1,head:1,staff:0,ink:new Set([1]),code:order(p),turned:order(p.map(({u,v})=>({u:-u,v:-v})))}
const ref={...q,symbol:2,head:2,kind:'becar',ink:new Set([2])}
assert.equal(order([...p].reverse()),q.code)
assert.equal(order(p.map(({u,v})=>({u:u**3+8,v:v**3}))),q.code)
assert.notEqual(q.code,q.turned)
assert.deepEqual(match([ref],q).sources,[2])
assert.deepEqual(match([{...ref,code:q.turned}],q).sources,[2])
for(const pool of [[],[q],[{...ref,head:1}],[{...ref,ink:q.ink}],[{...ref,derived:true}],
	[ref,{...ref,symbol:3,head:3,kind:'diez'}],[{...ref,kind:'bemol'}]])
	assert.equal(match(pool,q),undefined)
for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
	const n=[-d[1],d[0]],pt=(u,v)=>d.map((a,i)=>12+a*u+n[i]*v)
	const im={width:25,height:25,v:new Uint8Array(625)}
	const nodes=[],edges=[],symbols=[],heads=[],accidentalHead=[]
	for(const id of [0,1]){
		const u=id?4:-6
		const points=[pt(u,-2),pt(u,-1),pt(u+1,0),pt(u+2,1),pt(u+2,2)]
		for(const [x,y] of points)im.v[x+y*im.width]=1
		const start=nodes.length,spur=pt(u-1,0)
		im.v[spur[0]+spur[1]*im.width]=1
		const via=pt(u,0)
		im.v[via[0]+via[1]*im.width]=1
		for(const [x,y] of [points[2],points[0],points.at(-1),spur])
			nodes.push({id:nodes.length,x,y,kind:nodes.length===start?'junction':'end',pixels:[[x,y]]})
		const ids=[]
		for(const path of [points.slice(0,3).reverse(),points.slice(2),[points[2],via,spur]]){
			ids.push(edges.length)
			edges.push({id:edges.length,a:start,b:start+ids.length,points:path,lineIds:[id]})
		}
		symbols.push({id,staff:0,edges:ids,kind:id?'becar-sau-diez':'becar'})
		const [x,y]=pt(u+4,0)
		heads.push({id,x,y,staff:0})
		accidentalHead.push({symbol:id,head:id})
	}
	const input={res:{graph:{nodes,edges}},relations:{frame:{d,n},symbols,heads,staves:[{id:0,rows:[]}],links:{accidentalHead}}}
	const trial=review(input,im)
	assert.equal(trial.claims.length,1)
	const result=project(input,trial)
	assert.equal(result.relations.symbols[1].kind,'becar')
	assert.throws(()=>project(result,trial))
	symbols[0].kind='becar-sau-diez'
	assert.deepEqual(review(input,im).claims,[])
	symbols[0].kind='becar'
	const [x,y]=edges[0].points[1]
	im.v[x+y*im.width]=0
	assert.deepEqual(review(input,im).claims,[])
}
