'use strict'
const {primitives}=require('./pen-motifs')
const {pixels}=require('./gap-mass')
const {supported}=require('./anchor-cycle')
const {retire}=require('./pen-competing')
const {openings}=require('./pen-staff-opening')
const only=a=>a.length===1?a[0]:undefined
function candidates(input,im){
	const {res,relations:r}=input,g=res.graph,out=[]
	const groups=r.signals.filter(t=>t.source==='pen-staff-opening'&&t.proof.members.length)
	if(!groups.length)return []
	const {at,edges}=primitives(res),current=openings(input)
	for(const group of groups){
		const p=group.proof
		if(!current.some(q=>JSON.stringify(q)===JSON.stringify(p)))continue
		const marks=[]
		for(const t of p.members){
			const st=r.staves.find(q=>q.id===t.staff),m=g.masses[t.mass]
			const h=r.heads.find(q=>q.id===t.head),s=r.stems.find(q=>q.id===t.stem)
			if(!st||!m||!h||!s||only(h.stems)!==s.id||only(s.heads)!==h.id||s.beams.length||s.beamCount)break
			if(r.signals.some(q=>q!==group&&(q.stems?.includes(s.id)||q.heads?.includes(h.id))&&
				(q.source||q.kind!=='grindă-ambiguă'&&q.stems?.some(i=>i!==s.id)||q.heads?.some(i=>i!==h.id))))break
			if(r.symbols.some(q=>q.masses?.includes(m.id)||q.edges?.some(i=>t.edges.includes(i))))break
			const body=pixels(m)
			if(!body.length||!body.every(([x,y])=>im.v[y*im.width+x]))break
			const incident=[...new Set(m.nodes.flatMap(v=>at.get(v)||[]))]
			const row=only(st.rows.flatMap((q,i)=>incident.some(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))?[i]:[]))
			const middle=(st.rows.length-1)/2
			if(row===undefined||Math.sign(row-middle)!==t.side)break
			const root=only(incident.filter(e=>t.edges.includes(e.id)))
			if(!root||!supported([root],g.nodes,im))break
			marks.push({...t,row,offset:row-middle,root:root.id})
		}
		if(marks.length!==p.members.length||!marks.length)continue
		if(!marks.every(t=>Math.abs(t.offset)===Math.abs(marks[0].offset)))continue
		if(!marks.some(t=>marks.some(q=>q.staff===t.staff&&q.offset===-t.offset)&&
			marks.some(q=>q.staff!==t.staff&&q.offset===t.offset)))continue
		out.push({clefs:p.clefs,marks})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.marks.some(m=>q.marks.some(n=>m.stem===n.stem||m.mass===n.mass))))
}
function apply({relations:r},p){
	const heads=p.marks.map(m=>m.head),stems=p.marks.map(m=>m.stem)
	const prior=retire(r,{heads,stems}),source='pen-header-column'
	const group=prior.signals.find(t=>t.source==='pen-staff-opening')
	if(group.proof.initial.length){
		const saved=structuredClone(group)
		saved.heads=saved.heads.filter(i=>!heads.includes(i))
		saved.stems=saved.stems.filter(i=>!stems.includes(i))
		saved.prior=saved.prior.filter(t=>!heads.includes(t.id))
		saved.proof.members=[]
		r.signals.push(saved)
	}
	const symbols=[]
	let id=Math.max(-1,...r.symbols.map(t=>t.id))
	for(const m of p.marks){
		r.symbols.push({id:++id,staff:m.staff,source,kind:'semn-antet',masses:[m.mass],edges:[m.root],strokes:[],
			hypothesis:true,duration:null,role:m.offset<0?'superior':'inferior'})
		symbols.push(id)
	}
	r.signals.push({source,kind:'antet-ambiguu',symbols,proof:p,prior,heads:[],stems:[],hypothesis:true,
		readings:['indicație de măsură','note independente','alte semne de antet']})
}
module.exports={candidates,apply}
