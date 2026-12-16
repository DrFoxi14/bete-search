'use strict'
const {sequence}=require('./score-ordered')
const {lanes}=require('./pen-gap-voices')
// Enumerate the unpartitioned incidence witnesses. Repartition before
// comparing totals so that a voice between staves is counted only once.
function trial(r,m,v,id){
	const system=v.systems[id],sides=system.sides.map(i=>v.sides[i])
	if(sides.length!==2)return
	const ids=sides.flatMap(s=>s.events)
	if(new Set(ids).size!==ids.length)return
	const rests=ids.filter(i=>m.vars[i].kind==='rest')
	if(rests.some(i=>!r.symbols.some(s=>s.id===m.vars[i].ref&&s.source==='pen-gap-turn')))return
	const stems=ids.filter(i=>m.vars[i].kind==='stem')
	if(stems.length+rests.length!==ids.length)return
	const layout=lanes(r,sides.map(s=>s.staff),stems.map(i=>m.vars[i].ref))
	if(!layout)return
	const groups=layout.groups.map(group=>group.map(ref=>stems.find(i=>m.vars[i].ref===ref)))
	if(rests.length){
		layout.interstaffRests=rests.map(i=>m.vars[i].ref)
		groups[1].push(...rests)
	}
	const options=sides.map(s=>s.options.filter(t=>t.voices.length===1))
	const found=new Map()
	for(const a of options[0])for(const b of options[1]){
		const picks=new Map(sides[0].ids.map((i,k)=>[i,a.picks[k]]))
		if(sides[1].ids.some((i,k)=>picks.has(i)&&picks.get(i)!==b.picks[k]))continue
		sides[1].ids.forEach((i,k)=>picks.set(i,b.picks[k]))
		const choice=i=>m.vars[i].choices[picks.get(i)]
		if(ids.some(i=>choice(i).reading==='unassigned'||choice(i).revise?.length||choice(i).unlinked))continue
		const totals=groups.map(group=>String(group.reduce((sum,i)=>sum+BigInt(choice(i).ticks),0n)))
		if(new Set(totals).size!==1)continue
		const ticks=totals[0]
		const voices=groups.map(group=>sequence(m,{ids:group},{ticks,voices:[group],picks:group.map(i=>picks.get(i))}))
		if(voices.some(t=>!t))continue
		found.set(JSON.stringify(voices),{ticks,voices,picks:[...picks]})
	}
	return {id,bars:system.bars,layout,solutions:[...found.values()],conditional:true,reconstructed:false}
}
// Test the same total as earlier, disjoint readings in the same system.
// Intervening measures may be open. The extra condition is never implicit.
function continuation(v,chains,t){
	const chain=chains.find(c=>c.pending.includes(t.id))
	if(!chain||!t.solutions.length)return null
	const timeline=v.timeline.chains.find(c=>c.ids.includes(t.id))
	const before=new Set([t.bars[0]])
	for(const j of before)for(const [a,b] of timeline.links)if(b===j)before.add(a)
	const sources=chain.readings.filter(q=>{
		const s=v.systems[q.id]
		return before.has(s.bars[1])&&s.sides.length===2&&s.sides.every(i=>t.layout.staves.includes(v.sides[i].staff))
	})
	const totals=new Set(sources.map(q=>q.result.witnesses[0].ticks))
	if(totals.size!==1)return null
	const [ticks]=totals,indices=[]
	for(const [i,s] of t.solutions.entries()){
		if(s.ticks!==ticks)continue
		const picks=new Map(s.picks)
		const compatible=chain.witnesses.some(w=>w.intervals.every((a,k)=>{
			if(!sources.some(q=>q.id===chain.ids[k]))return true
			return v.systems[chain.ids[k]].sides.every((j,h)=>{
				const side=v.sides[j],option=side.options[a.options[h]]
				return !side.events.some(id=>picks.has(id))&&side.ids.every((id,n)=>!picks.has(id)||picks.get(id)===option.picks[n])
			})
		}))
		if(compatible)indices.push(i)
	}
	return {ticks,indices,prior:sources.map(q=>q.id),assumptions:['same-meter-across-open-measures','complete-voices','gap-as-separate-voice']}
}
module.exports={trial,continuation}
