'use strict'
const {compile}=require('./score-system')
const {solve}=require('./score-equations')
const same=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&a.every(i=>b.includes(i))
// A conditional projection of one complete physical group. Pin one
// incidence per listed beam and keep every other reading in the model.
function project(r,m){
	const rows=m.rows.filter(t=>t.kind==='incidence'),out=[]
	const lookup=(kind,ref)=>m.vars.findIndex(v=>v.kind===kind&&v.ref===ref)
	for(const seed of r.beamGroups){
		if(new Set(seed).size!==seed.length)continue
		// Earlier stages can add a reciprocal contact without refreshing
		// the group. Follow the entire component before checking its boundary.
		const reached=new Set(seed)
		for(const i of reached)for(const b of r.beams)if(b.stems.includes(i)){
			for(const j of b.stems)reached.add(j)
		}
		const group=[...reached]
		const stems=r.stems.filter(s=>group.includes(s.id))
		if(!same(group,stems.map(s=>s.id))||!stems.some(s=>s.beamCount!==s.beams.length))continue
		const beams=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
		// Only project a group anchored by one common beam and a head
		// on every stem. Chained partial beams retain their prior readings.
		if(!beams.some(b=>same(b.stems,group))||stems.some(s=>!s.heads.length)||
			r.beamGroups.some(g=>g!==seed&&g.some(i=>group.includes(i)))||
			beams.some(b=>!b.stems.every(i=>group.includes(i))||
			!same(b.stems,r.links.beamStem.filter(t=>t.beamId===b.id).map(t=>t.stemId))))continue
		if(stems.some(s=>!s.beams.length||!same(s.beams,beams.filter(b=>b.stems.includes(s.id)).map(b=>b.id))||
			!same(s.beams,r.links.beamStem.filter(t=>t.stemId===s.id).map(t=>t.beamId))||
			s.beamCount>s.beams.length||s.beamCount!==s.beams.length&&!s.alternatives?.some(t=>t.source!=='steag'&&t.beamCount===s.beams.length)))continue
		const ids=[...stems.map(s=>lookup('stem',s.id)),...beams.map(b=>lookup('beam',b.id))]
		if(ids.includes(-1)||new Set(ids).size!==ids.length)continue
		const local=rows.filter(t=>t.terms.some(z=>ids.includes(z.id)))
		if(local.some(t=>t.terms.some(z=>!ids.includes(z.id))))continue
		const equations=local.map(t=>({target:t.target,terms:t.terms.map(z=>({...z,id:ids.indexOf(z.id)}))}))
		if(stems.some((s,i)=>!equations.some(t=>t.terms[0].id===i&&t.terms.slice(1).every(z=>z.id>=stems.length)&&same(t.terms.slice(1).map(z=>m.vars[ids[z.id]].ref),s.beams))))continue
		for(const [i,id] of ids.entries()){
			const good=i<stems.length?q=>q.count===stems[i].beams.length&&!q.flag&&!q.unlinked&&!q.revise?.length:
				q=>q.take===1&&q.omitStem===undefined&&!q.splice&&!q.acrossPaper
			equations.push({target:1n,terms:[{id:i,values:m.vars[id].choices.map(q=>good(q)?1n:0n)}]})
		}
		const parts=solve(ids.map(id=>m.vars[id].choices.length),equations)
		if(parts.length!==1||!parts[0].witnesses.length)continue
		const part=parts[0],w=part.witnesses[0]
		const witness=ids.map((id,i)=>({kind:m.vars[id].kind,ref:m.vars[id].ref,pick:w[part.ids.indexOf(i)]}))
		const changes=stems.filter(s=>s.beamCount!==s.beams.length).map(s=>({stem:s.id,prior:s.beamCount,count:s.beams.length}))
		out.push({seed:seed.slice(),stems:group,beams:beams.map(b=>b.id),changes,witness,conditional:true})
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.stems.some(i=>p.stems.includes(i))))
}
function candidates(input){
	return project(input.relations,compile(input,true,true))
}
function apply({relations:r},p){
	const source='score-level-projection'
	const group=r.beamGroups.find(g=>same(g,p.seed))
	if(!group||p.changes.some(q=>r.stems.find(s=>s.id===q.stem)?.beamCount!==q.prior))
		throw Error('Stale beam projection')
	group.push(...p.stems.filter(i=>!group.includes(i)))
	for(const q of p.changes){
		const s=r.stems.find(s=>s.id===q.stem)
		if(Number.isSafeInteger(q.prior)&&!s.alternatives.some(t=>t.source!=='steag'&&t.beamCount===q.prior))
			s.alternatives.push({source,beamCount:q.prior})
		s.beamCount=q.count
		s.hypothesis=true
	}
	r.signals.push({source,kind:'nivel-condiționat',stems:p.stems,proof:p,hypothesis:true})
}
module.exports={candidates,project,apply}
