'use strict'
// Equal-time partitions of whole connected blocks. The witness is a
// partition, not a claim about onset order or the identity of a voice.
function partitions(blocks){
	if(!blocks.length||blocks.some(t=>t.ticks<=0n))throw Error('Expected positive durations')
	const items=[...blocks].sort((a,b)=>a.ticks>b.ticks?-1:a.ticks<b.ticks?1:0)
	const total=items.reduce((s,t)=>s+t.ticks,0n),out=[]
	for(let n=1;n<=items.length;n++){
		if(total%BigInt(n))continue
		const target=total/BigInt(n)
		if(target<items[0].ticks)break
		const loads=Array(n).fill(0n),voices=loads.map(()=>[]),dead=new Set()
		function visit(k){
			if(k===items.length)return true
			const key=k+':'+[...loads].sort().join()
			if(dead.has(key))return false
			const tried=new Set()
			for(const [j,v] of loads.entries()){
				if(tried.has(v)||v+items[k].ticks>target)continue
				tried.add(v)
				loads[j]+=items[k].ticks
				voices[j].push(items[k].ids)
				if(visit(k+1))return true
				voices[j].pop()
				loads[j]=v
			}
			dead.add(key)
			return false
		}
		if(visit(0))out.push({ticks:String(target),voices:voices.map(v=>v.flat())})
	}
	return out
}
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function side(m,staff,events,completeMono=false){
	const parts=m.independent.filter(c=>c.ids.some(i=>events.includes(i)))
	const ids=sorted(parts.flatMap(c=>c.ids)),rows=parts.flatMap(c=>c.rows.map(i=>m.rows[i]))
	const selected=new Map(),options=[]
	// Retained marginals cannot be combined unless all incidences agree.
	function walk(k){
		if(k<ids.length){
			const id=ids[k]
			for(const a of m.vars[id].retained){
				selected.set(id,a)
				walk(k+1)
			}
			return
		}
		const parent=new Map()
		function root(id){
			while(parent.has(id))id=parent.get(id)
			return id
		}
		for(const row of rows){
			if(row.terms.reduce((s,t)=>s+BigInt(t.values[selected.get(t.id)]),0n)!==BigInt(row.target))return
			const [stem,...beams]=row.terms
			for(const t of beams)if(BigInt(t.values[selected.get(t.id)])!==0n){
				const a=root(stem.id),b=root(t.id)
				if(a!==b)parent.set(a,b)
			}
		}
		const blocks=new Map()
		for(const id of events){
			if(m.vars[id].choices[selected.get(id)].reading==='unassigned')continue
			const key=root(id)
			if(!blocks.has(key))blocks.set(key,{ids:[],ticks:0n})
			const b=blocks.get(key)
			b.ids.push(id)
			b.ticks+=BigInt(m.vars[id].choices[selected.get(id)].ticks)
		}
		if(!blocks.size)return
		const picks=ids.map(i=>selected.get(i))
		if(completeMono){
			const all=[...blocks.values()]
			if(all.flatMap(b=>b.ids).length===events.length)
				options.push({ticks:String(all.reduce((sum,b)=>sum+b.ticks,0n)),voices:[events],picks})
		}else for(const p of partitions([...blocks.values()]))options.push({...p,picks})
	}
	walk(0)
	return {staff,events,ids,options}
}
// Exact natural join. Each side includes the whole incidence closure, so
// a shared beam or an event outside the interval must agree on both sides.
function join(sides,mono=false){
	const out=[],times=new Set(sides[0].options.map(t=>t.ticks))
	for(const ticks of times){
		const choices=sides.map(s=>s.options.flatMap((o,i)=>o.ticks===ticks&&(!mono||o.voices.length===1)?[i]:[]))
		if(choices.some(a=>!a.length))continue
		const order=choices.map((_,i)=>i).sort((a,b)=>choices[a].length-choices[b].length)
		const witness=[]
		function visit(k,used){
			if(k===order.length)return true
			const j=order[k],s=sides[j]
			for(const i of choices[j]){
				const o=s.options[i]
				if(s.ids.some((id,t)=>used.has(id)&&used.get(id)!==o.picks[t]))continue
				const next=new Map(used)
				s.ids.forEach((id,t)=>next.set(id,o.picks[t]))
				witness[j]=i
				if(visit(k+1,next))return true
			}
			return false
		}
		if(visit(0,new Map()))out.push({ticks,witness})
	}
	return out
}
function analyze(m){
	const sides=[],pairs=[],groups=new Map(),keys=new Map()
	for(const [index,s] of m.spans.entries()){
		if(s.reasons.length)continue
		const key=s.bars.join()
		if(!groups.has(key))groups.set(key,{bars:s.bars,sides:new Set()})
		const local=s.staves.map(staff=>{
			const events=s.events.filter(i=>m.vars[i].staff===staff)
			const k=key+'/'+staff
			if(!keys.has(k)){
				keys.set(k,sides.length)
				sides.push({...side(m,staff,events),bars:s.bars})
			}
			const id=keys.get(k)
			if(sides[id].events.join()!==events.join())throw Error('Inconsistent interval')
			groups.get(key).sides.add(id)
			return id
		})
		const parts=local.map(i=>sides[i])
		pairs.push({index,sides:local,mono:join(parts,true),common:join(parts)})
	}
	const systems=[...groups.values()].map(g=>{
		const ids=[...g.sides],parts=ids.map(i=>sides[i])
		return {bars:g.bars,sides:ids,mono:join(parts,true),common:join(parts)}
	})
	return {status:'conditional',reconstructed:false,unit:m.unit,sides,pairs,systems,
		assumptions:[...m.assumptions.filter(t=>t!=='one-voice-per-staff'),'complete-voices','active-beam-in-one-voice','local-interval-only']}
}
module.exports={partitions,side,join,analyze}
