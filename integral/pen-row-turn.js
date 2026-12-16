'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const pair=(n,a,b)=>n.through.some(t=>t.includes(a.id)&&t.includes(b.id))
	const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1],V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const free=r.unexplained.filter(t=>!t.class||t.class==='cap-posibil').filter(t=>!used.has(t.kind+t.id))
	const strokes=free.filter(t=>t.kind==='trăsătură'&&t.assignedStem==null)
	const masses=free.filter(t=>t.kind==='masă'&&!r.symbols.some(q=>q.masses?.includes(t.id)))
	for(const st of r.staves){
		const row=e=>only(st.rows.filter(q=>on(e,q)))
		const through=(n,e)=>only(arms(n).filter(q=>q!==e&&pair(n,e,q)))
		function record(base,tip,staffRow,shaft,flags,prior,shared=[]){
			const sign=Math.sign(V(base)-V(tip))
			if(!sign)return
			const barriers=[...r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U),
				...r.heads.filter(h=>h.staff===st.id&&h.id!==prior?.head).map(U)]
			const lo=Math.max(...barriers.filter(u=>u<U(base))),hi=Math.min(...barriers.filter(u=>u>U(base)))
			const available=masses.filter(t=>t.staves.includes(st.id)).map(t=>g.masses[t.id]).filter(m=>{
				if(m.holes||m.nodes.length!==2||!m.lobes.length||!(lo<U(m)&&U(m)<hi)||sign*(V(m)-V(base))<=0)return false
				const p=only(m.through)
				return p?.length===2&&m.nodes.every(j=>(at.get(j)||[]).some(e=>p.includes(e.id)))&&
					st.rows.some((q,i)=>sign*(i-st.rows.indexOf(staffRow))>0&&p.every(k=>on(g.edges[k],q)))
			})
			const m=only(available)
			if(!m||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))return
			const proof=[...shaft,...flags.flat(),...shared],ids=proof.map(e=>e.id)
			if(new Set(ids).size!==ids.length||!supported(proof,g.nodes,im))return
			if(r.symbols.some(t=>t.edges?.some(i=>ids.includes(i))))return
			const us=proof.flatMap(e=>[U(g.nodes[e.a]),U(g.nodes[e.b])])
			if(Math.min(...us)<=lo||Math.max(...us)>=hi)return
			if(!prior&&![...shaft,...flags.flat()].every(e=>strokes.some(t=>t.staves.includes(st.id)&&t.edges.includes(e.id)&&t.edges.every(k=>ids.includes(k)))))return
			out.push({staff:st.id,mass:m.id,base:base.id,tip:tip.id,edges:ids,shaft:shaft.map(e=>e.id),
				flags:flags.map(path=>path.map(e=>e.id)),prior})
		}
		for(const s of r.stems.filter(t=>t.staff===st.id&&t.heads.length===1&&!t.beams.length&&!t.beamCount&&!t.alternatives?.length)){
			const h=r.heads.find(q=>q.id===s.heads[0]&&q.hollow&&only(q.stems)===s.id)
			if(!h||r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))||r.links.accidentalHead?.some(t=>t.head===h.id))continue
			const j=point(s.headPoint),base=point(s.freePoint)
			if(!j||j.degree!==4||!base||!leaf(base))continue
			const tail=only(arms(base))
			if(other(base,tail)!==j)continue
			const body=only(arms(j).filter(e=>e!==tail&&!through(j,e)&&edges.get(e.id).some(i=>s.lineIds.includes(i))))
			if(!body)continue
			const tip=other(j,body)
			if(tip.degree!==3||tip.masses.length||j.masses.length)continue
			for(const link of arms(tip).filter(e=>e!==body&&through(tip,e))){
				const fork=other(tip,link)
				if(fork.degree!==3||!through(fork,link)||fork.masses.length)continue
				const arc=only(arms(fork).filter(e=>e!==link&&!pair(fork,link,e)))
				if(!arc)continue
				const end=other(fork,arc)
				const returnEdge=only(arms(end).filter(e=>other(end,e)===j))
				if(!returnEdge||end.degree!==3||!through(j,returnEdge)||!through(end,returnEdge))continue
				const a=row(link),b=row(returnEdge)
				if(!a||!b||Math.abs(st.rows.indexOf(a)-st.rows.indexOf(b))!==1)continue
				if(!g.faces.some(f=>[link,body,arc,returnEdge].every(e=>f.boundary.edges.includes(e.id))))continue
				if((U(h)-U(tip))*(U(h)-U(fork))>=0||(V(h)-V(tip))*(V(h)-V(j))>=0)continue
				record(base,tip,b,[tail,body],[[link,arc]],{stem:s.id,head:h.id})
			}
		}
		for(const j of g.nodes.filter(n=>n.degree===5&&!n.masses.length&&!n.through.length)){
			const ends=arms(j).filter(e=>leaf(other(j,e)))
			if(ends.length!==2)continue
			for(const body of arms(j).filter(e=>!ends.includes(e))){
				const base=other(j,body),pass=arms(base).filter(e=>e!==body)
				if(pass.length!==2||!pair(base,...pass)||base.masses.length)continue
				const b=row(pass[0])
				if(!b||row(pass[1])!==b)continue
				const tail=only(ends.filter(e=>e.lineIds.some(k=>edges.get(body.id).includes(k))))
				if(!tail)continue
				const inner=ends.find(e=>e!==tail)
				const link=only(arms(j).filter(e=>!ends.includes(e)&&e!==body&&e.lineIds.some(k=>edges.get(inner.id).includes(k))))
				if(!link)continue
				const a=row(link),fork=other(j,link)
				if(!a||Math.abs(st.rows.indexOf(a)-st.rows.indexOf(b))!==1||fork.degree!==3||!through(fork,link))continue
				const arc=only(arms(fork).filter(e=>e!==link&&!pair(fork,link,e)))
				if(!arc)continue
				const outer=[arc]
				let n=other(fork,arc)
				while(n.degree===2&&!n.masses.length){
					const e=only(arms(n).filter(q=>!outer.includes(q)))
					if(!e)break
					outer.push(e)
					n=other(n,e)
				}
				if(!leaf(n)||!on(through(fork,link),a))continue
				record(base,other(j,tail),b,[body,tail],[outer,[inner]],null,[link])
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.mass!==t.mass&&!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply({res,relations:r},p,source='pen-row-turn'){
	const g=res.graph,next=a=>1+Math.max(-1,...a.map(t=>t.id))
	const head=p.prior?.head??next(r.heads),stem=p.prior?.stem??next(r.stems)
	const m=g.masses[p.mass],base=g.nodes[p.base],tip=g.nodes[p.tip]
	const shared={source,staff:p.staff,hypothesis:true}
	const lineIds=p.lines??g.edges[p.shaft[0]].lineIds.filter(k=>p.shaft.every(i=>g.edges[i].lineIds.includes(k)))
	const h={...shared,id:head,mass:m.id,x:m.x,y:m.y,stems:[stem],size:[0,0],hollow:false,pos:null,duration:null,alternatives:[]}
	const s={...shared,id:stem,heads:[head],lineIds,beams:[],beamCount:0,alternatives:[],
		x1:base.x,y1:base.y,x2:tip.x,y2:tip.y,headPoint:[base.x,base.y],freePoint:[tip.x,tip.y]}
	const link={headId:head,stemId:stem,contact:'gap',hypothesis:true}
	let prior=null
	if(p.prior){
		const i=r.heads.findIndex(q=>q.id===head),j=r.stems.findIndex(q=>q.id===stem)
		const k=r.links.headStem.findIndex(q=>q.headId===head&&q.stemId===stem)
		if(i<0||j<0||k<0)throw Error('Missing competing loop')
		prior={head:r.heads[i],stem:r.stems[j],link:r.links.headStem[k]}
		r.heads[i]=h
		r.stems[j]=s
		r.links.headStem[k]=link
	}else{
		r.heads.push(h)
		r.stems.push(s)
		r.links.headStem.push(link)
	}
	const signal={...shared,heads:[head],stems:[stem],proof:p}
	r.signals.push({...signal,kind:p.prior?'atribuire-ambiguă':'ancoră-ambiguă',prior})
	for(const [i,path] of p.flags.entries()){
		const ids=path.map(k=>{
			const existing=r.unexplained.find(q=>q.kind==='trăsătură'&&only(q.edges)===k)
			if(existing)return existing.id
			const id=next(r.unexplained)
			r.unexplained.push({id,source,kind:'trăsătură',edges:[k],lineIds:g.edges[k].lineIds,staves:[p.staff]})
			return id
		})
		r.signals.push({...signal,kind:'steag-ambiguu',flags:i+1,items:ids.map(id=>({kind:'trăsătură',id}))})
	}
}
module.exports.apply=apply
