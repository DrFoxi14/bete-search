'use strict'
const {blocksFor}=require('./score-voice-forks')
const {witnesses}=require('./pen-triple')
// Each branch uses a common clock of three subticks per nominal tick.
// Each mark may stay unused or have one owner across competing sides.
function timeline(events,groups){
	const active=new Set(groups.flatMap(g=>g.events))
	let time=0n
	const sequence=events.map(e=>{
		const onset=String(time),ticks=BigInt(e.ticks)*(active.has(e.id)?2n:3n)
		time+=ticks
		return {id:e.id,onset,ticks:String(ticks)}
	})
	return {ticks:String(time),sequence}
}
function assignments(sets){
	const out=[],selected=[],used=new Set()
	function visit(i){
		if(i===sets.length){
			out.push(selected.slice())
			return
		}
		visit(i+1)
		for(const t of sets[i]){
			if(used.has(t.pixel)||selected.some(q=>q.events.some(id=>t.events.includes(id))))continue
			selected.push(t)
			used.add(t.pixel)
			visit(i+1)
			used.delete(t.pixel)
			selected.pop()
		}
	}
	visit(0)
	return out
}
function triplets(r,im,m,model){
	const marks=witnesses(r,im)
	const rows=m.rows.filter(t=>t.kind==='incidence'),sides=[]
	for(const [index,s] of model.sides.entries()){
		const groups=[]
		for(const [id,t] of marks.entries()){
			if(t.staff!==s.staff||t.holes||t.neighbors.length)continue
			const events=s.events.filter(i=>m.vars[i].kind==='stem'&&t.stems.includes(m.vars[i].ref))
			if(events.length!==3||s.events.indexOf(events[2])-s.events.indexOf(events[0])!==2)continue
			const beam=m.vars.findIndex(v=>v.kind==='beam'&&v.ref===t.beam)
			if(!s.ids.includes(beam))continue
			groups.push({id,events,beam,pixel:t.pixel})
		}
		if(!groups.length)continue
		const readings=[]
		for(const {option,events} of s.readings){
			const choice=s.options[option],blocks=blocksFor(s,choice,rows)
			const byBeam=new Map()
			for(const t of groups){
				const q=m.vars[t.beam].choices[choice.picks[s.ids.indexOf(t.beam)]]
				if(!q.take||q.omitStem!=null||q.splice||q.acrossPaper)continue
				const block=blocks[s.events.indexOf(t.events[0])]
				if(blocks.filter(i=>i===block).length!==3||!t.events.every(i=>blocks[s.events.indexOf(i)]===block))continue
				const trio=events.filter(e=>t.events.includes(e.id))
				if(trio.length!==3||!trio.every(e=>e.ticks===trio[0].ticks&&BigInt(e.ticks)>0n))continue
				if(!byBeam.has(t.beam))byBeam.set(t.beam,[])
				byBeam.get(t.beam).push(t)
			}
			const variants=assignments([...byBeam.values()]).map(a=>({marks:a.map(t=>t.id),...timeline(events,a)}))
			readings.push({option,variants})
		}
		if(readings.some(t=>t.variants.length>1))sides.push({index,groups,readings})
	}
	// Join only sides competing for the same physical mark. A side can
	// contain several beams. Keep every option and every no-mark branch.
	const components=[],seen=new Set()
	for(const side of sides){
		if(seen.has(side))continue
		const members=new Set([side])
		for(const a of members){
			seen.add(a)
			for(const b of sides)if(a.groups.some(t=>b.groups.some(q=>q.pixel===t.pixel)))members.add(b)
		}
		const indices=[...members].map(t=>t.index)
		const sets=[...members].map(t=>t.readings.flatMap(({option,variants})=>variants.map((v,i)=>({
			option,variant:i,pixels:v.marks.map(j=>marks[j].pixel)
		}))))
		const choices=[],path=[],used=new Set()
		function visit(i){
			if(i===sets.length){
				choices.push(path.slice())
				return
			}
			for(const q of sets[i]){
				if(q.pixels.some(p=>used.has(p)))continue
				path.push([q.option,q.variant])
				for(const p of q.pixels)used.add(p)
				visit(i+1)
				for(const p of q.pixels)used.delete(p)
				path.pop()
			}
		}
		visit(0)
		components.push({indices,choices})
	}
	return {conditional:true,reconstructed:false,unit:String(BigInt(m.unit)*3n),marks,sides,components,
		assumptions:['local-monophony','complete-listed-events','isolated-mark-may-be-three','equal-beamed-triplet-in-time-of-two','one-owner-per-mark']}
}
module.exports={triplets,timeline,assignments}
