'use strict'
const {primitives}=require('./pen-motifs')
const {supported,sampled}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const inside=(m,h)=>m.runs.some(([y,l,z])=>y===Math.round(h.y)&&l<=Math.round(h.x)&&Math.round(h.x)<=z)
// A face adjacent to a path need not be inside it. Check separation
// using just the witnessed ink, leaving the original image unchanged.
function separates(path,nodes,face,w){
	const wall=new Set()
	let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
	for(const e of path)for(const p of [...sampled(e).points,...nodes[e.a].pixels,...nodes[e.b].pixels]){
		const [x,y]=p.map(Math.round)
		left=Math.min(x,left)
		right=Math.max(x,right)
		top=Math.min(y,top)
		bottom=Math.max(y,bottom)
		wall.add(y*w+x)
	}
	const [y,x]=face.runs[0],seen=new Set([y*w+x])
	for(const k of seen){
		const i=k%w,j=Math.floor(k/w)
		if(i<=left||i>=right||j<=top||j>=bottom)return false
		for(const n of [k-1,k+1,k-w,k+w])if(!wall.has(n))seen.add(n)
	}
	return true
}
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),out=[]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const node=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const arms=v=>at.get(v)||[]
	for(const h of r.heads){
		if(h.stems.length!==2)continue
		const ss=h.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s||s.staff!==h.staff||s.beams.length||s.beamCount||!s.heads.includes(h.id)))continue
		const a=node(ss[0].headPoint)
		if(!a||node(ss[1].headPoint)!==a)continue
		const heads=r.heads.filter(t=>ss.some(s=>s.heads.includes(t.id)))
		const peer=only(heads.filter(t=>t!==h))
		if(!peer||peer.staff!==h.staff||peer.stems.some(i=>!h.stems.includes(i)))continue
		const m=only(g.masses.filter(m=>m.nodes.includes(a.id)&&inside(m,h)))
		const target=only(g.masses.filter(m=>inside(m,peer)))
		if(!m||!target||m===target||r.heads.some(t=>!heads.includes(t)&&(inside(m,t)||inside(target,t))))continue
		const touches=t=>t.heads?.some(i=>heads.some(q=>q.id===i))||t.stems?.some(i=>h.stems.includes(i))
		if(r.symbols.some(touches)||r.signals.some(t=>touches(t)&&t.kind!=='umplere-ambiguă')||
			r.links.accidentalHead.some(t=>heads.some(q=>q.id===t.headId)))continue
		const pairs=ss.map(s=>only(a.through.filter(pair=>pair.every(id=>edges.get(id).includes(s.lineId)&&!rows.has(s.lineId)))))
		if(!pairs.every(Boolean)||new Set(pairs.flat()).size!==pairs.flat().length)continue
		// Traverse one arm of each paired stroke to its first contact
		// with the other mass. Preserve every staff crossing.
		function paths(id){
			const found=[],seen=new Set([a.id]),path=[]
			let v=a.id,e=g.edges[id]
			while(e){
				v=other(e,v)
				if(seen.has(v))break
				seen.add(v)
				path.push(e.id)
				if(target.nodes.includes(v)){
					found.push([...path])
					break
				}
				if(g.nodes[v].masses.length)break
				for(const t of arms(v))if(t!==e&&target.nodes.includes(other(t,v))&&edges.get(t.id).some(k=>!rows.has(k)))found.push([...path,t.id])
				const pair=only(g.nodes[v].through.filter(p=>p.includes(e.id)))
				const next=pair&&only(pair.filter(k=>k!==e.id))
				if(next===undefined||found.length)break
				e=g.edges[next]
			}
			return found
		}
		const routes=pairs.map(pair=>only(pair.flatMap(paths)))
		if(!routes.every(Boolean))continue
		const loop=routes.flat()
		if(new Set(loop).size!==loop.length)continue
		const faces=g.faces.filter(f=>f.boundary.masses.includes(target.id)&&loop.every(i=>f.boundary.edges.includes(i))&&enclosed(f,im))
		if(!faces.length)continue
		const nodes=g.nodes.slice()
		for(const mass of [m,target]){
			const n=mass===m?a.id:target.nodes.find(v=>arms(v).some(e=>loop.includes(e.id)))
			nodes[n]={...nodes[n],pixels:[...nodes[n].pixels,...mass.runs.flatMap(([j,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,j]))]}
		}
		const ids=[...new Set([...pairs.flat(),...loop])]
		if(!supported(ids.map(i=>g.edges[i]),nodes,im))continue
		const cell=faces.filter(f=>separates(loop.map(i=>g.edges[i]),nodes,f,im.width))
		if(!cell.length)continue
		out.push({stems:[...h.stems],heads:heads.map(t=>t.id),staff:h.staff,pivot:a.id,masses:[m.id,target.id],
			routes,edges:ids,faces:cell.map(f=>f.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.stems.some(i=>q.stems.includes(i))))
}
module.exports={candidates}
function apply({relations:r},p){
	const hasHead=i=>p.heads.includes(i),hasStem=i=>p.stems.includes(i)
	const heads=r.heads.filter(h=>hasHead(h.id)),stems=r.stems.filter(s=>hasStem(s.id))
	const signals=r.signals.filter(t=>t.stems?.some(hasStem)||t.heads?.some(hasHead))
	const links=r.links.headStem.filter(t=>hasHead(t.headId)||hasStem(t.stemId))
	const prior=structuredClone({heads,stems,links,signals,touched:[]})
	r.heads=r.heads.filter(h=>!hasHead(h.id))
	r.stems=r.stems.filter(s=>!hasStem(s.id))
	r.links.headStem=r.links.headStem.filter(t=>!links.includes(t))
	r.signals=r.signals.filter(t=>!signals.includes(t))
	for(const key of ['unexplained','residual','disagree'])for(const [i,t] of (r[key]||[]).entries()){
		if(!t.touches?.heads?.some(hasHead)&&!t.touches?.stems?.some(hasStem)&&!t.stemContacts?.some(z=>hasStem(z.stem)))continue
		prior.touched.push({key,i,item:structuredClone(t)})
		if(t.touches){
			t.touches.heads=t.touches.heads.filter(j=>!hasHead(j))
			t.touches.stems=t.touches.stems.filter(j=>!hasStem(j))
		}
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>!hasStem(z.stem))
	}
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,kind:'semn-nedecis',staff:p.staff,edges:p.edges,masses:p.masses,
		source:'pen-return-cell',hypothesis:true,duration:null})
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-return-cell',symbol:id,heads:[],stems:[],
		staves:[p.staff],proof:p,prior,hypothesis:true,
		note:'Două căi închid hârtia între aceleași mase. Alterația și lectura anterioară ca note rămân nedecise.'})
}
module.exports.apply=apply
