'use strict'
const assert=require('assert/strict')
const sorted=xs=>[...xs].sort((a,b)=>a-b)
function same(xs,ys){
	const expected=sorted(ys)
	return xs.length===ys.length&&sorted(xs).every((x,i)=>x===expected[i])
}
function components(byId,cases){
	const targets=cases.filter(c=>c.mask==='overlap'&&c.beams.length)
	return connected(byId,targets)
}
function connected(byId,targets){
	const seen=new Set(),out=[]
	for(const c of targets){
		if(seen.has(c.head))continue
		const vertices=new Set([c.head]),heads=[],stems=[],beams=[],hs=[],sb=new Set()
		for(const id of vertices){
			const n=byId.get(id)
			if(n.cls.startsWith('notehead')){
				heads.push(id)
				seen.add(id)
				const st=n.out.filter(i=>byId.get(i).cls==='stem')
				const bm=n.out.filter(i=>byId.get(i).cls==='beam')
				for(const j of [...st,...bm])vertices.add(j)
				for(const s of st){
					hs.push([id,s])
					for(const b of bm)sb.add(s+':'+b)
				}
			}else{
				(n.cls==='beam'?beams:stems).push(id)
				for(const j of n.in)if(byId.get(j).cls.startsWith('notehead'))vertices.add(j)
			}
		}
		out.push({heads,stems,beams,hs,sb:[...sb].map(k=>k.split(':').map(Number)),
			targets:targets.filter(t=>vertices.has(t.head)).map(t=>t.stem)})
	}
	return out
}

// Compare the entire connected component including its external boundary.
// A correct local coincidence is insufficient if another relation escapes.
function status(group,relations,{trace:t,e}){
	const h=new Map(t.heads),s=new Map(t.stems),b=new Map(t.beams)
	const hs=group.hs.filter(pair=>e.headStem.foundIds.includes(pair.join(':')))
	const sb=group.sb.filter(pair=>e.stemBeam.foundIds.includes(pair.join(':')))
	const heads=group.heads.filter(i=>t.heads.some(([,g])=>g===i))
	const stems=group.stems.filter(i=>t.stemIds.includes(i))
	const beams=group.beams.filter(i=>e.beams.foundIds.includes(i))
	const matches=relations.beamGroups.filter(ids=>ids.some(i=>group.stems.includes(s.get(i))))
	const chosen=matches[0]||[]
	const local=relations.stems.filter(v=>group.stems.includes(s.get(v.id)))
	const bars=relations.beams.filter(v=>b.get(v.id)?.some(j=>group.beams.includes(j)))
	const notes=relations.heads.filter(v=>group.heads.includes(h.get(v.id)))
	const complete=same(notes.map(v=>h.get(v.id)),group.heads)&&heads.length===group.heads.length&&stems.length===group.stems.length&&beams.length===group.beams.length&&
		hs.length===group.hs.length&&sb.length===group.sb.length&&matches.length===1&&same(chosen.map(i=>s.get(i)),group.stems)&&
		same(local.map(v=>s.get(v.id)),group.stems)&&bars.length===group.beams.length&&
		same(bars.flatMap(v=>b.get(v.id)),group.beams)&&bars.every(v=>b.get(v.id).length===1)&&
		local.every(v=>{
			const id=s.get(v.id),notes=group.hs.filter(a=>a[1]===id).map(a=>a[0])
			const expected=group.sb.filter(a=>a[0]===id).map(a=>a[1])
			return same(v.heads.map(i=>h.get(i)),notes)&&v.beamCount===expected.length&&
				same(v.beams.map(i=>b.get(i)?.[0]),expected)&&
				same(relations.links.headStem.filter(a=>a.stemId===v.id).map(a=>h.get(a.headId)),notes)&&
				same(relations.links.beamStem.filter(a=>a.stemId===v.id).map(a=>b.get(a.beamId)?.[0]),expected)
		})&&bars.every(v=>{
			const expected=group.sb.filter(a=>a[1]===b.get(v.id)[0]).map(a=>a[0])
			return same(v.stems.map(i=>s.get(i)),expected)&&
				same(relations.links.beamStem.filter(a=>a.beamId===v.id).map(a=>s.get(a.stemId)),expected)
		})&&
		notes.every(v=>{
			const expected=group.hs.filter(a=>a[0]===h.get(v.id)).map(a=>a[1])
			return same(v.stems.map(i=>s.get(i)),expected)&&
				same(relations.links.headStem.filter(a=>a.headId===v.id).map(a=>s.get(a.stemId)),expected)
		})
	return {heads,stems,beams,hs,sb,complete}
}
function audit(byId,cases,base,next,before,after,added,includeCompanions=false){
	const groups=components(byId,cases)
	for(const group of groups){
		group.before=status(group,base.relations,before)
		group.after=status(group,next.relations,after)
		if(group.targets.some(i=>added.includes(i)))assert(group.after.complete,'incomplete group '+group.heads)
	}
	for(const i of added)assert(groups.some(g=>g.targets.includes(i)||(includeCompanions&&g.after.complete&&g.stems.includes(i)&&g.targets.every(j=>added.includes(j)))),'outside target group '+i)
	return groups
}
function beamAudit(byId,base,next,before,after,added){
	const targets=[]
	for(const id of added){
		const notes=byId.get(id).in.filter(i=>byId.get(i).cls.startsWith('notehead'))
		assert(notes.length)
		for(const head of notes)for(const stem of byId.get(head).out.filter(i=>byId.get(i).cls==='stem'))targets.push({head,stem})
	}
	const groups=connected(byId,targets)
	for(const group of groups){
		group.targets=group.beams.filter(id=>added.includes(id))
		group.before=status(group,base.relations,before)
		group.after=status(group,next.relations,after)
		assert(group.after.complete,'incomplete beam component '+group.beams)
		assert(same(group.before.stems,group.stems)&&same(group.before.heads,group.heads))
	}
	assert(same(groups.flatMap(g=>g.targets),added))
	return groups
}
module.exports={components,status,audit,beamAudit,connected}
