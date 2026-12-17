'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((q,i)=>q.lineIds.map(k=>[k,[t.id,i]]))))
	const used=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds))
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const leaf=v=>at.get(v)?.length===1&&!g.nodes[v].masses.length
	const has=(e,k)=>edges.get(e.id).includes(k)
	const onRow=e=>edges.get(e.id).some(k=>rows.has(k))
	const branch=(v,k)=>at.get(v).filter(e=>!has(e,k)&&!onRow(e))
	const through=(v,a,b)=>g.nodes[v].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id))
	const head=e=>{
		// Choose a sample for localization only after the circuit is known.
		const pts=e.points.slice(1,-1)
		if(!pts.length)return
		const [x,y]=pts[Math.floor(pts.length/2)]
		return {x,y,edge:e.id}
	}
	for(const [v,es] of at){
		if(!leaf(v))continue
		for(const line of edges.get(es[0].id)){
			if(rows.has(line)||used.has(line))continue
			const vs=[v],shaft=[]
			let z=v
			while(true){
				const next=at.get(z).filter(e=>has(e,line)&&!vs.includes(other(e,z))&&!leaf(other(e,z)))
				if(next.length!==1)break
				const e=next[0]
				z=other(e,z)
				vs.push(z)
				shaft.push(e)
			}
			if(vs.some(i=>g.nodes[i].masses.length)||at.get(z).some(e=>has(e,line)&&!shaft.includes(e)))continue
			const terms=branch(z,line)
			const arm=terms.filter(e=>!leaf(other(e,z))),tip=terms.filter(e=>leaf(other(e,z)))
			if(arm.length!==1||tip.length!==1||!through(z,arm[0],tip[0]))continue
			const end=arm[0],w=other(end,z)
			if(vs.includes(w))continue
			for(let j=1;j<vs.length-1;j++){
				const a=vs[j],b=vs[j+1]
				for(const side of branch(a,line)){
					const c=other(side,a)
					if(vs.includes(c)||g.nodes[c].masses.length||c===w)continue
					const returns=at.get(c).filter(e=>other(e,c)===b&&onRow(e))
					if(returns.length!==1)continue
					const ret=returns[0]
					for(const k of edges.get(ret.id).filter(k=>rows.has(k))){
						const [staff,row]=rows.get(k)
						const outer=at.get(c).filter(e=>e!==ret&&has(e,k))
						if(outer.length!==1||!through(c,ret,outer[0]))continue
						const before=vs.slice(1,j+1).flatMap(i=>at.get(i).filter(e=>edges.get(e.id).some(q=>rows.get(q)?.[0]===staff&&q!==k)))
						if(!before.length)continue
						if((U(g.nodes[c])-U(g.nodes[a]))*(U(g.nodes[w])-U(g.nodes[z]))<=0)continue
						const proof=[...new Set([...shaft,side,ret,outer[0],end,tip[0],...before])]
						if(proof.some(e=>reserved.has(e.id))||!supported(proof,g.nodes,im))continue
						const heads=[head(side),head(end)]
						if(heads.some(h=>!h||r.heads.some(q=>q.x===h.x&&q.y===h.y)))continue
						out.push({line,staff,row,vs,shaft:shaft.map(e=>e.id),circuit:[a,b,c],heads,edges:proof.map(e=>e.id)})
					}
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.line===q.line||q.heads.some(h=>p.heads.some(t=>t.edge===h.edge)))))
}
function apply({res,relations:r},p){
	const source='pen-return-chord',next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const shared={hypothesis:true,staff:p.staff,source}
	const a=res.graph.nodes[p.vs[0]],b=res.graph.nodes[p.vs.at(-1)]
	const s={...shared,id:next(r.stems),heads:[],lineIds:[p.line],beams:[],beamCount:0,alternatives:[],
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:xy(b),freePoint:xy(a)}
	r.stems.push(s)
	for(const {x,y} of p.heads){
		const id=next(r.heads)
		r.heads.push({...shared,id,x,y,stems:[s.id],size:[0,0],pos:null,duration:null,alternatives:[{fill:'unresolved'}]})
		s.heads.push(id)
		r.links.headStem.push({stemId:s.id,headId:id,contact:'branch',hypothesis:true})
	}
	r.signals.push({...shared,kind:'acord-ambiguu',heads:[...s.heads],stems:[s.id],proof:p})
}
module.exports={candidates,apply}
