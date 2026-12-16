'use strict'
const {evidence,chain}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
// Extract an interior span independently. Its enclosing bundle may still
// represent more than one beam and is deliberately not decomposed here.
function inner(ctx,im){
	const {g,r,rows,edges}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set([...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const U=s=>s.freePoint[0]*r.frame.d[0]+s.freePoint[1]*r.frame.d[1]
	const options=[]
	for(const b of r.beams){
		if(b.lineIds.length<2||r.signals.some(t=>t.beamId===b.id||t.beams?.includes(b.id)))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.staff!==ss[0].staff||s.heads.length!==1||s.beams.length!==1||s.beams[0]!==b.id))continue
		if(!r.beamGroups.some(a=>a.length===ss.length&&ss.every(s=>a.includes(s.id))))continue
		ss.sort((a,b)=>U(a)-U(b))
		if(ss.some((s,j)=>j&&U(s)===U(ss[j-1])))continue
		const arms=ss.map(s=>{
			const vs=unique(s.lineIds.flatMap(i=>edges.get(i)).flatMap(ends))
			const tips=vs.filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1])
			return {s,tip:tips.length===1?tips[0]:undefined,shaft:unique(s.lineIds.flatMap(ink))}
		})
		if(arms.some(t=>t.tip===undefined))continue
		for(const line of b.lineIds){
			if(line===b.lineId||used.has(line)||rows.has(line)||r.beams.some(t=>t!==b&&t.lineIds.includes(line)))continue
			const track=ink(line),vs=chain(track)
			if(!vs||!valid(track)||vs.length>=ss.length||track.some(e=>claimed.has(e.id)))continue
			const leaves=vs.filter(v=>incident[v].length===1)
			if(leaves.length!==1)continue
			const [leaf]=leaves
			if(vs[0]===leaf)vs.reverse()
			if(g.nodes[leaf].masses.length!==1)continue
			const mass=g.masses[g.nodes[leaf].masses[0]]
			if(!mass.nodes.includes(leaf)||r.symbols.some(t=>t.masses?.includes(mass.id)))continue
			const terminal=arms.filter(t=>mass.nodes.includes(t.tip)&&incident[t.tip].length===1)
			if(terminal.length!==1||terminal[0].tip===leaf)continue
			const [{tip,s}]=terminal
			const points=[]
			for(const [y,l,h] of mass.runs)for(let x=l;x<=h;x++)points.push([x,y])
			if(!points.length||!continuous([{a:tip,b:leaf,points}],g.nodes,im))continue
			const owners=vs.slice(0,-1).map(v=>arms.filter(a=>a.shaft.some(e=>!track.includes(e)&&ends(e).includes(v))))
			if(owners.some(a=>a.length!==1))continue
			const sequence=[...owners.flat(),...terminal]
			const order=sequence.map(a=>arms.indexOf(a))
			if(order[0]>order.at(-1))order.reverse()
			if(order[0]===0||order.at(-1)===arms.length-1||order.some((i,j)=>j&&i!==order[j-1]+1))continue
			const subset=order.map(i=>ss[i].id)
			// A count contradiction blocks extraction, but cannot create contacts.
			if(ss.some(t=>t.beamCount!==ss[0].beamCount+Number(subset.includes(t.id))))continue
			const bridges=unique(sequence.flatMap((a,j)=>a.shaft.filter(e=>!track.includes(e)&&ends(e).includes(j===vs.length-1?tip:vs[j]))))
			if(!bridges.includes(incident[tip][0])||bridges.some(e=>claimed.has(e.id)||!valid([e])))continue
			const stems=ss.map(t=>t.id)
			options.push({beam:b.id,staff:s.staff,stems,subset,line,tip,leaf,mass:mass.id,terminal:s.id,
				tracks:[track.map(e=>e.id).sort((a,b)=>a-b)],lines:[[line]],bridges:bridges.map(e=>e.id).sort((a,b)=>a-b),rowProof:[]})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.beam===c.beam||t.tracks[0].some(i=>c.tracks[0].includes(i)))))
}
module.exports={inner}
