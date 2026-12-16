'use strict'
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function hooks({r,g,edges,rows},im){
	const walk=o=>[...new Set(o.lineIds.flatMap(i=>edges.get(i)))].filter(e=>!o.edges?.length||o.edges.includes(e.id))
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const valid=es=>supported(es,g.nodes,im)
	const out=[]
	for(const group of r.beamGroups){
		const ss=r.stems.filter(s=>group.includes(s.id))
		if(ss.length!==group.length||!ss.some(s=>s.beamCount!==s.beams.length))continue
		if(ss.some(s=>!s.heads.length||s.staff!==ss[0].staff||!Number.isSafeInteger(s.beamCount)))continue
		const bars=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
		if(bars.some(b=>!b.stems.every(i=>group.includes(i))))continue
		if(ss.some(s=>bars.some(b=>b.stems.includes(s.id)!==s.beams.includes(b.id))))continue
		const links=[]
		for(const b of bars){
			if(b.stems.length<2||b.lineIds.some(i=>rows.has(i)))continue
			const rail=walk(b),nodes=sorted(rail.flatMap(ends))
			const tip=s=>nodes.find(v=>at(v,s.freePoint))
			const owners=ss.filter(s=>b.stems.includes(s.id)&&tip(s)!=null)
			const arms=(s,v,route)=>walk(s).filter(e=>ends(e).includes(v)&&!route.includes(e)&&valid([e]))
			const offset=links.length
			for(const s of ss){
				if(b.stems.includes(s.id)||!s.beams.length)continue
				const v=tip(s)
				if(v==null||at(v,s.headPoint))continue
				const peers=bars.filter(t=>s.beams.includes(t.id))
				const known=peers.flatMap(walk)
				const witnesses=[]
				for(const a of owners){
					if(!peers.some(t=>t.stems.includes(a.id)))continue
					const w=tip(a),path=span(rail,[v,w])
					if(!path||path.vertices.some(i=>at(i,s.headPoint)||at(i,a.headPoint)))continue
					const route=path.route.flatMap(q=>q.edges)
					if(!valid(route)||route.every(e=>known.includes(e)))continue
					// Shared first arcs need an independently recorded extra count.
					const start=route.filter(e=>ends(e).includes(v))
					if(start.every(e=>known.includes(e))&&s.beamCount<=s.beams.length)continue
					const legs=arms(s,v,route),other=arms(a,w,route)
					if(!legs.length||other.length!==1||legs.includes(other[0]))continue
					witnesses.push({owner:a.id,node:w,leg:other[0].id,edges:sorted(route.map(e=>e.id)),
						arms:sorted(legs.map(e=>e.id)),vertices:path.vertices})
				}
				if(witnesses.length)links.push({stem:s.id,beam:b.id,node:v,witnesses})
			}
			// A second end can be hidden beyond the first beam crossing.
			// Require both ends of a single chain with all owners in between.
			const direct=links.slice(offset)
			if(direct.length!==1||owners.length!==b.stems.length)continue
			const rest=ss.filter(s=>!b.stems.includes(s.id)&&s.id!==direct[0].stem)
			if(rest.length!==1)continue
			const [s]=rest
			if(!bars.some(q=>q!==b&&ss.every(t=>q.stems.includes(t.id))))continue
			const shaft=walk(s),contacts=nodes.filter(v=>shaft.some(e=>ends(e).includes(v)))
			if(contacts.length!==1||tip(s)!=null)continue
			const [v]=contacts,source=sorted(shaft.flatMap(ends)).filter(i=>at(i,s.freePoint))
			if(source.length!==1||rail.filter(e=>ends(e).includes(v)).length!==1)continue
			const path=span(rail,[v,direct[0].node,...owners.map(tip)])
			const arm=span(shaft,[source[0],v])
			if(!arm||!path||![path.vertices[0],path.vertices.at(-1)].includes(direct[0].node))continue
			const route=path.route.flatMap(a=>a.edges),leg=arm.route.flatMap(a=>a.edges)
			if(!valid(route)||!valid(leg)||leg.some(e=>rail.includes(e))||arm.vertices.some(i=>at(i,s.headPoint)))continue
			links.push({stem:s.id,beam:b.id,node:v,extension:{edges:sorted(route.map(e=>e.id)),
				vertices:path.vertices,arms:sorted(leg.map(e=>e.id)),from:source[0]}})
		}
		if(!links.length)continue
		const releases=[]
		for(const link of links){
			const s=ss.find(q=>q.id===link.stem)
			if(s.beamCount!==s.beams.length+1)continue
			const b=bars.find(q=>q.id===link.beam),rail=walk(b)
			for(const old of bars.filter(t=>s.beams.includes(t.id))){
				const es=walk(old),common=es.filter(e=>rail.includes(e))
				if(common.length!==1||!ends(common[0]).includes(link.node))continue
				const [joint]=ends(common[0]).filter(v=>v!==link.node)
				if(es.filter(e=>ends(e).includes(joint)).length!==1)continue
				const keep=es.filter(e=>e!==common[0])
				if(!keep.length||!valid(keep))continue
				const candidates=ss.filter(q=>q.beams.includes(old.id)&&q.beams.includes(b.id)&&
					q.beams.length===q.beamCount+1&&q.alternatives?.every(a=>a.beamCount==null))
				for(const q of candidates){
					const shaft=walk(q),nodes=sorted(shaft.flatMap(ends))
					if(!nodes.includes(joint)||keep.some(e=>ends(e).some(v=>nodes.includes(v))))continue
					const contact=shaft.filter(e=>rail.includes(e)&&ends(e).includes(joint))
					if(contact.length!==1||!valid(contact))continue
					if(old.stems.some(i=>i!==q.id&&!walk(ss.find(t=>t.id===i)).some(e=>keep.includes(e))))continue
					releases.push({stem:q.id,beam:old.id,tail:common[0].id,joint,contact:contact[0].id,
						retained:sorted(keep.map(e=>e.id))})
				}
			}
		}
		if(releases.length>1)continue
		out.push({stems:sorted(group),links,releases,untraced:bars.filter(b=>!walk(b).length).map(b=>b.id)})
	}
	return out
}
function merge({r},proof){
	const {stems,links,releases,untraced}=proof
	const sites=r.stems.filter(s=>stems.includes(s.id)),bars=r.beams.filter(b=>[...links,...releases].some(l=>l.beam===b.id))
	const heads=r.heads.filter(h=>h.stems.some(i=>stems.includes(i)))
	const before=structuredClone({sites,bars,heads,links:r.links.beamStem})
	for(const {stem,beam,retained} of releases){
		const s=sites.find(t=>t.id===stem),b=bars.find(t=>t.id===beam)
		s.beams=s.beams.filter(i=>i!==beam)
		b.stems=b.stems.filter(i=>i!==stem)
		b.edges=retained
		b.hypothesis=true
		r.links.beamStem=r.links.beamStem.filter(t=>t.stemId!==stem||t.beamId!==beam)
	}
	for(const {stem,beam} of links){
		sites.find(s=>s.id===stem).beams.push(beam)
		bars.find(b=>b.id===beam).stems.push(stem)
		r.links.beamStem.push({stemId:stem,beamId:beam,hypothesis:true})
	}
	for(const s of sites){
		// A correction elsewhere in the group cannot by itself overrule
		// a count on an unrelated stem or on a carrier without a trace.
		const backed=links.some(t=>t.stem===s.id)||s.alternatives?.some(a=>a.source!=='steag'&&a.beamCount===s.beams.length)
		if(backed&&s.beamCount!==s.beams.length&&!s.beams.some(i=>untraced.includes(i))){
			s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'incidențe anterioare'}]
			s.beamCount=s.beams.length
		}
		s.hypothesis=true
	}
	for(const h of heads){
		h.duration=null
		h.hypothesis=true
	}
	r.signals.push({kind:'grindă-ambiguă',source:'beam-tip-links',stems,beams:bars.map(b=>b.id),
		heads:heads.map(h=>h.id),proof,before,hypothesis:true,
		note:'Traseu comun între extremități. Contactele și numărătorile anterioare rămân în arhivă.'})
}
module.exports={hooks,merge}
