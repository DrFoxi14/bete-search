'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-paper-owner')
for(const sign of [-1,1])for(const bend of [-1,0,1])for(let turn=0;turn<4;turn++){
	const xy=(u,v)=>{
		let x=u*sign,y=v
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [32+x,32+y]
	}
	const d=xy(1,0).map(v=>v-32),n=xy(0,1).map(v=>v-32)
	const projectV=v=>v+32*(n[0]+n[1])
	const rows=[-6,6].map(v=>({a:projectV(v),b:0}))
	const heads=[[-15,0],[12,bend],[12,8]].map(([u,v],id)=>{
		const [x,y]=xy(u,v)
		return {id,x,y,staff:0,stems:id?[7]:[]}
	})
	const points=[],runs=[],im={width:64,height:64,v:new Uint8Array(64*64)}
	for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
		const [x,y]=xy(u,v)
		if(Math.abs(u)===4||Math.abs(v)===4){
			points.push([x,y])
			im.v[64*y+x]=1
		}else runs.push([y,x,x])
	}
	const input={res:{graph:{edges:[{points}],faces:[{id:2,runs,boundary:{edges:[0]}}],masses:[]}},
		relations:{frame:{d,n},heads,stems:[{id:7,staff:0,heads:[1,2]}],staves:[{id:0,rows}],barlines:[],
			symbols:[{staff:0,id:8,kind:'becar-sau-diez',edges:[0]}],links:{accidentalHead:[]}}}
	const trial=review(input,im)
	assert.deepEqual(trial.claims.map(q=>[q.head,q.symbol]),[[1,8]])
	const result=project(input,trial)
	assert.equal(result.relations.symbols[0].kind,'becar-sau-diez')
	assert.equal(input.relations.links.accidentalHead.length,0)
	assert.throws(()=>project(result,trial),/Stale/)
	for(const change of [r=>r.heads.shift(),r=>r.heads[2]={...heads[1],id:2},r=>r.heads[1].stems=[4],
		r=>r.barlines.push({U:32*(d[0]+d[1])+6,staves:[0]}),r=>r.links.accidentalHead.push({head:1}),
		r=>r.symbols.push({...r.symbols[0],id:9}),r=>r.keyFragments=[{members:[{symbol:8}]}]]){
		const copy=structuredClone(input)
		change(copy.relations)
		assert.equal(review(copy,im).claims.length,0)
	}
	const torn=structuredClone(input)
	torn.res.graph.edges[0].points=points.slice(1)
	im.v[points[0][1]*64+points[0][0]]=0
	const [x,y]=xy(0,4)
	torn.res.graph.edges[0].points=torn.res.graph.edges[0].points.filter(p=>p[0]!==x||p[1]!==y)
	im.v[y*64+x]=0
	assert.equal(review(torn,im).claims.length,0)
}
