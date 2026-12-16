'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at}=primitives(res),out=[]
	const dot=([a,b],[x,y])=>a*x+b*y
	const U=p=>dot(r.frame.d,p),V=p=>dot(r.frame.n,p)
	const side=(p,row)=>Math.sign(V(p)-row.a-row.b*U(p))
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const n of g.nodes){
		const arms=at.get(n.id)||[]
		if(n.masses.length||![3,4].includes(arms.length))continue
		const tip=e=>g.nodes[other(e,n.id)]
		const loose=e=>!tip(e).masses.length&&at.get(tip(e).id)?.length===1
		const tied=arms.filter(e=>!loose(e))
		if(arms.some(e=>used.has(e.id))||tied.length>1||tied.some(e=>!tip(e).masses.length))continue
		const points=arms.flatMap(e=>e.points)
		for(const s of r.stems){
			if(s.heads.length||!s.headPoint||!s.freePoint)continue
			const group=r.beams.filter(b=>s.beams.includes(b.id)&&b.stems.includes(s.id)&&
				b.stems.some(i=>r.stems.some(t=>t.id===i&&t.beams.includes(b.id)&&t.heads.length)))
			if(!group.length)continue
			const u=U(s.headPoint),dir=Math.sign(V(s.headPoint)-V(s.freePoint))
			const st=r.staves.find(t=>t.id===s.staff)
			if(!st||!dir||!st.rows.every(row=>points.every(p=>side(p,row)===dir)))continue
			const neighbor=r.staves[r.staves.indexOf(st)+dir]
			if(neighbor&&!neighbor.rows.every(row=>points.every(p=>side(p,row)===-dir)))continue
			if(!points.every(p=>dir*(V(p)-V(s.headPoint))>0))continue
			for(const pair of n.through){
				const rails=arms.filter(e=>pair.includes(e.id))
				const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges.length===pair.length&&
					pair.every(i=>t.edges.includes(i))&&t.assignedStem==null&&(!t.class||t.class==='linie-suplimentară'))
				if(strokes.length!==1)continue
				if(!rails.every(loose))continue
				const ends=rails.map(e=>U(xy(tip(e))))
				const lo=Math.min(...ends),hi=Math.max(...ends)
				if(!(lo<u&&u<hi))continue
				if(r.stems.some(t=>t!==s&&group.some(b=>b.stems.includes(t.id))&&t.headPoint&&lo<=U(t.headPoint)&&U(t.headPoint)<=hi))continue
				const branches=arms.filter(e=>!pair.includes(e.id))
				if(!branches.some(loose))continue
				if(branches.length===2){
					const sides=branches.map(e=>Math.sign(V(xy(tip(e)))-V(xy(n))))
					if(sides[0]*sides[1]!==-1)continue
				}
				if(!arms.every(e=>supported([e],g.nodes,im)))continue
				out.push({stem:s.id,staff:s.staff,node:n.id,edges:arms.map(e=>e.id),pair,ledger:strokes[0].id,branches:branches.map(e=>e.id),dir,beams:group.map(t=>t.id)})
			}
		}
	}
	return matching(out,p=>V(xy(g.nodes[p.node])))
}
// An alternating choice of owners is not evidence for either one.
// Only compare opposed staves when their candidates share a component.
function matching(options,height){
	const pending=new Set(options),result=[]
	while(pending.size){
		const component=new Set([pending.values().next().value])
		for(const p of component){
			pending.delete(p)
			for(const q of pending)if(p.stem===q.stem||p.node===q.node)component.add(q)
		}
		const stems=[...new Set([...component].map(p=>p.stem))]
		let common
		function visit(chosen){
			if(common?.length===0)return
			if(chosen.length===stems.length){
				common=common?common.filter(p=>chosen.includes(p)):chosen
				return
			}
			for(const p of component){
				if(p.stem!==stems[chosen.length])continue
				if(chosen.some(q=>q.node===p.node||q.dir!==p.dir&&q.staff!==p.staff&&
					p.dir*(height(p)-height(q))>=0))continue
				visit([...chosen,p])
			}
		}
		visit([])
		result.push(...common||[])
	}
	return result
}
function apply({res,relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),id=1+Math.max(-1,...r.heads.map(t=>t.id))
	const branch=res.graph.edges[p.branches[0]].points
	const [x,y]=p.branches.length===1?branch[Math.floor(branch.length/2)]:xy(res.graph.nodes[p.node])
	const shared={hypothesis:true,staff:p.staff,source:'pen-loose-fork'}
	r.heads.push({...shared,id,x,y,stems:[s.id],size:[0,0],pos:null,duration:null,alternatives:[{fill:'unresolved'}]})
	s.heads.push(id)
	r.links.headStem.push({stemId:s.id,headId:id,contact:'gap',hypothesis:true})
	const ledger=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.ledger)
	const prior=structuredClone(ledger)
	ledger.class='linie-suplimentară'
	ledger.ledgerHeads=[...ledger.ledgerHeads||[],id]
	ledger.hypothesis=true
	r.signals.push({...shared,kind:'cap-ambiguu',heads:[id],stems:[s.id],proof:p,prior})
}
module.exports={candidates,apply,matching}
