'use strict'
const {side}=require('./score-voices')
const {sequence}=require('./score-ordered')
// The same event cannot be counted on both staves. This branch assigns
// displaced incidence components to the staff of their heads instead.
function ownership(r,m,model){
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	const bars=new Map(r.barlines.map(b=>[b.id,b.U]))
	const conflicts=[]
	for(const [id,v] of m.vars.entries()){
		if(v.kind!=='stem')continue
		const owners=[...new Set(v.heads.map(i=>heads.get(i)?.staff))]
		if(owners.some(i=>i!=null&&i!==v.staff))conflicts.push({id,stem:v.ref,staff:v.staff,owners})
	}
	const intervals=[]
	for(const [index,s] of model.sides.entries()){
		const [lo,hi]=s.bars.map(i=>bars.get(i))
		const pending=conflicts.filter(c=>c.owners.includes(s.staff)&&c.staff!==s.staff&&m.vars[c.id].hi>=lo&&m.vars[c.id].lo<=hi)
		if(!pending.length)continue
		const ids=pending.map(c=>c.id).sort((a,b)=>m.vars[a].lo-m.vars[b].lo||a-b)
		const reasons=[]
		if(pending.some(c=>c.owners.length!==1))reasons.push('split-chord')
		if(ids.some(i=>!(lo<m.vars[i].lo&&m.vars[i].hi<hi)))reasons.push('boundary-contact')
		if(ids.some((i,k)=>k&&m.vars[ids[k-1]].hi>=m.vars[i].lo))reasons.push('overlap')
		const parts=m.independent.filter(c=>c.ids.some(i=>ids.includes(i)))
		if(parts.some(c=>c.ids.some(i=>m.vars[i].kind!=='beam'&&!ids.includes(i))))reasons.push('external-contact')
		const q={index,staff:s.staff,bars:s.bars,ids,reasons}
		intervals.push(q)
		if(reasons.length)continue
		const line=side(m,s.staff,ids,true)
		if(!line.options.length){
			reasons.push('no-complete-reading')
			continue
		}
		q.line=line
		q.readings=line.options.map(o=>{
			const events=sequence(m,line,o)
			if(!events)throw Error('Missing displaced sequence')
			return {events,differences:s.options.map(t=>String(BigInt(t.ticks)-BigInt(o.ticks)))}
		})
	}
	return {conditional:true,reconstructed:false,unit:m.unit,conflicts,intervals,
		assumptions:['head-staff-instead-of-stem-staff','one-separate-voice','compare-complete-voices']}
}
module.exports={ownership}
