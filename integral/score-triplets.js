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
// Durations relative to the first stem, independent of bar ownership.
// A shared sign or competing sign remains in the full ownership search.
function fragments(m,marks,rows){
	const out=[]
	for(const [mark,t] of marks.entries()){
		if(t.holes||t.neighbors.length||marks.some(q=>q!==t&&(q.beam===t.beam||q.pixel===t.pixel)))continue
		const beam=m.vars.findIndex(v=>v.kind==='beam'&&v.ref===t.beam)
		if(beam<0||!m.vars[beam].retained?.length)continue
		const ids=t.stems.map(i=>m.vars.findIndex(v=>v.kind==='stem'&&v.ref===i))
		if(ids.some(i=>i<0||m.vars[i].staff!==t.staff||m.vars[i].heads.length!==1))continue
		ids.sort((a,b)=>m.vars[a].lo-m.vars[b].lo)
		if(ids.some((i,j)=>j&&!(m.vars[ids[j-1]].hi<m.vars[i].lo)))continue
		const events=[]
		for(const id of ids){
			const v=m.vars[id],levels=v.retained?.map(i=>v.choices[i])
			if(!levels?.length||levels.some(q=>!q.count||q.unlinked||q.revise?.length||q.flag||q.hollow||q.d))break
			const term=rows.find(row=>row.terms[0].id===id)?.terms.slice(1).find(q=>q.id===beam)
			if(!term||!m.vars[beam].retained.every(i=>BigInt(term.values[i])<0n))break
			if(!levels.every(q=>q.ticks===levels[0].ticks&&BigInt(q.ticks)>0n))break
			events.push({id,ticks:levels[0].ticks})
		}
		if(events.length!==3||!events.every(e=>e.ticks===events[0].ticks))continue
		out.push({mark,origin:null,ordinary:timeline(events,[]),triplet:timeline(events,[{events:ids}])})
	}
	return out
}
function triplets(r,im,m,model,lines){
	return interpret(m,model,witnesses(r,im,lines))
}
function interpret(m,model,marks,repeat=false){
	const rows=m.rows.filter(t=>t.kind==='incidence'),sides=[]
	for(const [index,s] of model.sides.entries()){
		const groups=[]
		for(const [id,t] of marks.entries()){
			if(t.staff!==s.staff||t.holes||(!repeat&&t.neighbors.length))continue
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
	// A repeated pattern only admits a competing interpretation. It
	// does not require the other measure to choose the same duration.
	if(repeat)for(const side of sides){
		const s=model.sides[side.index]
		for(const reading of side.readings){
			const signature=s.readings[reading.option].events.map(e=>e.ticks).join()
			const witnesses=[]
			for(const group of side.groups){
				if(!marks[group.id].neighbors.length)continue
				const position=s.events.indexOf(group.events[0])
				for(const peer of sides){
					const p=model.sides[peer.index]
					if(p.staff!==s.staff||!(p.bars[1]===s.bars[0]||s.bars[1]===p.bars[0]))continue
					for(const other of peer.groups){
						if(marks[other.id].neighbors.length||other.pixel===group.pixel||p.events.indexOf(other.events[0])!==position)continue
						for(const q of peer.readings){
							if(!q.variants.some(v=>v.marks.includes(other.id)))continue
							if(signature!==p.readings[q.option].events.map(e=>e.ticks).join())continue
							witnesses.push({mark:group.id,side:peer.index,option:q.option,peer:other.id})
						}
					}
				}
			}
			reading.witnesses=witnesses
			reading.variants=reading.variants.filter(v=>v.marks.every(i=>!marks[i].neighbors.length||witnesses.some(q=>q.mark===i)))
		}
	}
	if(repeat)for(let i=sides.length-1;i>=0;i--){
		const side=sides[i]
		const active=new Set(side.readings.flatMap(t=>t.variants.flatMap(q=>q.marks)))
		side.groups=side.groups.filter(t=>active.has(t.id))
		if(!active.size)sides.splice(i,1)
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
	return {conditional:true,reconstructed:false,unit:String(BigInt(m.unit)*3n),marks,sides,components,fragments:fragments(m,marks,rows),
		assumptions:['local-monophony','complete-listed-events','isolated-mark-may-be-three','equal-beamed-triplet-in-time-of-two','one-owner-per-mark']}
}
module.exports={interpret,triplets,timeline,assignments,fragments}
