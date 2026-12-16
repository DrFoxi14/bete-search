'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)].sort((a,b)=>a-b)
const nodes=es=>unique(es.flatMap(ends))
const ids=es=>unique(es.map(e=>e.id))
const same=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&a.every(i=>b.includes(i))

// Revalidate the attachment after a stem or beam has been rebuilt.
// The competing flag is kept in the history of the beamed reading.
function conflicts(ctx,im){
	const {g,r}=ctx,{byId,ink,valid}=evidence(ctx,im)
	const out=[]
	for(const [index,t] of r.signals.entries()){
		if(t.kind!=='steag-ambiguu'||t.stems?.length!==1||!t.items?.length)continue
		const [stem]=t.stems,s=r.stems.find(s=>s.id===stem)
		if(!s?.beams.length||!s.heads.length||s.beams.length!==s.beamCount)continue
		const groups=r.beamGroups.filter(a=>a.includes(stem))
		if(groups.length!==1)continue
		const [group]=groups,bs=r.beams.filter(b=>b.stems.includes(stem))
		if(!same(s.beams,bs.map(b=>b.id))||!bs.some(b=>b.stems.length>1))continue
		const members=r.stems.filter(q=>group.includes(q.id))
		if(!same(group,members.map(q=>q.id)))continue
		if(members.some(q=>!same(q.beams,r.links.beamStem.filter(l=>l.stemId===q.id).map(l=>l.beamId))||
			!same(q.heads,r.links.headStem.filter(l=>l.stemId===q.id).map(l=>l.headId))))continue
		if(bs.some(b=>!b.stems.every(i=>group.includes(i)&&r.stems.find(q=>q.id===i)?.beams.includes(b.id))||
			!same(b.stems,r.links.beamStem.filter(l=>l.beamId===b.id).map(l=>l.stemId))))continue
		const us=t.items.map(i=>r.unexplained.find(u=>i.kind==='trăsătură'&&u.kind===i.kind&&u.id===i.id))
		if(us.some(u=>!u?.edges?.length))continue
		const flag=unique(us.flatMap(u=>u.edges)),es=flag.map(i=>byId.get(i))
		const shaft=[...new Set(s.lineIds.flatMap(ink))]
		const carriers=bs.map(b=>b.edges?.length?b.edges.map(i=>byId.get(i)):[...new Set(b.lineIds.flatMap(ink))])
		if(!shaft.length||carriers.some(a=>!a.length||!valid(a))||!shaft.every(e=>valid([e])))continue
		const proof={index,stem,group:unique(group),beams:unique(s.beams),flag,shaft:ids(shaft),carriers:ids(carriers.flat())}
		const taken=carriers.filter(a=>a.every(e=>flag.includes(e.id)))
		if(taken.length){
			// Only the common ink is evidence here. Unclaimed remnants
			// of the earlier bundle remain available for other readings.
			if(!valid(taken.flat()))continue
			out.push({...proof,reason:'beam',assigned:ids(taken.flat())})
			continue
		}
		if(!valid(es))continue
		const branches=r.signals.filter(q=>q.kind==='ramură-de-acord'&&q.proof?.stem===stem&&
			q.heads?.every(i=>s.heads.includes(i))&&q.proof.body&&same(q.proof.body,flag))
		if(branches.length===1){
			const q=branches[0].proof
			if(!nodes(shaft).includes(q.root)||!nodes(es).includes(q.root)||!valid([...es,...q.support.map(i=>byId.get(i))]))continue
			out.push({...proof,reason:'head',support:unique(q.support)})
			continue
		}
		// In the absence of an explicit endpoint require a unique junction
		// with a shared beam, directly or through one connected mass.
		if(s.freePoint||s.headPoint||bs.length!==1)continue
		const vs=nodes(shaft),ws=nodes(carriers[0]),fs=nodes(es)
		const attached=vs.filter(i=>fs.includes(i)),joints=vs.filter(i=>ws.includes(i))
		const masses=unique(ws.flatMap(i=>g.nodes[i].masses))
		const shared=vs.filter(i=>g.nodes[i].masses.some(j=>masses.includes(j)))
		if(!attached.length&&joints.length&&!shared.length){
			const contact=new Set([joints[0]])
			for(const i of contact)for(const e of carriers[0]){
				if(ends(e).includes(i)&&ends(e).every(v=>joints.includes(v)))for(const v of ends(e))contact.add(v)
			}
			if(contact.size!==joints.length||valid([...es,...shaft,...carriers[0]]))continue
			const contacts=new Set([...vs,...ws].flatMap(i=>g.nodes[i].masses))
			if(fs.some(i=>ws.includes(i)||g.nodes[i].masses.some(j=>contacts.has(j))))continue
			if(!valid([...shaft,...carriers[0]]))continue
			out.push({...proof,reason:'disconnected',joints})
		}else if(!joints.length&&attached.length===1&&shared.length===1&&attached[0]!==shared[0]){
			const [mass,...rest]=g.nodes[shared[0]].masses.filter(i=>masses.includes(i))
			if(rest.length||fs.some(i=>ws.includes(i)||g.nodes[i].masses.includes(mass)))continue
			const path=singlePath(shaft.map(e=>({ends:ends(e)})),shared[0],attached[0])
			if(!path||path.route.length!==shaft.length)continue
			const region={a:shared[0],b:shared[0],points:pixels(g.masses[mass])}
			if(!continuous([...shaft,...es,...carriers[0]].map(sampled).concat(region),g.nodes,im))continue
			out.push({...proof,reason:'opposite',mass,joint:shared[0],contact:attached[0]})
		}
	}
	return out
}
module.exports={conflicts}
