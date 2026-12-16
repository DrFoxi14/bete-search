'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const dot=([a,b],[x,y])=>a*x+b*y
	const U=p=>dot(r.frame.d,p),V=p=>dot(r.frame.n,p)
	const xy=j=>[g.nodes[j].x,g.nodes[j].y]
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.assignedStem==null&&
		(!t.class||t.class==='candidat-tijă')&&!t.edges.some(i=>used.has(i))&&t.touches&&
		!['heads','beams','barlines'].some(k=>t.touches[k]?.length))
	const claims=t=>r.signals.filter(q=>q.items?.some(i=>i.kind===t.kind&&i.id===t.id))
	const free=strokes.filter(t=>!claims(t).length&&!t.touches.stems?.length)
	const leaf=j=>arms(j).length===1&&!g.nodes[j].masses.length
	const branch=j=>arms(j).length===3&&arms(j).filter(e=>leaf(end(e,j))).length===2
	for(const t of free){
		const st=r.staves.find(s=>s.id===only(t.staves))
		if(!st||t.edges.length!==2)continue
		const shaft=t.edges.map(i=>g.edges[i])
		const a=only([shaft[0].a,shaft[0].b].filter(j=>arms(j).includes(shaft[1])))
		if(a==null||!g.nodes[a].through.some(pair=>t.edges.every(i=>pair.includes(i))))continue
		const rails=arms(a).filter(e=>!shaft.includes(e))
		const row=only(st.rows.filter(q=>rails.length&&rails.every(e=>on(e,q))))
		if(!row)continue
		const i=st.rows.indexOf(row)
		for(const first of shaft){
			const tip=end(first,a),base=end(shaft.find(q=>q!==first),a)
			if(!(V(xy(tip))<V(xy(a))&&V(xy(a))<V(xy(base))))continue
			if(!leaf(base)&&!branch(base)&&!g.nodes[base].through.some(pair=>pair.every(k=>st.rows[i+1]&&on(g.edges[k],st.rows[i+1]))))continue
			for(const arc of arms(tip).filter(e=>e!==first)){
				const v=end(arc,tip)
				const path=[arc]
				if(!g.nodes[v].masses.length){
					if(!st.rows[i-1]||!arms(v).some(e=>e!==arc&&on(e,st.rows[i-1])))continue
					const tail=only(arms(v).filter(e=>e!==arc&&g.nodes[end(e,v)].masses.length))
					if(!tail)continue
					path.push(tail)
				}
				const j=path.length===1?v:end(path[1],v),mass=only(g.nodes[j].masses)
				if(mass==null||U(xy(j))<=U(xy(tip))||V(xy(j))<=V(xy(tip)))continue
				const m=g.masses[mass]
				if(m.holes||r.heads.some(h=>h.x===m.x&&h.y===m.y)||r.symbols.some(q=>q.masses?.includes(mass)))continue
				const mark=only(free.filter(q=>q.edges.includes(path.at(-1).id)&&q.edges.every(k=>path.some(e=>e.id===k))))
				if(!mark||path.some(e=>used.has(e.id)))continue
				const hi=U(xy(base)),heads=[]
				for(const h of free){
					if(h===mark||h===t||only(h.staves)!==st.id||h.touches.rows?.length!==1||h.touches.rows[0][1]<=i)continue
					const es=h.edges.map(k=>g.edges[k]),ends=es.flatMap(e=>[e.a,e.b]).filter(j=>only(arms(j).filter(q=>es.includes(q))))
					if(ends.length!==2||!ends.some(leaf))continue
					const ink=es.flatMap(e=>e.points)
					if(!ink.length||!ink.every(p=>V(p)>V(xy(base))&&U(p)<hi))continue
					const lo=Math.min(...ink.map(U))
					if(r.barlines.some(q=>q.staves.includes(st.id)&&lo<=q.U&&q.U<=hi))continue
					const between=p=>lo<=U(p)&&U(p)<=hi
					if(r.heads.some(q=>q.staff===st.id&&between([q.x,q.y]))||
						r.stems.some(q=>q.staff===st.id&&q.headPoint&&between(q.headPoint)))continue
					heads.push({h,ink,lo})
				}
				const hit=only(heads.filter(p=>heads.every(q=>p===q||q.ink.every(x=>U(x)<p.lo))))
				if(!hit)continue
				const {h,ink}=hit
				const proof=[...shaft,...rails,...path,...h.edges.map(k=>g.edges[k])]
				if(!proof.every(e=>supported([e],g.nodes,im)))continue
				out.push({staff:st.id,shaft:t.id,tip,base,mark:mark.id,mass,head:h.id,point:ink[Math.floor(ink.length/2)],
					lineIds:edges.get(first.id),edges:proof.map(e=>e.id)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(q.mass===p.mass||q.edges.some(k=>p.edges.includes(k)))))
}
function apply({res,relations:r},p){
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const shared={hypothesis:true,staff:p.staff,source:'pen-flag-return-mass'}
	const id=next(r.stems),head=next(r.heads),a=res.graph.nodes[p.tip],b=res.graph.nodes[p.base]
	const stroke=k=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===k)
	const shaft=stroke(p.shaft),body=stroke(p.head)
	const prior=structuredClone({shaft,body})
	const mark=p.mark
	shaft.assignedStem=id
	body.touches.heads.push(head)
	r.stems.push({...shared,id,heads:[head],lineIds:p.lineIds,beams:[],beamCount:0,alternatives:[],
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:[b.x,b.y],freePoint:[a.x,a.y]})
	r.heads.push({...shared,id:head,x:p.point[0],y:p.point[1],size:[0,0],stems:[id],duration:null,pos:null,alternatives:[{fill:'unresolved'}]})
	r.links.headStem.push({stemId:id,headId:head,contact:'gap',hypothesis:true})
	r.signals.push({...shared,kind:'steag-ambiguu',heads:[head],stems:[id],flags:1,
		items:[{kind:'trăsătură',id:mark}],proof:p,prior})
}
module.exports={candidates,apply}
