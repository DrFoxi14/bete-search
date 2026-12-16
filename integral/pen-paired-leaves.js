'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const dot=([a,b],j)=>a*g.nodes[j].x+b*g.nodes[j].y
	const U=j=>dot(r.frame.d,j),V=j=>dot(r.frame.n,j)
	const leaf=j=>arms(j).length===1&&!g.nodes[j].masses.length
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.assignedStem==null&&t.touches&&
		!['heads','stems','beams','barlines'].some(k=>t.touches[k]?.length)&&
		!r.signals.some(q=>q.items?.some(i=>i.kind===t.kind&&i.id===t.id))&&
		!r.symbols.some(s=>s.edges?.some(i=>t.edges.includes(i))))
	for(const t of free){
		const st=r.staves.find(s=>s.id===only(t.staves))
		if(!st||t.edges.length<3)continue
		const shaft=t.edges.map(i=>g.edges[i])
		const endpoints=shaft.flatMap(e=>[e.a,e.b]).filter(j=>only(arms(j).filter(q=>shaft.includes(q))))
		if(endpoints.length!==2)continue
		for(const j of endpoints){
			const tip=only(endpoints.filter(i=>i!==j))
			if(tip==null||g.nodes[j].masses.length)continue
			const last=only(arms(j).filter(q=>shaft.includes(q))),v=end(last,j)
			if(arms(v).length!==5||g.nodes[v].masses.length)continue
			const prev=only(arms(v).filter(e=>e!==last&&shaft.includes(e)))
			if(!prev||!g.nodes[v].through.some(pair=>pair.includes(prev.id)&&pair.includes(last.id)))continue
			const pair=only(g.nodes[v].through.filter(p=>!p.includes(last.id)))
			if(!pair)continue
			const rails=pair.map(k=>g.edges[k])
			const row=only(st.rows.filter(q=>rails.every(e=>on(e,q))))
			const branch=only(arms(v).filter(q=>!shaft.includes(q)&&!rails.includes(q)))
			if(!branch||!leaf(end(branch,v)))continue
			const inner=only(free.filter(q=>only(q.edges)===branch.id))
			if(!inner)continue
			const sharedRow=only(inner.touches.rows.filter(([s,k])=>s===st.id&&
				t.touches.rows.some(([i,j])=>i===s&&j===k)))
			const sharedLine=only(edges.get(rails[0].id).filter(i=>edges.get(rails[1].id).includes(i)))
			if(!row&&(!sharedRow||sharedLine==null))continue
			const reference=row||st.rows[sharedRow[1]]
			const offset=k=>V(k)-reference.a-reference.b*U(k)
			const dir=Math.sign(offset(j)-offset(v))
			const beyond=(a,e)=>dir*(offset(end(e,a))-offset(a))>0
			const extendsOut=(a,e)=>beyond(a,e)&&dir*(U(end(e,a))-U(a))<0
			if(!extendsOut(v,branch)||dir*(offset(v)-offset(tip))<=0)continue
			const outer=only(free.filter(q=>{
				if(q.edges.length!==2||!g.nodes[j].through.some(p=>q.edges.every(i=>p.includes(i))))return false
				const pair=q.edges.map(k=>g.edges[k])
				return pair.every(e=>arms(j).includes(e)&&(!leaf(end(e,j))||beyond(j,e)))&&
					pair.some(e=>leaf(end(e,j))&&extendsOut(j,e))
			}))
			if(!outer)continue
			const tail=only(outer.edges.map(i=>g.edges[i]).filter(e=>leaf(end(e,j))&&extendsOut(j,e)))
			if(!tail)continue
			const outside=st.rows.every(q=>dir*(V(j)-q.a-q.b*U(j))>0)
			const ledger=outside&&only(free.filter(q=>q!==outer&&q.edges.length===2&&
				q.edges.every(k=>arms(j).includes(g.edges[k])&&leaf(end(g.edges[k],j)))&&
				g.nodes[j].through.some(pair=>q.edges.every(k=>pair.includes(k)))&&
				q.edges.some(k=>U(end(g.edges[k],j))<U(j))&&q.edges.some(k=>U(end(g.edges[k],j))>U(j))))
			const proof=[...shaft,...rails,branch,...outer.edges.map(i=>g.edges[i]),...(ledger?.edges||[]).map(i=>g.edges[i])]
			if(!proof.every(e=>supported([e],g.nodes,im)))continue
			out.push({ledger:ledger?.id??null,shaft:t.id,staff:st.id,tip,base:j,heads:[branch.id,tail.id],strokes:[inner.id,outer.id],
				lineIds:edges.get(prev.id).filter(k=>!st.rows.some(row=>row.lineIds.includes(k))),edges:proof.map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.edges.some(k=>p.edges.includes(k))))
}
function apply({res,relations:r},p){
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const shared={hypothesis:true,staff:p.staff,source:'pen-paired-leaves'}
	const id=next(r.stems),a=res.graph.nodes[p.tip],b=res.graph.nodes[p.base],heads=[]
	const stroke=k=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===k)
	stroke(p.shaft).assignedStem=id
	for(const [k,i] of p.heads.entries()){
		const points=res.graph.edges[i].points,[x,y]=points[Math.floor(points.length/2)],head=next(r.heads)
		heads.push(head)
		stroke(p.strokes[k]).touches.heads.push(head)
		r.heads.push({...shared,id:head,x,y,size:[0,0],stems:[id],duration:null,pos:null,alternatives:[{fill:'unresolved'}]})
		r.links.headStem.push({stemId:id,headId:head,contact:'branch',hypothesis:true})
	}
	if(p.ledger!==null){
		const ledger=stroke(p.ledger)
		ledger.class='linie-suplimentară'
		ledger.hypothesis=true
		ledger.ledgerHeads=[heads[1]]
	}
	r.stems.push({...shared,id,heads,lineIds:p.lineIds,beams:[],beamCount:0,alternatives:[],
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:[b.x,b.y],freePoint:[a.x,a.y]})
	r.signals.push({...shared,kind:'acord-ambiguu',heads,stems:[id],proof:p})
}
module.exports={candidates,apply}
