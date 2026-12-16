'use strict'
const {primitives}=require('./pen-motifs')
const {pixels}=require('./gap-mass')
const {feedback}=require('./score-feedback')
const dot=([a,b],p)=>a*p.x+b*p.y
function profile({relations:r,res}){
	const g=res.graph,{at,edges}=primitives(res),marks=[]
	for(const u of r.unexplained){
		if(u.kind!=='masă'||u.touches?.rows?.length!==1||['heads','stems','beams','barlines'].some(k=>u.touches[k]?.length))continue
		const [staff,j]=u.touches.rows[0],st=r.staves.find(s=>s.id===staff)
		if(!st||j!==Math.floor(st.rows.length/2)||!j)continue
		const m=g.masses[u.id],row=st.rows[j]
		if(m.holes||!m.lobes.length)continue
		const ports=[]
		for(const v of m.nodes)for(const e of at.get(v)||[]){
			if(!m.nodes.includes(e.a+e.b-v))ports.push({node:g.nodes[v],edge:e})
		}
		if(!ports.length||!ports.every(t=>edges.get(t.edge.id).some(k=>row.lineIds.includes(k))))continue
		const side=(q,p)=>dot(r.frame.n,p)-q.a-q.b*dot(r.frame.d,p)
		if(!m.lobes.every(p=>side(st.rows[j-1],p)>0&&ports.every(t=>side(row,p)<side(row,t.node))))continue
		const along=p=>dot(r.frame.d,p)
		if(!ports.some(t=>along(t.node)<along(m))||!ports.some(t=>along(t.node)>along(m)))continue
		const owners=r.symbols.filter(t=>t.masses?.includes(m.id))
		if(owners.length&&!(owners.length===1&&owners[0].kind==='pauză-doime'))continue
		if(r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id)))continue
		const bars=r.barlines.filter(t=>t.staves.includes(staff)&&Number.isFinite(t.U)).sort((a,b)=>a.U-b.U)
		const positions=pixels(m).map(([x,y])=>along({x,y}))
		const left=bars.filter(t=>positions.every(x=>t.U<x)).at(-1),right=bars.find(t=>positions.every(x=>t.U>x))
		if(!left||!right||bars.indexOf(right)!==bars.indexOf(left)+1)continue
		marks.push({staff,mass:m.id,ports:ports.map(t=>t.edge.id),...(owners.length?{symbol:owners[0].id}:{}),
			bars:[left.id,right.id],lo:left.U,hi:right.U})
	}
	return marks
}
function candidates(input,im,model){
	const {res}=input,marks=profile(input),out=[]
	const events=t=>model.vars.flatMap((v,i)=>v.kind!=='beam'&&v.staff===t.staff&&v.lo>t.lo&&v.hi<t.hi?[i]:[])
	const key=t=>t.bars.join()
	for(const q of marks.filter(t=>t.symbol===undefined)){
		const matching=marks.filter(t=>key(t)===key(q)&&t.staff===q.staff&&t.symbol===undefined)
		if(matching.length!==1)continue
		const local=events(q),witnesses=[]
		if(!local.length)continue
		for(const ref of marks.filter(t=>t.symbol!==undefined&&key(t)===key(q)&&t.staff!==q.staff)){
			const peer=events(ref)
			const symbol=peer.find(i=>model.vars[i].kind==='rest'&&model.vars[i].ref===ref.symbol)
			if(symbol===undefined||model.independent.some(c=>c.ids.some(i=>local.includes(i))&&c.ids.some(i=>peer.includes(i))))continue
			const result=feedback(model,local,{peer,required:{id:symbol,reading:'rest'}})
			for(const w of result.requests){
				if(BigInt(w.delta)!==2n*BigInt(model.unit))continue
				const pick=w.reference.find(([id])=>id===symbol)
				if(!pick||model.vars[symbol].choices[pick[1]].reading!=='rest')continue
				witnesses.push({staff:ref.staff,symbol:ref.symbol,...w})
			}
		}
		if(!witnesses.length)continue
		const mass=res.graph.masses[q.mass]
		if(!pixels(mass).every(([x,y])=>im.v[y*im.width+x]))continue
		const open=model.open.filter(o=>(o.staff==null||o.staff===q.staff)&&(!o.range||o.range[1]>=q.lo&&o.range[0]<=q.hi))
		out.push({...q,witnesses,open,conditional:true})
	}
	return out
}
function apply({relations:r},p){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,staff:p.staff,kind:'pauză-doime',edges:[],masses:[p.mass],strokes:[],
		hypothesis:true,duration:null,source:'pen-page-profile'})
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-page-profile',symbol:id,heads:[],stems:[],proof:p,hypothesis:true})
}
module.exports={profile,candidates,apply}
