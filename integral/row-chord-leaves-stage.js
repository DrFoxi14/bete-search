'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r,g}=ctx
	for(const p of detect(ctx,im)){
		const stems=[...new Set(p.parts.map(q=>q.stem))],heads=[]
		const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&p.records.includes(u.id))
		const before=structuredClone({stems:r.stems.filter(s=>stems.includes(s.id)),
			heads:r.heads.filter(h=>h.stems.some(i=>stems.includes(i))),records})
		for(const part of p.parts){
			const s=r.stems.find(s=>s.id===part.stem),id=1+Math.max(...r.heads.map(h=>h.id),...(r.ownershipConflicts||[]).map(t=>t.head))
			const pts=part.body.flatMap(i=>g.edges.find(e=>e.id===i).points)
			const samples=[...new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))].sort((a,b)=>a-b)
			const xs=samples.map(i=>i%im.width),ys=samples.map(i=>Math.floor(i/im.width))
			const mean=a=>a.reduce((n,k)=>n+k,0)/a.length
			const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
			const choices=r.signals.find(t=>t.kind==='portativ-ambiguu'&&t.stems?.includes(s.id))?.staves
			const staff=choices?{staff:null,staffChoices:choices}:{staff:s.staff}
			for(const h of r.heads.filter(q=>s.heads.includes(q.id)))Object.assign(h,{duration:null,hypothesis:true})
			r.heads.push({id,x:mean(xs),y:mean(ys),size:[extent(xs),extent(ys)],...staff,stems:[s.id],
				hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
			heads.push(id)
			s.heads.push(id)
			s.hypothesis=true
			s.branchContacts=[...(s.branchContacts||[]),{head:id,node:part.root}]
			r.links.headStem.push({stemId:s.id,headId:id,contact:name,hypothesis:true})
			for(const u of records.filter(u=>part.records.includes(u.id)))u.touches.heads.push(id)
		}
		r.signals.push({kind:'ramuri-pereche',heads,stems,before,proof:p,hypothesis:true,
			reservedLines:p.parts.map(t=>t.line),
			note:'Ramuri pe rânduri distincte ale aceluiași grup. Umplerea și durata rămân condiționate.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('row-chord-leaves',advance)
