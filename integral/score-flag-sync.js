'use strict'
// Project complete readings, never a Cartesian product of individual flags.
// For each common duration keep every full local witness on every staff.
function flagSync(r,m,model){
	const flags=r.signals.filter(t=>t.kind==='steag-ambiguu')
	const claims=new Map()
	for(const [id,v] of m.vars.entries()){
		if(v.kind!=='stem')continue
		const a=flags.filter(t=>t.stems?.includes(v.ref))
		if(a.length!==1)continue
		const [t]=a
		if(t.stems.length!==1||!t.flags||!t.items?.length||t.priorLevel!=null)continue
		if(t.items.some(k=>flags.some(b=>b!==t&&b.items?.some(j=>j.kind===k.kind&&j.id===k.id))))continue
		if(v.retained.some(i=>v.choices[i].flag===t.flags))claims.set(id,t.flags)
	}
	const groups=[]
	for(const g of model.parallel){
		if(g.ids.length<2)continue
		const sides=g.ids.map(index=>{
			const s=model.sides[index]
			const required=s.events.filter(i=>claims.has(i)).map(id=>({id,flag:claims.get(id)}))
			const options=s.readings.filter(t=>required.every(({id,flag})=>{
				const e=t.events.find(q=>q.id===id)
				return e&&m.vars[id].choices[e.pick].flag===flag
			})).map(t=>t.option)
			return {index,required,options}
		})
		if(!sides.some(t=>t.required.length))continue
		const support=g.ticks.flatMap(ticks=>{
			const witnesses=sides.map(t=>t.options.filter(i=>model.sides[t.index].options[i].ticks===ticks))
			return witnesses.every(a=>a.length)?[{ticks,witnesses}]:[]
		})
		for(const [k,t] of sides.entries()){
			const s=model.sides[t.index]
			t.rests=[]
			for(const id of s.events.filter(i=>m.vars[i].kind==='rest')){
				const units=o=>m.vars[id].choices[s.options[o].picks[s.ids.indexOf(id)]].restUnits
				const available=[...new Set(t.options.map(units).filter(Boolean))]
				if(available.length<2)continue
				t.rests.push({id,alternatives:available.map(value=>({value,local:t.options.filter(o=>units(o)===value),
					common:support.filter(a=>a.witnesses[k].some(o=>units(o)===value)).map(a=>a.ticks)}))})
			}
		}
		groups.push({bars:model.sides[g.ids[0]].bars,sides,support})
	}
	return {conditional:true,reconstructed:false,unit:m.unit,assumptions:['complete-local-monophony','equal-time-between-common-bars','accept-single-owner-flags'],groups}
}
module.exports={flagSync}
