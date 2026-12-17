'use strict'
// Force one edge and seek an injective assignment for all other heads.
function feasible(rows,fixed,choice){
	const owners=new Map([[choice.key,fixed]])
	function place(row,seen){
		for(const t of row.options){
			if(t.blockers.length||seen.has(t.key))continue
			seen.add(t.key)
			const other=owners.get(t.key)
			if(!other||(other!==fixed&&place(other,seen))){
				owners.set(t.key,row)
				return true
			}
		}
		return false
	}
	return !choice.blockers.length&&rows.every(row=>row===fixed||place(row,new Set()))
}
function review({relations:r,res},emptyRest={intervals:[]}){
	const trial={conditional:true,reconstructed:false,rows:[],claims:[],
		assumptions:['whole-note-fills-measure','one-voice','complete-bar-boundaries','detected-events-valid','single-rest-evidence-fills-measure']}
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const span=edges=>edges.flatMap(j=>res.graph.edges[j].points.map(U))
	for(const h of r.heads){
		if(h.staff!=null||!h.hollow||h.stems.length||!h.staves?.length)continue
		const signal=r.signals.find(t=>t.kind==='contur-ambiguu'&&t.heads.length===1&&t.heads[0]===h.id)
		const row={head:h.id,options:[],open:[]}
		trial.rows.push(row)
		for(const staff of h.staves){
			const bars=r.barlines.filter(b=>b.staves.includes(staff)).sort((a,b)=>a.U-b.U)
			const xs=signal?.proof?.edges?span(signal.proof.edges):[]
			const i=bars.findIndex(b=>b.U>Math.max(...xs))
			if(!xs.length||i<=0||bars[i-1].U>=Math.min(...xs)){
				row.open.push(staff)
				continue
			}
			const a=bars[i-1],b=bars[i],inside=u=>a.U<u&&u<b.U
			const blockers=[]
			for(const t of r.heads)if(t.staff===staff&&inside(U([t.x,t.y])))blockers.push(['head',t.id])
			for(const t of r.symbols)if(t.staff===staff&&t.kind.startsWith('pauză-')&&span(t.edges).some(inside))blockers.push(['rest',t.id])
			for(const [id,t] of emptyRest.intervals.entries()){
				if(t.staff!==staff||t.bars.length!==2||t.bars[0]!==a.id||t.bars[1]!==b.id)continue
				if(t.measureRest&&t.evidence?.claims.length===1&&!t.evidence.repeats.length&&!t.open.length)
					blockers.push(['measureRest',id])
			}
			row.options.push({staff,bars:[a.id,b.id],key:[staff,a.id,b.id].join('/'),blockers})
		}
	}
	const rows=trial.rows.filter(row=>!row.open.length)
	for(const row of rows){
		row.possible=row.options.filter(t=>feasible(rows,row,t)).map(t=>t.staff)
		if(row.possible.length===1)trial.claims.push({head:row.head,staff:row.possible[0],position:null,duration:null})
	}
	return trial
}
function project(base,trial){
	const r=base.relations,heads=r.heads.slice()
	for(const q of trial.claims){
		const i=heads.findIndex(h=>h.id===q.head),h=heads[i]
		if(!h?.staves?.includes(q.staff)||h.staff!=null||!h.hollow||h.stems.length)throw Error('Stale whole note')
		heads[i]={...h,staff:q.staff,pos:null,duration:null,hypothesis:true}
	}
	return {...base,relations:{...r,heads}}
}
module.exports={review,project,feasible}
