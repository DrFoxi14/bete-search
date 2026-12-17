'use strict'
const {local}=require('./score-local')
const {project}=require('./score-system-bars')
// A bound applies to the complete incidence component, including optional
// contacts. It never gives a position or a duration to an absent head.
function envelope({relations:r,res},m,part){
	const [dx,dy]=r.frame.d,values=[],lines=new Set()
	const xy=([x,y])=>values.push(x*dx+y*dy)
	function carrier(t){
		xy([t.x1,t.y1])
		xy([t.x2,t.y2])
		for(const p of t.inkPath?.pixels||[])xy(p)
		for(const i of t.lineIds||[])lines.add(i)
	}
	for(const i of part.ids){
		const v=m.vars[i]
		if(!['beam','stem'].includes(v.kind))return null
		const c=(v.kind==='beam'?r.beams:r.stems).find(q=>q.id===v.ref)
		if(!c)return null
		carrier(c)
		if(v.kind==='beam')continue
		if(v.heads.length){
			if(!Number.isFinite(v.lo)||!Number.isFinite(v.hi))return null
			values.push(v.lo,v.hi)
		}
		for(const q of r.signals.filter(t=>t.stems?.includes(v.ref))){
			if(q.source==='pen-reversal'){
				carrier(q.prior.stem)
				xy([q.prior.head.x,q.prior.head.y])
			}
			if(q.source==='pen-anchor')carrier(q.prior)
			if(q.source==='pen-bridge'){
				for(const t of q.prior.stems)carrier(t)
				for(const h of q.prior.heads)xy([h.x,h.y])
			}
		}
	}
	for(const id of lines){
		const line=res.lines.find(t=>t.id===id)
		if(!line?.points.length)return null
		for(const p of line.points)xy(p)
	}
	if(!values.length||!values.every(Number.isFinite))return null
	return values.reduce(([a,b],u)=>[Math.min(a,u),Math.max(b,u)],[Infinity,-Infinity])
}
function separated(input,m,system,marks){
	const r=project(input.relations,system.links),bounds=[],vars=m.vars.slice()
	const open=m.open.map((t,index)=>{
		if(t.range||!['unplaced','chord-ownership','open-bridge','open-anchor'].includes(t.reason))return t
		const id=m.vars.findIndex(v=>v.kind==='stem'&&v.ref===t.ref)
		const v=m.vars[id]
		if(!v||t.staff==null)return t
		if(t.reason==='open-anchor'){
			if(!r.signals.some(q=>['pen-reversal','pen-anchor'].includes(q.source)&&q.stems?.includes(v.ref)))return t
		}else if(v.heads.length||v.staff!==t.staff)return t
		const part=m.independent.find(c=>c.ids.includes(id))
		if(!part)return t
		const range=envelope(input,m,part)
		if(!range)return t
		bounds.push({index,id,component:part.ids,range})
		if(!v.heads.length)vars[id]={...v,lo:range[0],hi:range[1]}
		return {...t,range}
	})
	if(!bounds.length)return null
	const model=local(r,{...m,vars,open})
	model.assumptions.push('continuous-carriers-extend-boundaries','unplaced-attachments-stay-within-observed-component')
	const triplets=require('./score-triplets').interpret(m,model,marks,true)
	triplets.assumptions.push('adjacent-repetition-may-disambiguate-neighboring-ink')
	const audit=[]
	for(const [index,s] of model.sides.entries()){
		const prior=system.model.blocked.find(t=>t.staff===s.staff&&t.bars.join()===s.bars.join())
		if(!prior)continue
		const parallel=model.parallel.find(t=>t.ids.includes(index))
		const uniform=model.uniform.find(t=>t.ids.includes(index))
		audit.push({index,open:prior.open,originalReasons:prior.reasons,certified:false,
			parallelConflict:!parallel.ticks.length,uniformConflict:!uniform.ticks.length})
	}
	return {conditional:true,reconstructed:false,bounds,model,triplets,audit}
}
module.exports={envelope,separated}
