'use strict'
const {evidence}=require('./beam-lanes')
const {ring}=require('./chord-rings')
const one=a=>a.length===1?a[0]:undefined
const ends=e=>[e.a,e.b]
const contains=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)

// A candidate shaft can be part of a head's own rim. Contract only the
// shared ink mass. A second shaft must enter it from outside the cycle.
function rims(ctx,im,cycle=null){
	const {g,r,isolated,rows}=ctx,{byId,incident,ink,valid}=evidence(ctx,im)
	const at=p=>p&&one(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const result=[]
	for(const s of isolated){
		const h=r.heads.find(t=>t.id===one(s.heads))
		if(!h||!h.stems.includes(s.id)||s.lineIds.length!==1)continue
		const u=at(s.headPoint),v=at(s.freePoint)
		if(!u||!v||u===v||u.masses.length!==1||v.masses.length)continue
		const m=g.masses[u.masses[0]]
		if(one(r.heads.filter(t=>contains(m,t)))!==h)continue
		const fill=one(r.signals.filter(t=>t.kind==='umplere-ambiguă'&&t.heads?.includes(h.id)&&t.stems?.includes(s.id)))
		if(!fill)continue
		const options=[]
		for(const f of g.faces.filter(t=>fill.faces?.includes(t.id))){
			const boundary=cycle?cycle(f,m,u,v,byId):f
			if(!boundary||!ring(g,m.id,boundary,im))continue
			const rim=boundary.boundary.edges.map(i=>byId.get(i))
			if(rim.some(e=>e.lineIds.some(i=>rows.has(i)&&ink(i).includes(e))))continue
			const arc=one(rim.filter(e=>ends(e).includes(u.id)&&ends(e).includes(v.id)))
			if(!arc||!ink(s.lineId).includes(arc))continue
			options.push({rim,f,arc})
		}
		const opt=one(options)
		if(!opt)continue
		const {rim,f,arc}=opt
		const warnings=r.signals.filter(t=>t.stems?.includes(s.id)&&!t.heads?.includes(h.id))
		if(cycle&&warnings.some(t=>t.kind!=='grindă-ambiguă'||t.stroke==null||t.stems.length<2))continue
		if(cycle&&warnings.length&&!incident[v.id].some(e=>e.lineIds.some(i=>rows.has(i)&&ink(i).includes(e))))continue
		const touches=p=>m.nodes.some(i=>p&&g.nodes[i].x===p[0]&&g.nodes[i].y===p[1])
		const a=one(r.stems.filter(t=>t!==s&&(touches(t.headPoint)||touches(t.freePoint)||(cycle&&t.composite?.mass===m.id))))
		const through=cycle&&a?.composite?.mass===m.id
		if(!a||!isolated.includes(a)||(!through&&touches(a.headPoint)===touches(a.freePoint)))continue
		const flip=touches(a.freePoint),contact=through?g.nodes[a.composite.entry]:at(flip?a.freePoint:a.headPoint)
		if(!contact||rim.some(e=>ends(e).includes(contact.id)))continue
		const entry=one(incident[contact.id].filter(e=>a.lineIds.some(i=>ink(i).includes(e))&&!ends(e).every(i=>m.nodes.includes(i))))
		if(!entry||rim.some(e=>a.lineIds.some(i=>ink(i).includes(e))))continue
		let detached=null
		if(flip){
			if(cycle)continue
			const old=r.heads.find(t=>t.id===one(a.heads))
			if(!old||one(old.stems)!==a.id||one(h.stems)!==s.id||old===h)continue
			const signals=r.signals.filter(t=>t.heads?.includes(old.id)||t.stems?.includes(a.id))
			if(!one(signals.filter(t=>t.kind==='cap-prin-gol-sens'&&t.masses?.includes(m.id))))continue
			if(signals.some(t=>!['cap-prin-gol-sens','portativ-ambiguu'].includes(t.kind)||one(t.heads||[])!==old.id||one(t.stems||[])!==a.id))continue
			if(r.links.accidentalHead.some(t=>t.headId===old.id)||r.symbols.some(t=>t.heads?.includes(old.id)))continue
			detached=old.id
		}else if(!a.heads.includes(h.id)||h.stems.length!==2||!h.stems.includes(a.id))continue
		if(!one(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===h.id)))continue
		const runs=m.runs.map(([y,x,z])=>({a:u.id,b:contact.id,points:[[x,y],[z,y]]}))
		const internal=through?g.edges.filter(e=>ends(e).every(i=>m.nodes.includes(i))):[]
		const es=[...rim,entry,...internal]
		if(es.some(e=>claimed.has(e.id))||!valid([...es,...runs]))continue
		result.push({stem:a.id,retired:s.id,head:h.id,detached,face:f.id,mass:m.id,arc:arc.id,
			contact:contact.id,entry:entry.id,...(cycle&&warnings.length?{conflict:v.id}:{}),rim:rim.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return result.filter(c=>!result.some(t=>c!==t&&[c.stem,c.retired].some(i=>[t.stem,t.retired].includes(i)))).sort((a,b)=>a.head-b.head)
}
module.exports={rims}
