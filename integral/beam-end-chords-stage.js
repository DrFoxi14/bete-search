'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-end-chords')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	let id=Math.max(...r.heads.map(h=>h.id),...(r.ownershipConflicts||[]).map(t=>t.head))
	for(const p of detect(ctx,im)){
		const before={},stems=p.parts.map(a=>a.stem),heads=[]
		const source=r.signals[p.slot]
		function edit(field,select,change){
			const list=r.links[field]||r[field]
			const items=[...list.entries()].filter(([,t])=>select(t))
			before[field]=structuredClone(items)
			for(const [i,t] of items.reverse()){
				const next=change(t)
				if(next)list[i]=next
				else list.splice(i,1)
			}
		}
		edit('heads',h=>h.id===p.old,()=>null)
		edit('headStem',q=>q.headId===p.old||source.endpointConflicts.includes(q.stemId),q=>{
			if(q.headId!==p.old){
				const {end,...link}=q
				return {...link,hypothesis:true}
			}
		})
		edit('stems',s=>stems.includes(s.id),s=>{
			const part=p.parts.find(q=>q.stem===s.id)
			const samples=new Set()
			for(const i of part.body)for(const [x,y] of g.edges.find(e=>e.id===i).points)
				samples.add(Math.round(x)+im.width*Math.round(y))
			const mean=a=>a.reduce((n,x)=>n+x,0)/a.length
			const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
			const xs=[...samples].map(i=>i%im.width),ys=[...samples].map(i=>Math.floor(i/im.width))
			const head=++id
			heads[stems.indexOf(s.id)]=head
			r.heads.push({id:head,x:mean(xs),y:mean(ys),size:[extent(xs),extent(ys)],staff:s.staff,stems:[s.id],
				hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
			r.links.headStem.push({stemId:s.id,headId:head,contact:name,hypothesis:true})
			const next={...s,heads:[...s.heads.filter(i=>i!==p.old),head],hypothesis:true,
				branchContacts:[...(s.branchContacts||[]).filter(q=>q.head!==p.old),{head,node:part.root}]}
			if(part.role==='terminal'){
				next.headPoint=s.freePoint
				const {x,y}=g.nodes[part.port]
				next.freePoint=[x,y]
				delete next.u
				delete next.length
				delete next.vTop
				delete next.vBottom
				next.dir=null
			}
			return next
		})
		for(const field of ['unexplained','residual','disagree']){
			edit(field,u=>u.touches?.heads?.includes(p.old)||field==='unexplained'&&u.kind==='trăsătură'&&
				p.parts.some(q=>q.records.includes(u.id)),u=>{
				u.touches.heads=u.touches.heads.filter(i=>i!==p.old)
				if(field==='unexplained'&&u.kind==='trăsătură'){
					const k=p.parts.findIndex(q=>q.records.includes(u.id))
					if(k!==-1)u.touches.heads.push(heads[k])
				}
				return u
			})
		}
		edit('signals',q=>q===source||q.heads?.includes(p.old),q=>{
			if(q===source)return {kind:q.kind,stems,beams:q.beams,heads:stems.flatMap(i=>r.stems.find(s=>s.id===i).heads),
				endpointConflicts:q.endpointConflicts,flagAlternatives:q.flagAlternatives,reservedLines:q.reservedLines,
				hypothesis:true,note:'Lectura cu cap la grindă rămâne o alternativă incompatibilă cu acordul.'}
			if(q.kind==='steag-ambiguu')return {...q,heads:q.heads.filter(i=>i!==p.old),hypothesis:true}
			return {kind:q.kind,stems:q.stems,heads:[],hypothesis:true,alternativeOnly:true,
				note:'Avertisment al lecturii anterioare de la contactul cu grinda.'}
		})
		r.signals.push({kind:'ramuri-pereche',stems,heads,proof:p,before,hypothesis:true,
			reservedLines:p.parts.map(q=>q.line),note:'Ipoteză de acorduri pe două tije. Rămân deschise umplerea, înălțimea și durata.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
