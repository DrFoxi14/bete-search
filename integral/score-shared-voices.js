'use strict'
// Conditional on two uninterrupted voices sharing successive onsets.
// The release times after the last common onset remain independent.
function solve(m,group){
	const ids=(kind,refs)=>refs.map(ref=>{
		const id=m.vars.findIndex(v=>v.kind===kind&&v.ref===ref)
		if(id<0)throw Error('Missing incidence variable')
		return id
	})
	const beams=ids('beam',group.beams)
	const pairs=group.pairs.map(t=>ids('stem',t.stems))
	const vars=[...beams,...pairs.flat()],values=new Map(),solutions=[]
	const rows=m.rows.filter(r=>r.kind==='incidence'&&r.terms.some(t=>vars.includes(t.id)))
	if(new Set(vars).size!==vars.length||rows.length!==pairs.length*2||
		rows.some(r=>r.terms.some(t=>!vars.includes(t.id))))throw Error('Incomplete incidence closure')
	const choice=id=>m.vars[id].choices[values.get(id)]
	function visit(k){
		for(const row of rows){
			if(row.terms.every(t=>values.has(t.id))&&row.terms.reduce((s,t)=>s+BigInt(t.values[values.get(t.id)]),0n)!==BigInt(row.target))return
		}
		if(k<vars.length){
			const id=vars[k]
			for(const j of m.vars[id].retained){
				values.set(id,j)
				visit(k+1)
			}
			values.delete(id)
			return
		}
		const events=[]
		let time=0n
		for(const [i,pair] of pairs.entries()){
			const ticks=pair.map(id=>choice(id).ticks)
			if(ticks.some(t=>BigInt(t)<=0n)||i+1<pairs.length&&BigInt(ticks[0])!==BigInt(ticks[1]))return
			events.push({head:group.pairs[i].head,onset:String(time),ticks,
				counts:pair.map(id=>choice(id).count),unlinked:pair.map(id=>choice(id).unlinked||0)})
			time+=BigInt(ticks[0])
		}
		solutions.push({picks:vars.map(i=>values.get(i)),events,
			acrossPaper:beams.flatMap(i=>choice(i).acrossPaper||[])})
	}
	visit(0)
	return {conditional:true,unit:m.unit,vars,solutions,assumptions:['shared-onsets','no-intervening-events','no-tuplets']}
}
module.exports={solve}
