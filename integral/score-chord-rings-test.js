'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-chord-rings')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((x,i)=>32+x*(u+lean*Math.floor(v/6))+n[i]*v*sign)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[],faces=[]
	function node(u,v){
		const [x,y]=xy(u,v),id=nodes.length
		nodes.push({x,y,id,pixels:[[x,y]],through:[],masses:[]})
		return id
	}
	function edge(a,b){
		if(sign<0)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[id],points:[nodes[a].pixels[0],nodes[b].pixels[0]]})
		for(const [x,y] of e.points)im.v[Math.round(y)*64+Math.round(x)]=255
		edges.push(e)
		return id
	}
	const anchor=node(6,-14),v=node(0,-6),u=node(0,6),w=node(7,0)
	const z=node(14,-9),t=node(14,9),tail=node(20,-12)
	const stem=edge(anchor,v),side=edge(v,u),a=edge(v,w),b=edge(w,u)
	const e=edge(v,z),f=edge(z,w),i=edge(u,t),j=edge(t,w),spur=edge(z,tail)
	nodes[u].through.push([side,i])
	nodes[w].through.push([b,j])
	function face(x,y,ids){
		const [l,k]=xy(x,y),cells=new Set([k*64+l])
		for(const p of cells){
			assert(!im.v[p]&&p>64&&p<4032)
			for(const q of [p-1,p+1,p-64,p+64])if(!im.v[q])cells.add(q)
		}
		const runs=[...cells].map(p=>[Math.floor(p/64),p%64,p%64])
		const mean=index=>runs.reduce((sum,row)=>sum+row[index],0)/runs.length
		faces.push({id:faces.length,x:mean(1),y:mean(0),runs,boundary:{edges:ids,masses:[]}})
	}
	face(2,0,[side,a,b])
	face(8,-5,[a,e,f,spur])
	face(8,5,[b,i,j])
	const h={id:0,staff:0,stems:[0],hollow:true,x:nodes[anchor].x,y:nodes[anchor].y,duration:2}
	const s={id:0,staff:0,heads:[0],freePoint:xy(0,-6),lineIds:[stem],beams:[]}
	const rows=[-20,-10,0,10,20].map(v=>({a:32*(n[0]+n[1])+v,b:0}))
	const r={frame,heads:[h],stems:[s],staves:[{id:0,rows}],symbols:[],links:{headStem:[{headId:0,stemId:0}]}}
	const input={res:{graph:{nodes,edges,faces}},relations:r}
	const m={unit:4,vars:[{kind:'stem',ref:0,heads:[0],retained:[0],choices:[{hollow:true,d:0,ticks:'8'}]}]}
	const read=()=>review(input,im,m)
	const q=read()
	assert.equal(q.claims.length,1)
	const view=project(input,q)
	assert.deepEqual(view.relations.stems[0].heads,[0,1,2])
	assert.equal(h.duration,2)
	assert(view.relations.heads.every(h=>h.duration===null))
	assert.throws(()=>project(view,q),/Stale/)
	r.symbols.push({edges:[i]})
	assert.equal(read().claims.length,0)
	r.symbols.pop()
	nodes[u].through=[]
	assert.equal(read().claims.length,0)
	cases++
}
console.log({cases})
