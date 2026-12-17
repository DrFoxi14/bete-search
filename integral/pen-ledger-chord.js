'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((q,i)=>q.lineIds.map(k=>[k,[t.id,i]]))))
	const used=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds))
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const leaf=v=>at.get(v)?.length===1&&!g.nodes[v].masses.length
	const has=(e,k)=>edges.get(e.id).includes(k)
	const through=(v,a,b)=>g.nodes[v].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id))
	const sample=e=>{
		const pts=e.points.slice(1,-1)
		if(!pts.length)return
		const [x,y]=pts[Math.floor(pts.length/2)]
		return {x,y,edge:e.id}
	}
	// The outer ends of one non-staff trace bracket a branch at
	// the shaft end. A second branch returns to the last staff row.
	for(const [z,es] of at){
		if(es.length!==3||g.nodes[z].masses.length)continue
		const tip=only(es.filter(e=>leaf(other(e,z))))
		if(!tip)continue
		const end=only(es.filter(e=>e!==tip&&through(z,tip,e)))
		if(!end)continue
		const w=other(end,z),last=es.find(e=>e!==tip&&e!==end)
		const line=only(edges.get(last.id))
		if(line===undefined||rows.has(line)||used.has(line))continue
		const tail=only(at.get(w).filter(e=>leaf(other(e,w))&&edges.get(tip.id).some(i=>!rows.has(i)&&has(e,i))))
		if(!tail)continue
		const axis=[tip,end,tail]
		const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&!u.class&&u.edges.length&&u.edges.every(i=>axis.some(e=>e.id===i)))
		if(!axis.every(e=>strokes.some(u=>u.edges.includes(e.id))))continue
		const vs=[z],shaft=[]
		let v=z
		while(!leaf(v)){
			const e=only(at.get(v).filter(t=>has(t,line)&&!vs.includes(other(t,v))))
			if(!e)break
			v=other(e,v)
			vs.push(v)
			shaft.push(e)
		}
		if(!leaf(v)||vs.length<4||vs.some(i=>g.nodes[i].masses.length))continue
		const [,b,a]=vs
		const sign=Math.sign(U(g.nodes[w])-U(g.nodes[z]))
		if(!sign||sign*(U(g.nodes[other(tip,z)])-U(g.nodes[z]))>=0)continue
		const crosses=i=>{
			const arms=at.get(i).filter(e=>!shaft.includes(e))
			if(arms.length!==2)return []
			const inner=only(arms.filter(e=>sign*(U(g.nodes[other(e,i)])-U(g.nodes[i]))>0))
			if(!inner)return []
			const external=arms.find(e=>e!==inner),c=other(inner,i)
			return edges.get(external.id).filter(k=>rows.has(k)).flatMap(k=>{
				const across=only(at.get(c).filter(e=>e!==inner&&has(e,k)))
				return across?[{row:rows.get(k),inner,external,across,c}]:[]
			})
		}
		const first=only(crosses(a)),second=only(crosses(b))
		if(!first||!second||first.row[0]!==second.row[0])continue
		const [staff,row]=second.row,st=r.staves.find(t=>t.id===staff)
		if(Math.abs(first.row[1]-row)!==1||row!==0&&row!==st.rows.length-1)continue
		const spur=only(at.get(first.c).filter(e=>leaf(other(e,first.c))&&through(first.c,first.inner,e)))
		if(!spur||!through(second.c,second.inner,second.across))continue
		const link=only(at.get(second.c).filter(e=>e!==second.inner&&e!==second.across))
		if(!link)continue
		const path=[link],seen=new Set([second.c])
		let u=other(link,second.c)
		while(u!==w&&!seen.has(u)&&at.get(u).length===2&&!g.nodes[u].masses.length){
			seen.add(u)
			const e=at.get(u).find(t=>t!==path.at(-1))
			path.push(e)
			u=other(e,u)
		}
		if(u!==w)continue
		const cycle=[last,end,second.inner,...path]
		const sites=new Set(cycle.flatMap(e=>[e.a,e.b]))
		const local=new Set([...sites].flatMap(i=>at.get(i).map(e=>e.id)))
		const f=only(g.faces.filter(q=>q.boundary.edges.every(i=>local.has(i))&&cycle.every(e=>q.boundary.edges.includes(e.id))&&enclosed(q,im)))
		if(!f)continue
		const proof=[...shaft,...axis,...path,spur,...[first,second].flatMap(t=>[t.inner,t.external,t.across])]
		if(proof.some(e=>reserved.has(e.id))||!supported(proof,g.nodes,im))continue
		const heads=[first.inner,second.inner,end].map(sample)
		if(heads.some(h=>!h||r.heads.some(q=>q.x===h.x&&q.y===h.y)))continue
		out.push({line,staff,row,vs:vs.reverse(),shaft:shaft.reverse().map(e=>e.id),heads,face:f.id,
			edges:proof.map(e=>e.id),strokes:strokes.map(t=>t.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.line===q.line||q.heads.some(h=>p.heads.some(t=>t.edge===h.edge)))))
}
function apply(input,p){
	const r=input.relations
	require('./pen-return-chord').apply(input,p,'pen-ledger-chord')
	const t=r.signals.at(-1)
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&p.strokes.includes(u.id))
	t.prior=structuredClone(strokes)
	for(const u of strokes)Object.assign(u,{class:'linie-suplimentară',ledgerHeads:[t.heads.at(-1)],staves:[p.staff],hypothesis:true})
}
module.exports={candidates,apply}
