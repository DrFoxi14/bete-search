'use strict'
const {isDeepStrictEqual:same}=require('util')
const sorted=xs=>[...xs].sort((a,b)=>a-b)
const index=xs=>new Map(xs.map(x=>[x.id,x]))
const equal=(a,b)=>same(sorted(a),sorted(b))
function projection(old,r,closures=new Map()){
	const prior=index(old.stems),before=index(old.beams)
	const stems=index(r.stems),heads=index(r.heads)
	const groups=[]
	// A new contact proof can unlock a group without changing the visual primitives.
	const evidenced=new Set([...closures.values()].filter(q=>q.scope==='current-stem-graph').map(q=>q.beam))
	for(const members of r.beamGroups){
		const ss=members.map(id=>stems.get(id))
		const bars=r.beams.filter(b=>b.stems.some(id=>members.includes(id)))
		if(!ss.some(s=>!s||!same(s,prior.get(s.id)))&&!bars.some(b=>evidenced.has(b.id)||!same(b,before.get(b.id))))continue
		const issues=new Set(),warnings=new Set(),bridges=[]
		const reached=new Set(members.slice(0,1))
		for(const id of reached){
			for(const bar of bars)if(bar.stems.includes(id))for(const j of bar.stems)reached.add(j)
		}
		if(members.some(id=>!reached.has(id)))issues.add('disconnected')
		if(ss.includes(undefined)){
			groups.push({members:sorted(members),issues:['missing-stem'],events:[]})
			continue
		}
		if(r.beamGroups.some(g=>g!==members&&g.some(i=>members.includes(i))))issues.add('overlapping-groups')
		if(new Set(members).size!==members.length||!bars.length)issues.add('invalid-group')
		const lines=bars.flatMap(b=>[...new Set([b.lineId,...(b.lineIds||[])].filter(i=>i!=null))])
		if(new Set(lines).size!==lines.length||new Set(bars.map(b=>b.id)).size!==bars.length)issues.add('duplicate-beam')
		for(const b of bars){
			if(new Set(b.stems).size!==b.stems.length)issues.add('duplicate-incidence')
			if(!b.stems.every(i=>members.includes(i)))issues.add('open-boundary')
			if(!equal(b.stems,r.links.beamStem.filter(t=>t.beamId===b.id).map(t=>t.stemId)))issues.add('beam-links')
		}
		for(const signal of r.signals||[]){
			if(signal.kind==='ramură-de-acord'&&signal.competingBeams?.length&&
				(signal.stems.some(id=>members.includes(id))||bars.some(b=>signal.competingBeams.includes(b.id))))issues.add('head-beam-conflict')
			if(!signal.stems?.some(id=>members.includes(id)))continue
			if(signal.endpointConflicts?.some(i=>members.includes(i)))issues.add('head-beam-conflict')
			if(signal.kind==='punte-deschisă'&&closures.has(signal)){
				bridges.push({signal,proof:closures.get(signal)})
				continue
			}
			if(['cap-dincolo-de-portativ','contururi-tangente','tijă-prin-joncțiuni','contact-prin-gol','contact-prin-alt-lob','punte-deschisă','cap-sau-acord','cap-sau-steag','contradicție-umplere','steag-ambiguu','grindă-ambiguă'].includes(signal.kind))issues.add(signal.kind)
			else if(/ambigu|contradic/.test(signal.kind))warnings.add(signal.kind)
		}
		const events=[]
		for(const s of ss){
			if(s.detachedEnd!=null||r.links.headStem.some(t=>t.stemId===s.id&&t.contact==='detached'))issues.add('detached-head')
			if(new Set(s.heads).size!==s.heads.length)issues.add('duplicate-head')
			const requiresFull=s.heads.filter(i=>{
				const h=heads.get(i)
				if(!equal(r.links.headStem.filter(t=>t.headId===i).map(t=>t.stemId),[s.id])||
					!equal(r.stems.filter(v=>v.heads.includes(i)).map(v=>v.id),[s.id]))issues.add('head-ownership')
				return h?.hollow!==false||h.alternatives?.some(a=>a.fill!==undefined)
			})
			if(!s.heads.length||s.heads.some(i=>!equal(heads.get(i)?.stems||[],[s.id])))issues.add('head-ownership')
			if(!equal(s.heads,r.links.headStem.filter(t=>t.stemId===s.id).map(t=>t.headId)))issues.add('head-links')
			if(s.heads.some(i=>heads.get(i)?.hollow===true))issues.add('hollow-with-beam')
			if(s.alternatives?.some(a=>a.beamCount!==undefined&&a.beamCount!==s.beamCount))issues.add('competing-count')
			const incident=bars.filter(b=>b.stems.includes(s.id)).map(b=>b.id)
			if(!incident.length||!equal(s.beams,incident)||!equal(incident,r.links.beamStem.filter(t=>t.stemId===s.id).map(t=>t.beamId)))issues.add('stem-links')
			if(s.beamCount!==incident.length)issues.add('count-disagreement')
			// A count is conditional on the supplied graph being complete.
			// Dots, tuplets, other voices and meter are not inferred here.
			events.push({stem:s.id,heads:sorted(s.heads),requiresFull:sorted(requiresFull),beams:sorted(incident),
				baseQuarter:'1/'+(1n<<BigInt(incident.length)),duration:null})
		}
		groups.push({members:sorted(members),bridges,issues:[...issues].sort(),warnings:[...warnings].sort(),events:issues.size?[]:events.sort((a,b)=>a.stem-b.stem)})
	}
	return {unit:'quarter',status:'conditional',groups}
}
module.exports={projection}
