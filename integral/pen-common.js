'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const xy=n=>[n.x,n.y]
const other=(e,v)=>e.a+e.b-v
const inside=(m,h)=>m.runs.some(([y,l,z])=>y===Math.round(h.y)&&l<=Math.round(h.x)&&Math.round(h.x)<=z)
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),out=[]
	const node=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const arms=v=>at.get(v)||[]
	const owned=(e,s)=>edges.get(e.id).length===1&&s.lineIds.includes(edges.get(e.id)[0])
	function walk(s,start,end){
		let v=start.id,last
		const seen=new Set([v]),path=[]
		while(v!==end.id){
			const e=only(arms(v).filter(t=>t!==last&&owned(t,s)&&
				(!last||g.nodes[v].through.some(pair=>pair.includes(last.id)&&pair.includes(t.id)))))
			if(!e)return
			v=other(e,v)
			if(seen.has(v))return
			seen.add(v)
			last=e
			path.push(e.id)
		}
		if(path.length)return {seen,path}
	}
	function anchor(n){
		const m=only(g.masses.filter(m=>m.nodes.includes(n.id)))
		if(!m)return
		const h=only(r.heads.filter(h=>inside(m,h)))
		if(!h||h.stems.length!==1)return
		const s=r.stems.find(s=>s.id===h.stems[0])
		if(!s||only(s.heads)!==h.id||s.beams.length||s.beamCount||s.staff!==h.staff)return
		const a=node(s.headPoint),b=node(s.freePoint)
		if(a&&b&&m.nodes.includes(a.id))return {m,h,s,a,b}
	}
	for(const s of r.stems){
		if(s.heads.length||s.headPoint||s.freePoint||s.beams.length||s.beamCount)continue
		const ends=[node([s.x1,s.y1]),node([s.x2,s.y2])]
		if(ends.some(n=>!n))continue
		for(const start of ends){
			const end=ends.find(n=>n!==start)
			if(!end)continue
			const shared=anchor(start),mark=anchor(end)
			if(!shared||!mark||shared.h.staff!==s.staff||mark.h.staff!==s.staff||shared.h===mark.h)continue
			if(start.id===shared.a.id||mark.a!==end||start.degree!==1||shared.a.degree!==1)continue
			const one=walk(shared.s,shared.a,shared.b),two=walk(s,start,end)
			if(!one||!two||[...one.seen].some(i=>two.seen.has(i)))continue
			// A supposed shaft whose own primitive disappears between two
			// terminals. The competing arc returns into the same ink mass.
			if(walk(mark.s,end,mark.b))continue
			const inner=only(arms(end.id).filter(e=>owned(e,mark.s)&&mark.m.nodes.includes(other(e,end.id))))
			const arc=only(arms(end.id).filter(e=>other(e,end.id)===mark.b.id&&!owned(e,mark.s)))
			if(!inner||!arc||!end.through.some(pair=>pair.includes(inner.id)&&pair.includes(arc.id)))continue
			const back=only(arms(mark.b.id).filter(e=>e!==arc&&mark.m.nodes.includes(other(e,mark.b.id))))
			const tail=only(arms(mark.b.id).filter(e=>owned(e,mark.s)&&g.nodes[other(e,mark.b.id)].degree===1))
			if(!back||!tail||back===tail)continue
			const head=mark.h.id,stem=mark.s.id
			if(r.links.accidentalHead.some(q=>q.headId===head)||r.symbols.some(q=>q.heads?.includes(head)||q.stems?.includes(stem)))continue
			if(!only(r.links.headStem.filter(q=>q.headId===head||q.stemId===stem)))continue
			const affected=r.signals.filter(t=>t.stems?.includes(stem)||t.heads?.includes(head))
			if(affected.some(t=>!['sens-tijă-nedecis','umplere-ambiguă','portativ-ambiguu'].includes(t.kind)))continue
			const nodes=g.nodes.slice()
			for(const {a,m} of [shared,mark])nodes[a.id]={...a,pixels:[...a.pixels,...m.runs.flatMap(([j,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,j]))]}
			const loop=[inner,arc,back,tail].map(e=>e.id)
			if(!supported([...one.path,...two.path,...loop].map(i=>g.edges[i]),nodes,im))continue
			out.push({stems:[shared.s.id,s.id],head:shared.h.id,mass:shared.m.id,paths:[one.path,two.path],
				start:start.id,end:end.id,mark:{head,stem,mass:mark.m.id,loop}})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&[p.head,p.mark.head].some(i=>i===q.head||i===q.mark.head)))
}
module.exports={candidates}
function apply({res,relations:r},p){
	const head=r.heads.find(h=>h.id===p.mark.head),stem=r.stems.find(s=>s.id===p.mark.stem)
	const link=r.links.headStem.find(t=>t.stemId===stem.id)
	const signals=r.signals.filter(t=>t.stems?.includes(stem.id)||t.heads?.includes(head.id))
	const shared=r.heads.find(h=>h.id===p.head),second=r.stems.find(s=>s.id===p.stems[1])
	const prior=structuredClone({head,stem,link,signals,shared,second,touched:[]})
	r.heads=r.heads.filter(h=>h!==head)
	r.stems=r.stems.filter(s=>s!==stem)
	r.links.headStem=r.links.headStem.filter(t=>t!==link)
	r.signals=r.signals.filter(t=>!signals.includes(t))
	for(const key of ['unexplained','residual','disagree'])for(const [i,t] of (r[key]||[]).entries()){
		if(!t.touches?.heads?.includes(head.id)&&!t.touches?.stems?.includes(stem.id)&&!t.stemContacts?.some(z=>z.stem===stem.id))continue
		prior.touched.push({key,i,item:structuredClone(t)})
		if(t.touches){
			t.touches.heads=t.touches.heads.filter(j=>j!==head.id)
			t.touches.stems=t.touches.stems.filter(j=>j!==stem.id)
		}
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>z.stem!==stem.id)
	}
	second.headPoint=xy(res.graph.nodes[p.start])
	second.freePoint=xy(res.graph.nodes[p.end])
	second.heads=[shared.id]
	second.hypothesis=true
	shared.stems.push(second.id)
	shared.duration=null
	shared.hypothesis=true
	r.links.headStem.push({headId:shared.id,stemId:second.id,contact:'branch',hypothesis:true})
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,kind:'semn-nedecis',staff:stem.staff,edges:p.mark.loop,masses:[p.mark.mass],
		source:'pen-common',hypothesis:true,duration:null})
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-common',symbol:id,heads:[shared.id],stems:p.stems,
		staves:[...new Set([stem.staff,...signals.flatMap(t=>t.staves||[])])],proof:p,prior,hypothesis:true,
		note:'Două tije incidente aceleiași mase. Semnul de la capătul opus păstrează alternativa de notă.'})
}
module.exports.apply=apply
