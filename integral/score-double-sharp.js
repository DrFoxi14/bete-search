'use strict'
const {path}=require('./ink-node-path')
const {owner}=require('./score-sharp-grid')
function review({relations:r,res:{graph:g}},im){
	const {d,n}=r.frame
	const U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	const at=g.nodes.map(()=>[]),open=[]
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const used=new Set(r.symbols.flatMap(s=>s.edges||[]))
	for(const v of g.nodes){
		const es=at[v.id]
		if(es.length!==4||es.some(e=>used.has(e.id)))continue
		const tips=es.map(e=>g.nodes[e.a+e.b-v.id])
		const regions=tips.map(t=>[Math.sign(U(t)-U(v)),Math.sign(V(t)-V(v))])
		if(regions.some(a=>a.includes(0))||new Set(regions.map(a=>a.join())).size!==4)continue
		const free=tips.filter(t=>t.kind==='end'&&at[t.id].length===1)
		if(free.length<2)continue
		const paths=es.map(e=>path(e,g.nodes,im))
		if(!paths.every(Boolean))continue
		const owners=r.staves.map(st=>owner(r,st,tips,tips)).filter(Boolean)
		if(owners.length!==1)continue
		const [q]=owners,st=r.staves.find(t=>t.id===q.staff)
		const rows=new Set(st.rows.flatMap(t=>t.lineIds))
		const contacts=[]
		for(const t of tips){
			if(free.includes(t))continue
			const other=at[t.id].filter(e=>!es.includes(e))
			if(other.length!==2)break
			const [a,b]=other
			const side=e=>U(g.nodes[e.a+e.b-t.id])-U(t)
			const row=a.lineIds.find(i=>rows.has(i)&&b.lineIds.includes(i))
			if(row!==undefined&&side(a)*side(b)<0){
				contacts.push({node:t.id,row})
			}else if(free.length===3){
				contacts.push({node:t.id,shared:true})
			}
		}
		if(contacts.length+free.length!==4)continue
		open.push({...q,root:v.id,edges:es.map(e=>e.id),tips:tips.map(t=>t.id),contacts,paths})
	}
	const claims=open.filter(q=>!open.some(t=>t!==q&&(t.head===q.head||t.edges.some(i=>q.edges.includes(i)))))
	return {claims,conditional:true,reconstructed:false}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	let id=1+Math.max(-1,...symbols.map(t=>t.id))
	for(const proof of trial.claims){
		const {head,stem,staff,edges}=proof
		if(!r.heads.some(t=>t.id===head&&t.staff===staff&&t.stems.includes(stem))||
			!r.stems.some(t=>t.id===stem&&t.staff===staff&&t.heads.includes(head))||accidentalHead.some(t=>t.head===head)||
			symbols.some(s=>s.edges?.some(i=>edges.includes(i))))throw Error('Stale double sharp')
		const source='double-sharp'
		symbols.push({id,staff,kind:'dublu-diez',source,edges,masses:[],strokes:[],hypothesis:true,sharedInk:!!proof.contacts.length,proof})
		accidentalHead.push({symbol:id++,head,staff,source,contact:'cross',hypothesis:true,proof})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={review,project}
