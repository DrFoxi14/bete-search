'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,ids)=>edges.get(e.id).some(i=>ids.includes(i))
	const leaf=j=>arms(j).length===1&&!g.nodes[j].masses.length
	const xy=j=>[g.nodes[j].x,g.nodes[j].y]
	const free=new Set(r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.assignedStem==null).flatMap(t=>t.edges))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds||[]))
	for(const b of r.beams){
		if(b.stems.length!==2||!b.lineIds?.length)continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(!ss.every(s=>s&&only(s.beams)===b.id&&s.heads.length===1&&s.freePoint&&s.headPoint&&s.staff===ss[0].staff))continue
		const marks=ss.map(s=>only(r.signals.filter(t=>t.kind==='portativ-ambiguu'&&t.stems.includes(s.id))))
		if(!marks.every(t=>t?.staves?.length===2&&t.staves.join()===marks[0].staves.join()))continue
		const ends=ss.map(s=>only(g.nodes.filter(n=>xy(n.id).join()===s.freePoint.join())))
		if(ends.some(n=>!n))continue
		const bridge=only(arms(ends[0].id).filter(e=>other(e,ends[0].id)===ends[1].id&&on(e,b.lineIds)))
		if(!bridge)continue
		const nodes=new Set([bridge.a]),component=new Set()
		for(const j of nodes)for(const e of arms(j)){
			nodes.add(other(e,j))
			component.add(e)
		}
		if(component.size+1!==nodes.size||[...nodes].some(j=>g.nodes[j].masses.length))continue
		if(!ss.every(s=>[...nodes].some(j=>xy(j).join()===s.headPoint.join())))continue
		const heads=ss.flatMap(s=>s.heads)
		if(!heads.every(id=>only(r.heads.find(h=>h.id===id)?.stems||[])!=null))continue
		if(r.links.accidentalHead?.some(t=>heads.includes(t.head)))continue
		if(r.symbols.some(t=>t.edges?.some(i=>component.has(g.edges[i]))))continue
		if(!ends.every(n=>arms(n.id).some(e=>leaf(other(e,n.id)))))continue
		if(!supported([...component],g.nodes,im))continue
		out.push({kind:'mark',staff:only(marks[0].staves.filter(i=>i!==ss[0].staff)),beam:b.id,stems:b.stems,heads:ss.flatMap(s=>s.heads),edges:[...component].map(e=>e.id)})
	}
	for(const n of g.nodes){
		if(!leaf(n.id))continue
		const path=[],seen=new Set()
		let j=n.id,e=only(arms(j))
		while(e&&free.has(e.id)&&!seen.has(e.id)){
			path.push(e)
			seen.add(e.id)
			j=other(e,j)
			if(arms(j).length!==2||g.nodes[j].masses.length)break
			e=only(arms(j).filter(q=>q!==e))
		}
		if(path.length<3||arms(j).length!==3||g.nodes[j].masses.length)continue
		const a=only(edges.get(path[0].id)),b=only(edges.get(path.at(-1).id))
		if(a==null||b==null||a===b||used.has(a)||used.has(b))continue
		const shared=only(path.filter(q=>on(q,[a])&&on(q,[b])))
		if(!shared||!path.every((q,i)=>on(q,[i<path.indexOf(shared)?a:b])))continue
		const exit=only(arms(j).filter(q=>!path.includes(q)&&on(q,[b])))
		if(!exit||!g.nodes[j].through.some(pair=>pair.includes(path.at(-1).id)&&pair.includes(exit.id)))continue
		const rail=only(arms(j).filter(q=>q!==exit&&!path.includes(q)))
		const branch=[exit]
		let v=other(exit,j)
		while(arms(v).length===2&&!g.nodes[v].masses.length){
			const q=only(arms(v).filter(t=>!branch.includes(t)))
			if(!q||!on(q,[b]))break
			branch.push(q)
			v=other(q,v)
		}
		const back=only(arms(v).filter(t=>!branch.includes(t)))
		if(!back||g.nodes[v].masses.length)continue
		for(const st of r.staves)for(const row of [st.rows[0],st.rows.at(-1)]){
			if(!on(back,row.lineIds)||!on(rail,row.lineIds)||on(shared,row.lineIds))continue
			const proof=[...path,...branch,rail,back]
			if(!supported(proof,g.nodes,im))continue
			const center=path.at(-1).points
			out.push({kind:'turn',staff:st.id,line:a,tip:n.id,base:path.slice(0,path.indexOf(shared)).reduce((j,e)=>other(e,j),n.id),
				point:center[Math.floor(center.length/2)],edges:proof.map(q=>q.id)})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.edges.some(k=>p.edges.includes(k))))
}

function apply({res,relations:r},p){
	const shared={hypothesis:true,staff:p.staff,source:'pen-gap-turn'}
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	if(p.kind==='turn'){
		const id=next(r.stems),head=next(r.heads),a=res.graph.nodes[p.tip],b=res.graph.nodes[p.base]
		r.stems.push({...shared,id,heads:[head],lineIds:[p.line],beams:[],beamCount:0,alternatives:[],
			x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:xyPoint(b),freePoint:xyPoint(a)})
		r.heads.push({...shared,id:head,x:p.point[0],y:p.point[1],size:[0,0],stems:[id],duration:null,pos:null,alternatives:[{fill:'unresolved'}]})
		r.links.headStem.push({stemId:id,headId:head,contact:'branch',hypothesis:true})
		r.signals.push({...shared,kind:'ancoră-ambiguă',heads:[head],stems:[id],proof:p})
		return
	}
	const touches=t=>t.stems?.some(i=>p.stems.includes(i))||t.heads?.some(i=>p.heads.includes(i))
	const prior={touched:[]}
	function archive(parent,key,match){
		prior[key]=parent[key].filter(match)
		parent[key]=parent[key].filter(t=>!prior[key].includes(t))
	}
	archive(r,'heads',t=>p.heads.includes(t.id))
	archive(r,'stems',t=>p.stems.includes(t.id))
	archive(r,'beams',t=>t.id===p.beam)
	archive(r,'signals',touches)
	archive(r,'beamGroups',group=>group.some(i=>p.stems.includes(i)))
	archive(r.links,'headStem',t=>p.stems.includes(t.stemId))
	archive(r.links,'beamStem',t=>t.beamId===p.beam)
	for(const key of ['unexplained','residual','disagree'])for(const [i,t] of (r[key]||[]).entries()){
		if(!touches(t.touches||{})&&!t.ledgerHeads?.some(h=>p.heads.includes(h))&&!t.stemContacts?.some(z=>p.stems.includes(z.stem)))continue
		prior.touched.push({key,i,item:structuredClone(t)})
		if(t.touches?.heads)t.touches.heads=t.touches.heads.filter(h=>!p.heads.includes(h))
		if(t.touches?.stems)t.touches.stems=t.touches.stems.filter(s=>!p.stems.includes(s))
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>!p.stems.includes(z.stem))
		if(t.ledgerHeads){
			t.ledgerHeads=t.ledgerHeads.filter(h=>!p.heads.includes(h))
			if(!t.ledgerHeads.length){delete t.ledgerHeads;delete t.class}
		}
	}
	const id=next(r.symbols)
	r.symbols.push({...shared,id,kind:'pauză-pătrime',edges:p.edges,masses:[],strokes:[],duration:null})
	r.signals.push({...shared,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,prior,proof:p})
}
const xyPoint=n=>[n.x,n.y]
module.exports={candidates,apply}
