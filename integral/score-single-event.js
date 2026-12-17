'use strict'
// One event per supported interval, no reuse of an individual head.
// A null resource is a rest specific to its own interval.
function supportedChoices(rows){
	function possible(fixed,token){
		const owner=new Map()
		function augment(i,seen){
			for(const t of rows[i]){
				if(t===null)return true
				if(t===token||seen.has(t))continue
				seen.add(t)
				if(!owner.has(t)||augment(owner.get(t),seen)){
					owner.set(t,i)
					return true
				}
			}
			return false
		}
		return rows.every((_,i)=>i===fixed||augment(i,new Set()))
	}
	return rows.map((row,i)=>row.filter(t=>possible(i,t)))
}
function singleEvent(r,m,model,intervals){
	const domains=model.contours?.domains||[]
	const slots=[]
	for(const [index,s] of intervals.entries()){
		const heads=new Set()
		for(const t of s.open){
			if(t.reason!=='head-ownership')continue
			const h=r.heads.find(h=>h.id===t.ref)
			if(h?.hollow&&h.staff===s.staff&&!h.stems.length)heads.add(h.id)
		}
		for(const d of domains)if(d.choices.some(c=>c.staff===s.staff&&c.bars?.join()===s.bars.join()&&
			c.placements.some(p=>p.option===null)))heads.add(d.head)
		const resources=[...heads]
		if(s.measureRest)resources.push(null)
		if(resources.length)slots.push({index,resources})
	}
	const groups=[],pending=new Set(slots)
	for(const first of pending){
		const group=[first]
		pending.delete(first)
		for(const slot of group)for(const other of pending){
			if(!slot.resources.some(t=>t!==null&&other.resources.includes(t)))continue
			group.push(other)
			pending.delete(other)
		}
		const allowed=supportedChoices(group.map(t=>t.resources))
		groups.push(group.map((s,i)=>({...s,allowed:allowed[i]})))
	}
	return {conditional:true,reconstructed:false,assumptions:['one-event-per-supported-interval','distinct-heads','undotted-whole-or-measure-rest'],
		wholeTicks:String(4n*BigInt(m.unit)),groups}
}
module.exports={singleEvent,supportedChoices}
