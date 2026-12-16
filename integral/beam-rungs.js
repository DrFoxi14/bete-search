'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function rungs(ctx,im){
	const {g,r,edges,rows}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set([...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const U=s=>s.freePoint[0]*r.frame.d[0]+s.freePoint[1]*r.frame.d[1]
	const options=[]
	for(const b of r.beams){
		if(b.lineIds.length<2||b.stems.length<2||r.signals.some(t=>t.beamId===b.id||t.beams?.includes(b.id)))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.staff!==ss[0].staff||s.heads.length!==1||!s.beams.includes(b.id)))continue
		if(!r.beamGroups.some(a=>a.length===ss.length&&ss.every(s=>a.includes(s.id))))continue
		ss.sort((a,b)=>U(a)-U(b))
		if(ss.some((s,j)=>j&&U(s)===U(ss[j-1])))continue
		const arms=ss.map(s=>{
			const shaft=new Set(s.lineIds.flatMap(i=>edges.get(i)))
			const tips=[...new Set([...shaft].flatMap(ends))].filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1])
			return {shaft,tip:tips.length===1?tips[0]:undefined}
		})
		if(arms.some(t=>t.tip===undefined))continue
		const lanes=[]
		for(const line of b.lineIds){
			if(used.has(line)||rows.has(line)||r.beams.some(t=>t!==b&&t.lineIds.includes(line)))continue
			const es=ink(line),vs=chain(es)
			if(!vs||vs.length!==ss.length||!valid(es)||es.some(e=>claimed.has(e.id)))continue
			lanes.push({line,es,vs},{line,es,vs:vs.slice().reverse()})
		}
		for(const a of lanes)for(const d of lanes){
			if(a.line>=d.line||a.vs.some(v=>d.vs.includes(v)))continue
			const tracks=[...a.es,...d.es],bridges=[],masses=[],gates=[]
			const ok=arms.every(({shaft,tip},j)=>{
				const x=a.vs[j],y=d.vs[j]
				const joins=incident[x].filter(e=>ends(e).includes(y))
				if(!joins.length){
					if(incident[tip].length!==1)return false
					const end=incident[tip][0]
					const inner=end.a+end.b-tip
					if(![x,y].includes(inner))return false
					const outer=inner===x?y:x
					if(!shaft.has(end)||incident[outer].length!==1||!incident[inner].some(e=>e!==end&&shaft.has(e)))return false
					const common=g.nodes[tip].masses.filter(i=>g.nodes[outer].masses.includes(i))
					if(common.length!==1)return false
					const mass=g.masses[common[0]]
					if(mass.nodes.length!==2||![tip,outer].every(i=>mass.nodes.includes(i)))return false
					if(r.symbols.some(t=>t.masses?.includes(mass.id))||r.signals.some(t=>t.items?.some(a=>a.kind==='masă'&&a.id===mass.id)))return false
					const points=[]
					for(const [y,l,h] of mass.runs)for(let x=l;x<=h;x++)points.push([x,y])
					if(!points.length||!require('./beam-sets').continuous([{a:tip,b:outer,points}],g.nodes,im))return false
					masses.push({mass:mass.id,stem:ss[j].id,line:x===outer?a.line:d.line})
					gates.push({stem:ss[j].id,inner,outer})
					bridges.push(end)
					return true
				}
				if(joins.length!==1)return false
				const [join]=joins
				const inner=[x,y].filter(v=>incident[v].some(e=>shaft.has(e)&&e!==join&&!tracks.includes(e)&&(v===tip||!ends(e).includes(tip))))
				if(inner.length!==1)return false
				const outer=inner[0]===x?y:x
				bridges.push(join)
				gates.push({stem:ss[j].id,inner:inner[0],outer})
				if(tip===inner[0])return incident[outer].every(e=>tracks.includes(e)||e===join)
				if(!shaft.has(join))return false
				if(tip===outer)return true
				const tails=incident[tip].filter(e=>shaft.has(e)&&ends(e).includes(outer))
				if(tails.length===1){
					bridges.push(...tails)
					return true
				}
				return false
			})
			if(!ok||!valid([...tracks,...bridges])||bridges.some(e=>claimed.has(e.id)||e.lineIds.some(i=>rows.has(i))))continue
			if(gates.some(t=>a.vs.includes(t.inner)!==a.vs.includes(gates[0].inner)))continue
			const shared=b.lineIds.filter(i=>i!==a.line&&i!==d.line).sort((a,b)=>a-b)
			if(shared.some(i=>!ink(i).length||ink(i).some(e=>!tracks.includes(e)&&!bridges.includes(e))))continue
			const stems=ss.map(s=>s.id)
			options.push({staff:ss[0].staff,beam:b.id,stems,members:[stems,stems],lines:[[a.line],[d.line]],
				tracks:[ids(a.es),ids(d.es)],bridges:ids(bridges),gates,masses,shared,rowProof:[]})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.beam===c.beam||t.tracks.flat().some(i=>c.tracks.flat().includes(i)))))
}
module.exports={rungs}
