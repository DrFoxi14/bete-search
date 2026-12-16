'use strict'
const {chords}=require('./chord-path')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')

// Revisit the unique-path constraint after detached heads have moved.
// A mass contraction must also be connected in the original bitmap.
function joins(ctx,im){
	const {g,r}=ctx,out=[]
	for(const c of chords(ctx,im)){
		if(c.beam!=null||c.retire!=null||c.rings.length||c.first.length!==1)continue
		const owns=i=>i===c.keep||i===c.drop
		const stems=r.stems.filter(s=>owns(s.id))
		if(stems.some(s=>s.staff!==stems[0].staff||s.beams.length||s.beamCount))continue
		if(r.links.beamStem.some(t=>owns(t.stemId))||r.beamGroups.some(a=>a.some(owns)))continue
		const signals=r.signals.filter(t=>t.stems?.some(owns)||t.near?.some(owns)||t.heads?.some(i=>c.heads.includes(i)))
		const contacts=signals.filter(t=>t.kind==='masă-între-fragmente')
		if(contacts.length!==1||signals.some(t=>t!==contacts[0]&&t.kind!=='steag-ambiguu'))continue
		const p=contacts[0].proof
		if(p.peer!==c.drop||p.stem!==c.keep||!c.masses.includes(p.mass))continue
		if(signals.some(t=>t.stems?.length!==1||t.stems[0]!==c.keep))continue
		const links=r.links.headStem.filter(t=>owns(t.stemId)||c.heads.includes(t.headId))
		if(links.length!==c.heads.length||stems.some(s=>s.heads.some(i=>!links.some(t=>t.headId===i&&t.stemId===s.id))))continue
		const es=c.route.map(i=>g.edges.find(e=>e.id===i))
		for(const i of c.masses){
			const nodes=g.masses[i].nodes
			for(const e of g.edges)if(nodes.includes(e.a)&&nodes.includes(e.b)&&!es.includes(e))es.push(e)
		}
		const regions=c.masses.map(i=>{
			const m=g.masses[i],v=m.nodes.find(v=>es.some(e=>e.a===v||e.b===v))
			return {a:v,b:v,points:pixels(m)}
		})
		if(regions.some(q=>q.a==null||!q.points.length)||!continuous([...es.map(sampled),...regions],g.nodes,im))continue
		out.push({keep:c.keep,drop:c.drop,heads:[...c.heads].sort((a,b)=>a-b),line:c.line,
			masses:[...c.masses].sort((a,b)=>a-b),start:c.first[0],tip:c.tip,route:es.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.sort((a,b)=>a.keep-b.keep)
}
module.exports={joins}
