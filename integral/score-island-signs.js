'use strict'
const {islands,inspect}=require('./ink-islands')
const {owner}=require('./score-sharp-grid')
const ends=e=>[e.a,e.b]
function shape(g,b,frame,holes){
	const coord=([a,c])=>p=>a*p.x+c*p.y
	const U=coord(frame.d),V=coord(frame.n)
	const es=b.edges.map(i=>g.edges[i]),at=new Map()
	for(const e of es)for(const v of ends(e)){
		if(!at.has(v))at.set(v,[])
		at.get(v).push(e)
	}
	if(at.size!==b.nodes.length||b.nodes.some(i=>!at.has(i)))return
	const vs=b.nodes.map(i=>g.nodes[i]),tips=vs.filter(t=>t.kind==='end').sort((a,c)=>V(a)-V(c))
	if(vs.some(t=>(at.get(t.id).length===1)!==(t.kind==='end')))return
	const core=vs.filter(t=>t.kind!=='end')
	if(!core.length)return
	const seen=new Set([core[0].id])
	for(const v of seen)for(const e of at.get(v))seen.add(e.a+e.b-v)
	if(seen.size!==vs.length)return
	const root=t=>{
		const [e]=at.get(t.id)
		return g.nodes[e.a+e.b-t.id]
	}
	const span=(a,f)=>{
		let lo=Infinity,hi=-Infinity
		for(const p of a){lo=Math.min(lo,f(p));hi=Math.max(hi,f(p))}
		return [lo,hi]
	}
	if(holes.length===1&&tips.length===1&&es.length===vs.length){
		const [tip]=tips,p=root(tip)
		const [left]=span(holes[0],U),[top]=span(holes[0],V)
		if(U(p)<left&&V(tip)<top&&V(tip)<V(p))return {kind:'bemol',via:'closed-return'}
	}
	if(holes.length===1&&tips.length===2&&es.length===vs.length){
		const [a,c]=tips,[p,q]=tips.map(root)
		const [left,right]=span(holes[0],U),[top,bottom]=span(holes[0],V)
		if(!(V(a)<V(p)&&V(p)<top&&bottom<V(q)&&V(q)<V(c)))return
		if(U(p)<left&&U(q)<left)return {kind:'bemol',via:'return'}
		if(U(a)<U(c)&&U(p)<U(q)&&U(p)<right&&U(q)>left)return {kind:'becar',via:'opposed'}
	}
	if(es.length-vs.length+1!==holes.length)return
	const [top,bottom]=span(core,V)
	if(!holes.length&&tips.length===3){
		const [a,c,d]=tips,p=root(a)
		if(!(V(a)<top&&V(p)<V(c)&&V(p)<V(d)&&at.get(p.id).length===3))return
		const back=[c,d].find(t=>root(t)!==p)
		if(!back||![c,d].some(t=>root(t)===p))return
		if(U(root(back))>Math.max(U(p),U(back)))return {kind:'bemol',via:'open-return'}
	}
	// Four strokes may touch along their interior, leaving all eight
	// terminals but no central paper cell.
	if(tips.length===8){
		const above=tips.slice(0,2),below=tips.slice(-2),middle=tips.slice(2,-2)
		if(!(V(above[1])<top&&bottom<V(below[0])&&V(above[1])<V(middle[0])&&V(middle.at(-1))<V(below[0])))return
		const [left,right]=span([...above,...below],U)
		if(middle.filter(t=>U(t)<left).length===2&&middle.filter(t=>U(t)>right).length===2)
			return {kind:'diez',via:holes.length?'crossings':'open-crossings'}
	}
}
function review(input,im){
	const {relations:r,res:{graph:g}}=input
	const {groups,labels}=islands(g,im)
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(y=>y.lineIds)))
	const open=[]
	for(const b of groups){
		if(b.border||b.split||!b.edges.length||b.masses.length||b.edges.some(i=>g.edges[i].lineIds.some(j=>rows.has(j))))continue
		if(r.symbols.some(s=>s.edges?.some(i=>b.edges.includes(i))))continue
		if(!b.edges.every(i=>g.edges[i].points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)])))continue
		const vs=b.nodes.map(i=>g.nodes[i])
		if(!vs.some(t=>t.kind==='end')||!vs.some(t=>t.kind!=='end'))continue
		const body=inspect(b,labels,im)
		if(!body)continue
		const sign=shape(g,b,r.frame,body.holes)
		if(!sign)continue
		const core=body.holes[0]||vs
		const matches=r.staves.map(st=>owner(r,st,body.ink,core)).filter(Boolean)
		if(matches.length!==1)continue
		open.push({...sign,...matches[0],edges:b.edges,masses:b.masses,seed:b.seed,size:b.size})
	}
	return {claims:open.filter(q=>!open.some(t=>t!==q&&t.head===q.head)),conditional:true,reconstructed:false}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	let id=Math.max(-1,...symbols.map(t=>t.id))+1
	for(const proof of trial.claims){
		const {head,stem,staff,kind,edges,masses}=proof
		if(!['diez','becar','bemol'].includes(kind)||!edges.length||masses.length||
			!r.heads.some(t=>t.id===head&&t.staff===staff&&t.stems.length===1&&t.stems[0]===stem)||
			!r.stems.some(t=>t.id===stem&&t.staff===staff&&t.heads.includes(head))||
			accidentalHead.some(t=>t.head===head)||symbols.some(t=>t.edges?.some(i=>edges.includes(i))))
			throw Error('Stale island sign')
		const source='island-signs'
		symbols.push({id,staff,kind,edges,masses,strokes:[],source,hypothesis:true,proof})
		accidentalHead.push({symbol:id++,head,staff,source,contact:'island',hypothesis:true,proof})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={review,shape,project}
