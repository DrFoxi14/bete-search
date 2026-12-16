'use strict'
const {index}=require('./cross-index')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
const eq=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
function candidates(input,im){
	const {g,r,rows,isolated}=index(input),{edges,at}=primitives(input.res)
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const V=n=>n.x*r.frame.n[0]+n.y*r.frame.n[1]
	const lane=e=>edges.get(e.id).length&&edges.get(e.id).every(i=>rows.has(i))
	const occupied=new Set(r.symbols.flatMap(o=>o.edges||[]))
	const out=[]
	for(const s of isolated){
		const h=r.heads.find(q=>q.id===only(s.heads))
		if(!h||only(h.stems)!==s.id||h.staff!==s.staff||!s.headPoint||!s.freePoint)continue
		if(r.links.accidentalHead.some(t=>t.head===h.id||t.headId===h.id))continue
		const link=only(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id))
		if(link?.headId!==h.id||link.stemId!==s.id||r.links.beamStem.some(t=>t.stemId===s.id))continue
		const related=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.includes(s.id))
		const flag=only(related)
		if(related.length&&(flag?.kind!=='steag-ambiguu'||only(flag.stems)!==s.id||only(flag.heads)!==h.id))continue
		const root=only(g.nodes.filter(n=>eq(n,s.headPoint))),tip=only(g.nodes.filter(n=>eq(n,s.freePoint)))
		if(!root||!tip||V(root)>=V(tip))continue
		const m=g.masses[only(root.masses)]
		if(!m||!m.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z))continue
		const inside=i=>m.nodes.includes(i)
		const outside=i=>(at.get(i)||[]).filter(e=>!lane(e)&&!inside(end(e,i)))
		const starts=m.nodes.flatMap(i=>outside(i).map(e=>({i,e})))
		// Follow a shared row only as far as the junction at which
		// its own through-pair and a separate branch are both present.
		if(starts.length===1&&flag){
			for(const i of m.nodes)for(const e of at.get(i)||[]){
				const j=end(e,i)
				if(!lane(e)||inside(j)||g.nodes[j].masses.length)continue
				const pair=only(g.nodes[j].through.filter(t=>t.includes(e.id)&&t.every(k=>lane(g.edges[k]))))
				if(pair&&outside(j).length===1)starts.push({i,e,shared:true})
			}
		}
		if(starts.length!==2)continue
		const lower=only(starts.filter(t=>t.i===root.id&&edges.get(t.e.id).some(k=>s.lineIds.includes(k))))
		if(!lower)continue
		const upper=starts.find(t=>t!==lower)
		if(V(g.nodes[upper.i])>=V(root))continue
		function follow({i,e}){
			const path=[],sites=[i],levels=[]
			while(e){
				if(occupied.has(e.id))return
				path.push(e)
				i=end(e,i)
				if(sites.includes(i)||g.nodes[i].masses.length)return
				sites.push(i)
				const sides=at.get(i).filter(lane)
				const labels=sides.flatMap(a=>edges.get(a.id).map(k=>rows.get(k)).filter(Boolean))
				if(labels.some(k=>!k.startsWith(s.staff+'/')))return
				levels.push(...labels)
				const next=at.get(i).filter(a=>a!==e&&!lane(a))
				if(next.length>1){
					if(!edges.get(e.id).some(k=>!rows.has(k)&&next.every(q=>edges.get(q.id).includes(k))))return
					if(next.some(q=>occupied.has(q.id)||g.nodes[end(q,i)].degree!==1||g.nodes[end(q,i)].masses.length))return
					path.push(...next)
					break
				}
				e=next[0]
			}
			if(!levels.length||!supported(path,g.nodes,im))return
			return {path,sites,levels:[...new Set(levels)]}
		}
		const a=follow(upper),b=follow(lower)
		if(!a||!b||a.sites.some(i=>b.sites.includes(i)))continue
		if(!a.levels.every(k=>b.levels.every(j=>Number(k.split('/')[1])<Number(j.split('/')[1]))))continue
		const top=g.nodes[a.sites.at(-1)],bottom=g.nodes[b.sites.at(-1)]
		if(V(top)>=V(g.nodes[upper.i])||V(bottom)<=V(root)||!b.sites.includes(tip.id))continue
		if(!(U(tip)<U(root)&&U(tip)<U(bottom)))continue
		const tail=flag?.items?.filter(q=>q.kind==='trăsătură').flatMap(q=>r.unexplained.find(t=>t.kind===q.kind&&t.id===q.id)?.edges||[])
		if(flag&&(!tail?.length||!tail.every(i=>b.path.some(e=>e.id===i))))continue
		const parallel=only(b.path.filter(e=>[e.a,e.b].includes(tip.id)&&at.get(tip.id).some(q=>lane(q)&&end(q,tip.id)===end(e,tip.id))))
		if(!flag&&(!parallel||!tip.through.some(t=>t.includes(parallel.id)&&t.every(i=>b.path.some(e=>e.id===i)))))continue
		const runs=m.runs.map(([y,x,z])=>({a:upper.i,b:root.id,points:[[x,y],[z,y]]}))
		if(!supported([...runs,...a.path,...b.path],g.nodes,im))continue
		out.push({head:h.id,stem:s.id,mass:m.id,staff:s.staff,upper:a.path.map(e=>e.id),lower:b.path.map(e=>e.id),rows:[a.levels,b.levels],...(upper.shared?{shared:upper.e.id}:{}),...(parallel?{parallel:parallel.id}:{})})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.mass===q.mass||[...p.upper,...p.lower].some(i=>q.upper.includes(i)||q.lower.includes(i)))))
}
module.exports={candidates}
function apply(r,p,kind='pauză-pătrime'){
	const head=r.heads.find(h=>h.id===p.head),stem=r.stems.find(s=>s.id===p.stem)
	const flag=r.signals.find(t=>t.stems?.includes(p.stem))
	const link=r.links.headStem.find(t=>t.stemId===p.stem)
	const prior=structuredClone({head,stem,flag,link,touched:[]})
	r.heads=r.heads.filter(h=>h!==head)
	r.stems=r.stems.filter(s=>s!==stem)
	r.links.headStem=r.links.headStem.filter(t=>t!==link)
	r.signals=r.signals.filter(t=>t!==flag)
	for(const key of ['unexplained','residual','disagree'])for(const [i,t] of (r[key]||[]).entries()){
		if(!t.touches?.heads?.includes(p.head)&&!t.touches?.stems?.includes(p.stem)&&!t.stemContacts?.some(z=>z.stem===p.stem))continue
		prior.touched.push({key,i,item:structuredClone(t)})
		if(t.touches){
			t.touches.heads=t.touches.heads.filter(j=>j!==p.head)
			t.touches.stems=t.touches.stems.filter(j=>j!==p.stem)
		}
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>z.stem!==p.stem)
	}
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),edges=[...p.upper,...p.lower]
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>edges.includes(i))).map(t=>t.id)
	r.symbols.push({id,kind,staff:p.staff,edges,masses:p.mass==null?[]:[p.mass],strokes,hypothesis:true,duration:null,source:'pen-turn'})
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-turn',symbol:id,heads:[],stems:[],proof:p,prior,hypothesis:true,
		note:(kind==='pauză-optime'?'Coadă între contacte cu rânduri succesive. ':'Două brațe cu întoarcere pe rânduri distincte. ')+'Lectura anterioară ca notă rămâne o alternativă separată.'})
}
module.exports.apply=apply
