'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r,g}=ctx
	for(const p of detect(ctx,im)){
		const s=r.stems.find(s=>s.id===p.stem),id=1+Math.max(...r.heads.map(h=>h.id))
		const pts=p.body.flatMap(i=>g.edges.find(e=>e.id===i).points)
		const samples=[...new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))].sort((a,b)=>a-b)
		const xs=samples.map(i=>i%im.width),ys=samples.map(i=>Math.floor(i/im.width))
		const mean=a=>a.reduce((n,k)=>n+k,0)/a.length
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		const before=structuredClone(s)
		r.heads.push({id,x:mean(xs),y:mean(ys),size:[extent(xs),extent(ys)],staff:s.staff,stems:[s.id],
			hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
		s.heads.push(id)
		s.branchContacts=[...(s.branchContacts||[]),{head:id,node:p.root}]
		r.links.headStem.push({stemId:s.id,headId:id,contact:name,hypothesis:true})
		r.signals.push({kind:'ramură-de-acord',heads:[id],stems:[s.id],before,proof:p,hypothesis:true,
			note:'Ramură pe traseul unei tije cu grindă exterioară. Umplerea depinde de lectura grupului.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('exterior-arms',advance)
