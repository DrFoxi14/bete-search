'use strict'
const assert=require('node:assert/strict')
const {review}=require('./paper-row')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [1,-1]){
	const n=[-d[1]*parity,d[0]*parity],size=31
	const xy=(u,v)=>d.map((x,i)=>15+x*u+n[i]*v)
	const index=([x,y])=>x+y*size
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const row={a:15*(n[0]+n[1]),b:0,lineIds:[9]}
	const edges=[{lineIds:[9],points:[]},{lineIds:[10],points:[]}]
	for(let u=-12;u<=12;u++){
		const p=xy(u,0)
		im.v[index(p)]=255
		if(Math.abs(u)<4)edges[0].points.push(p)
	}
	const faces=[]
	for(const sign of [-1,1]){
		const runs=[]
		for(let i=1;i<=5;i++)for(let u=-4;u<=4;u++){
			const [x,y]=xy(u,sign*i)
			if(i===5||Math.abs(u)===4)im.v[index([x,y])]=255
			else runs.push([y,x,x])
		}
		const [x,y]=xy(0,sign*2)
		faces.push({id:faces.length,x,y,runs,boundary:{edges:[0]}})
	}
	const head={id:4,hollow:true,staff:1,face:0,x:faces[0].x,y:faces[0].y,stems:[]}
	const r={frame:{d,n},heads:[head],stems:[],staves:[{id:1,rows:[row]}]}
	const input={relations:r,res:{graph:{faces,edges}}}
	const run=(heads=[])=>review(input,im,{heads})
	assert.equal(run().proposals[0].index,0)
	const conflict=run([{head:4,staff:1,indices:[1]}])
	assert.equal(conflict.conflicts.length,1)
	assert(!conflict.proposals.length)
	r.staves.push({id:2,rows:[{a:row.a+5,b:0,lineIds:[10]}]})
	faces[1].boundary.edges.push(1)
	assert(!run().proposals.length)
	faces[1].boundary.edges.pop()
	for(const p of [xy(0,-5),xy(0,5),xy(0,0)]){
		im.v[index(p)]=0
		assert(!run().proposals.length)
		im.v[index(p)]=255
	}
	delete head.face
	;[head.x,head.y]=xy(0,0)
	assert.equal(run().proposals[0].divider,0)
	im.v[index(xy(0,0))]=0
	assert(!run().proposals.length)
	im.v[index(xy(0,0))]=255
	head.hollow=false
	assert(!run().proposals.length)
}
console.log('paper-row OK')
