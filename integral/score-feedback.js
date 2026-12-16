'use strict'
// No meter is inferred. Enumerate sums for a single complete voice,
// preserving correlations between variables sharing incidence equations.
function sums(model,events,required){
	if(new Set(events).size!==events.length||events.some(id=>!model.vars[id]||model.vars[id].kind==='beam'))
		throw Error('Expected distinct rhythmic events')
	if(required&&!events.includes(required.id))throw Error('Missing reference event')
	const parts=model.independent.filter(c=>c.ids.some(i=>events.includes(i)))
	let totals=new Map([[0n,[]]])
	for(const c of parts){
		const choices=new Map(),index=new Map(c.ids.map((i,k)=>[i,k])),picks=[]
		const rows=c.rows.map(i=>model.rows[i])
		function visit(k,sum){
			if(k===c.ids.length){
				if(rows.some(r=>r.terms.reduce((s,t)=>s+BigInt(t.values[picks[index.get(t.id)]]),0n)!==BigInt(r.target)))return
				if(!choices.has(sum))choices.set(sum,c.ids.map((id,j)=>[id,picks[j]]))
				return
			}
			const id=c.ids[k],v=model.vars[id]
			for(const a of v.retained){
				if(required?.id===id&&v.choices[a].reading!==required.reading)continue
				picks[k]=a
				visit(k+1,sum+(events.includes(id)?BigInt(v.choices[a].ticks):0n))
			}
		}
		visit(0,0n)
		const next=new Map()
		for(const [x,a] of totals)for(const [y,b] of choices)if(!next.has(x+y))next.set(x+y,a.concat(b))
		totals=next
	}
	return totals
}
function feedback(model,events,{meter,peer,required}){
	const unit=BigInt(model.unit),local=sums(model,events)
	if(!!meter===!!peer)throw Error('Choose a meter or a parallel interval')
	let targets
	if(meter){
		const [n,d]=meter
		if(![n,d].every(i=>Number.isSafeInteger(i)&&i>0))throw Error('Invalid meter')
		const length=4n*unit*BigInt(n)
		if(length%BigInt(d))throw Error('Meter outside tick grid')
		targets=new Map([[length/BigInt(d),[]]])
	}else{
		const closure=new Set(model.independent.filter(c=>c.ids.some(i=>events.includes(i))).flatMap(c=>c.ids))
		if(peer.some(i=>closure.has(i)))throw Error('Coupled intervals need joint solving')
		targets=sums(model,peer,required)
	}
	const matches=[],requests=[]
	for(const [target,reference] of targets){
		if(!target)continue
		if(local.has(target)){
			matches.push({target:String(target),picks:local.get(target),reference})
			continue
		}
		for(const [total,picks] of local)requests.push({target:String(target),total:String(total),delta:String(target-total),picks,reference})
	}
	return {unit:String(unit),conditional:true,duration:null,matches,requests}
}
module.exports={sums,feedback}
