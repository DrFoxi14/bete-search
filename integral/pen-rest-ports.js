'use strict'
const {index}=require('./cross-index')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const eq=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
function candidates(input,im){
	const {g,r,rows,isolated}=index(input),{at,edges}=primitives(input.res)
	const lane=e=>edges.get(e.id).length&&edges.get(e.id).every(i=>rows.has(i))
	const occupied=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const arms=v=>at.get(v)||[]
	const out=[]
	for(const s of isolated){
		const h=r.heads.find(q=>q.id===only(s.heads))
		if(!h||only(h.stems)!==s.id||h.staff!==s.staff||!s.headPoint||!s.freePoint)continue
		const related=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.includes(s.id)||t.near?.includes(s.id))
		if(related.length>1||related.some(t=>t.kind!=='cap-fără-talie'||only(t.heads)!==h.id||only(t.stems)!==s.id))continue
		if(r.links.accidentalHead?.some(t=>t.head===h.id||t.headId===h.id)||r.links.beamStem.some(t=>t.stemId===s.id))continue
		const root=only(g.nodes.filter(n=>eq(n,s.headPoint)))
		if(!root)continue
		const m=g.masses.find(t=>t.id===only(root.masses))
		if(!m||!m.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z))continue
		if(r.symbols.some(t=>t.masses?.includes(m.id)))continue
		const inside=v=>m.nodes.includes(v)
		const exits=m.nodes.flatMap(v=>arms(v).filter(e=>!inside(other(e,v))).map(e=>({v,e})))
		const contacts=exits.filter(t=>lane(t.e)),branches=exits.filter(t=>!lane(t.e))
		if(contacts.length!==2||branches.length!==2)continue
		const center=only([...new Set(contacts.flatMap(t=>edges.get(t.e.id).map(k=>rows.get(k))))])
		if(!center?.startsWith(s.staff+'/'))continue
		const row=Number(center.split('/')[1])
		const upper=only(branches.filter(t=>t.v===root.id&&edges.get(t.e.id).some(k=>s.lineIds.includes(k))))
		const lower=branches.find(t=>t!==upper)
		if(!upper||lower.v===root.id)continue
		function follow({v,e}){
			const path=[],levels=[],seen=new Set([v])
			while(e){
				if(occupied.has(e.id))return
				path.push(e.id)
				v=other(e,v)
				if(seen.has(v)||g.nodes[v].masses.length)return
				seen.add(v)
				const n=g.nodes[v],es=arms(v)
				const sides=es.filter(q=>lane(q)||n.through.some(pair=>pair.includes(q.id)&&!pair.includes(e.id)&&pair.every(k=>edges.get(k).some(i=>rows.has(i)))))
				if(sides.length){
					const label=only([...new Set(sides.flatMap(q=>edges.get(q.id).map(k=>rows.get(k)).filter(Boolean)))])
					if(!label?.startsWith(s.staff+'/')||sides.length!==2||!n.through.some(pair=>sides.every(t=>pair.includes(t.id))))return
					levels.push(Number(label.split('/')[1]))
				}
				const next=es.filter(q=>q!==e&&!sides.includes(q))
				if(next.length>1)return
				e=next[0]
			}
			return {path,levels,seen}
		}
		const a=follow(upper),b=follow(lower)
		if(!a||!b||!a.levels.length||![...a.seen].some(i=>eq(g.nodes[i],s.freePoint))||[...b.seen].some(i=>a.seen.has(i)))continue
		if(a.levels.some((k,i)=>k!==row-i-1)||b.levels.some((k,i)=>k!==row+i+1))continue
		const internal=g.edges.filter(e=>inside(e.a)&&inside(e.b)&&lane(e))
		const nodes=g.nodes.slice()
		nodes[root.id]={...root,pixels:[...root.pixels,...m.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,y]))]}
		const path=[...a.path,...b.path].map(k=>g.edges[k])
		if(!supported([...path,...internal],nodes,im))continue
		out.push({stem:s.id,head:h.id,staff:s.staff,mass:m.id,upper:a.path,lower:b.path,rows:[...a.levels.reverse(),row,...b.levels],shared:internal.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.mass===q.mass||[...p.upper,...p.lower].some(i=>q.upper.includes(i)||q.lower.includes(i)))))
}
module.exports={candidates}
function apply({relations:r},p){
	const prior=require('./pen-competing').retire(r,{heads:[p.head],stems:[p.stem]})
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),edges=[...p.upper,...p.lower]
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>edges.includes(i))).map(t=>t.id)
	r.symbols.push({id,staff:p.staff,kind:'pauză-pătrime',edges,masses:[p.mass],strokes,hypothesis:true,duration:null,source:'pen-rest-ports'})
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-rest-ports',symbol:id,heads:[],stems:[],proof:p,prior,hypothesis:true,
		note:'Ramuri distincte cu contacte succesive. Pauza și lectura ca notă rămân alternative.'})
}
module.exports.apply=apply
