'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const used=new Set([...r.stems,...r.beams].flatMap(t=>t.lineIds))
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const loops=new Map()
	for(const [v,es] of at){
		for(const w of new Set(es.map(e=>other(e,v)))){
			if(v===w)continue
			const pair=es.filter(e=>other(e,v)===w)
			if(pair.length!==2||pair.some(e=>reserved.has(e.id)||edges.get(e.id).some(i=>rows.has(i)||used.has(i))))continue
			const line=only(edges.get(pair[0].id).filter(i=>edges.get(pair[1].id).includes(i)))
			if(line===undefined||!supported(pair,g.nodes,im))continue
			const samples=pair.map(e=>new Set(e.points.map(p=>p.map(Math.round).join())))
			if(!samples.every((a,i)=>[...a].some(k=>!samples[1-i].has(k))))continue
			const ps=pair.flatMap(e=>e.points.slice(1,-1))
			if(!ps.length)continue
			// A representative ink sample, never a shape test.
			const mean=[0,1].map(i=>ps.reduce((a,p)=>a+p[i],0)/ps.length)
			const cost=p=>(p[0]-mean[0])**2+(p[1]-mean[1])**2
			const [x,y]=ps.filter(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]).sort((a,b)=>cost(a)-cost(b))[0]||[]
			if(x===undefined)continue
			if(!loops.has(v))loops.set(v,[])
			loops.get(v).push({from:v,to:w,line,edges:pair.map(e=>e.id),x,y})
		}
	}
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(q=>q.id===s.staff)
		if(!st||!h||h.staff!==s.staff||only(h.stems)!==s.id||!s.headPoint||!s.freePoint)continue
		const shaft=g.edges.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i)))
		const anchors=[...new Set(shaft.flatMap(e=>[e.a,e.b]))].filter(v=>loops.has(v))
		const root=only(anchors)
		if(root===undefined||!supported(shaft.filter(e=>[e.a,e.b].includes(root)),g.nodes,im))continue
		const a=only(loops.get(root)),b=a&&only(loops.get(a.to).filter(q=>q.to!==root))
		if(!b||a.line===b.line||loops.get(b.to).length!==1)continue
		const tail=at.get(b.to).filter(e=>!b.edges.includes(e.id))
		if(tail.length!==2||!tail.every(e=>at.get(other(e,b.to)).length===1&&!reserved.has(e.id))||!supported(tail,g.nodes,im))continue
		const sign=Math.sign(V(s.headPoint)-V(s.freePoint))
		const row=sign>0?st.rows.at(-1):st.rows[0]
		const levels=[xy(h),xy(g.nodes[root]),xy(g.nodes[a.to]),xy(g.nodes[b.to])].map(p=>sign*(V(p)-row.a-row.b*U(p)))
		if(!(levels[1]>0&&levels.slice(1).every((v,i)=>v>levels[i])))continue
		if([a,b].some(q=>r.heads.some(t=>t.x===q.x&&t.y===q.y)))continue
		out.push({staff:s.staff,stem:s.id,heads:[a,b],tips:tail.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.heads.some(a=>p.heads.some(b=>a.line===b.line))))
}
function apply({relations:r},p,source='pen-chord-loops'){
	const s=r.stems.find(t=>t.id===p.stem)
	const prior=structuredClone({stem:s,heads:r.heads.filter(h=>s.heads.includes(h.id))})
	for(const h of r.heads.filter(t=>s.heads.includes(t.id)))h.duration=null
	s.hypothesis=true
	for(const {x,y} of p.heads){
		const id=1+Math.max(-1,...r.heads.map(h=>h.id))
		r.heads.push({id,x,y,staff:p.staff,stems:[s.id],size:[0,0],pos:null,duration:null,alternatives:[{fill:'unresolved'}],hypothesis:true,source})
		s.heads.push(id)
		r.links.headStem.push({stemId:s.id,headId:id,contact:'branch',hypothesis:true})
	}
	r.signals.push({source,kind:'acord-ambiguu',heads:[...s.heads],stems:[s.id],hypothesis:true,prior,proof:p})
}
module.exports={candidates,apply}
