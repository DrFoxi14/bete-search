'use strict'
const {evidence,chain}=require('./beam-lanes')
const {routes}=require('./ink-route')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const one=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function ladders(ctx,im){
	const {g,r,free,isolated,rows}=ctx
	const {byId,incident,ink,valid}=evidence(ctx,im),route=routes(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const available=e=>!claimed.has(e.id)&&valid([e])
	const leaf=v=>incident[v].length===1&&!g.nodes[v].masses.length
	const labels=e=>distinct(e.lineIds.map(i=>rows.get(i)).filter(Boolean))
	const through=(v,a,b)=>a!==b&&g.nodes[v].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id))
	const options=[]
	const taken=new Set(r.signals.flatMap(t=>(t.items||[]).filter(a=>a.kind==='trăsătură').map(a=>a.id)))
	for(const t of r.unexplained)if(t.kind==='trăsătură'&&taken.has(t.id))for(const e of t.edges||[])claimed.add(e)
	function solid(m){
		const points=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
		return points.length&&continuous([{a:0,b:0,points}],[{pixels:[]}],im)&&
			!r.symbols.some(t=>t.masses?.includes(m.id))&&!r.signals.some(t=>t.items?.some(a=>a.kind==='masă'&&a.id===m.id))
	}
	function tracks(v){
		const choices=[]
		for(const line of distinct(incident[v].flatMap(e=>e.lineIds)).filter(free)){
			const path=route(line),es=path?path.edges.map(i=>byId.get(i)):ink(line)
			const nodes=chain(es)
			if(!nodes||!valid(es)||es.some(e=>claimed.has(e.id)))continue
			if(nodes.at(-1)===v)nodes.reverse()
			if(nodes[0]===v)choices.push({line,nodes,edges:ids(es)})
		}
		return choices
	}
	// Follow the paired exits of a stroke through the staff up to a leaf.
	function arm(root,start,staff){
		const es=[],crossings=[]
		let v=root,e=start
		while(e&&!es.includes(e)&&available(e)){
			es.push(e)
			v=other(e,v)
			if(leaf(v)){
				const line=one(e.lineIds.filter(i=>free(i)&&ink(i).includes(e)&&es.every(t=>t.lineIds.includes(i))))
				if(line!==undefined&&crossings.length)return {end:v,line,edges:ids(es),crossings}
				return
			}
			const next=one(incident[v].filter(t=>t!==e&&through(v,e,t)))
			const sides=incident[v].filter(t=>t!==e&&t!==next)
			if(!next||sides.length!==2||!through(v,...sides)||!sides.every(t=>available(t)&&labels(t).some(l=>l.startsWith(staff+'/'))))return
			crossings.push(v)
			e=next
		}
	}
	// Every intermediate junction of the inner path must have a private
	// connector to a distinct junction on the outer path in the same order.
	function join(a,b,staff){
		if(a.nodes.some(v=>b.nodes.includes(v)))return
		const links=[]
		let cursor=0
		for(const v of a.nodes.slice(1)){
			const cross=one(incident[v].filter(e=>b.nodes.includes(other(e,v))))
			if(!cross||!available(cross))return
			const tip=other(cross,v),j=b.nodes.indexOf(tip)
			if(j<=cursor)return
			cursor=j
			const line=one(cross.lineIds.filter(i=>free(i)&&![a.line,b.line].includes(i)&&ink(i).includes(cross)))
			if(line===undefined)return
			const exits=incident[v].filter(e=>e!==cross&&!a.edges.includes(e.id))
			if(v===a.nodes.at(-1)){
				if(exits.length||j!==b.nodes.length-1||incident[tip].length!==2)return
				links.push({line,tip,end:v,edges:[cross.id],gate:v})
			}else{
				if(exits.length!==1)return
				const side=arm(v,exits[0],staff)
				if(!side)return
				links.push({...side,gate:v,tip,edges:[cross.id,...side.edges]})
			}
		}
		if(b.nodes.some(v=>incident[v].some(e=>a.nodes.includes(other(e,v))&&!links.some(l=>l.edges.includes(e.id)))))return
		return links
	}
	// A subpixel endpoint may round to background. Test its recorded node
	// pixels against the rest of the edge, never snap it to another pixel.
	function anchorPath(s,entry){
		const es=distinct(s.lineIds.flatMap(ink)),vs=chain(es)
		if(!vs||!es.includes(entry)||!vs.every(v=>g.nodes[v].pixels.length))return
		if(at(vs.at(-1),s.headPoint))vs.reverse()
		const end=vs[0]
		if(!at(end,s.headPoint)||!leaf(end)||!ends(entry).includes(vs.at(-1)))return
		const gaps=[]
		for(const e of es){
			if(claimed.has(e.id))return
			if(valid([e]))continue
			if(!ends(e).includes(end))return
			const points=e.points.filter((p,i)=>{
				if(i&&i!==e.points.length-1||!at(end,p))return true
				const [x,y]=p.map(Math.round)
				if(im.v[x+y*im.width])return true
				gaps.push({edge:e.id,node:end,point:p})
				return false
			})
			if(!points.length||!valid([{...e,points}]))return
		}
		for(const v of vs.slice(1,-1)){
			const inside=incident[v].filter(e=>es.includes(e)),outside=incident[v].filter(e=>!es.includes(e))
			if(inside.length!==2||!through(v,...inside)||outside.length!==2||!through(v,...outside))return
			if(!outside.every(e=>labels(e).some(l=>l.startsWith(s.staff+'/'))&&available(e)))return
		}
		return {end,edges:ids(es),crossings:vs.slice(1,-1),gaps}
	}
	for(const s of isolated){
		if(!s.freePoint||s.heads.length!==1)continue
		const h=r.heads.find(h=>h.id===s.heads[0])
		const m=one(g.masses.filter(m=>m.x===h?.x&&m.y===h?.y))
		if(!m||h.stems.length!==1||!solid(m))continue
		const ports=m.nodes.flatMap(v=>incident[v])
		if(ports.length!==3||!ports.every(available))continue
		const trunk=ports.filter(e=>e.lineIds.some(i=>s.lineIds.includes(i)))
		const exit=one(trunk.filter(e=>ends(e).some(v=>at(v,s.freePoint))))
		const entry=one(trunk.filter(e=>e!==exit)),road=one(ports.filter(e=>!trunk.includes(e)))
		if(!exit||!entry||!road)continue
		const support=anchorPath(s,entry)
		if(!support)continue
		const tip=ends(exit).find(v=>at(v,s.freePoint)),root=ends(road).find(v=>m.nodes.includes(v))
		const contacts=ports.map(e=>one(ends(e).filter(v=>m.nodes.includes(v))))
		if(contacts.some(v=>v===undefined||!g.nodes[v].masses.includes(m.id)))continue
		const points=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
		if(!contacts.every(v=>continuous([{a:v,b:root,points}],g.nodes,im)))continue
		for(const inner of tracks(root))for(const outer of tracks(tip)){
			const links=join(inner,outer,s.staff)
			if(!links)continue
			const c=resolve({s,h,m,entry,exit,inner,outer,links})
			if(c)options.push({...c,support})
		}
	}
	function resolve({s,h,m,entry,exit,inner,outer,links}){
		const sign=Math.sign(U(g.nodes[outer.nodes.at(-1)])-U(g.nodes[outer.nodes[0]]))
		const pos=p=>sign*U(p),u=v=>pos(g.nodes[v])
		const ordered=vs=>vs.every((v,i)=>!i||u(vs[i-1])<u(v))
		if(!ordered(inner.nodes)||!ordered([outer.nodes[0],...links.map(t=>t.tip)]))return
		const staff=s.staff,hs=r.heads.filter(t=>t.staff===staff).sort((a,b)=>pos(a)-pos(b))
		const k=hs.indexOf(h),prior=hs[k-1],peer=hs[k+1],after=hs[k+2]
		if(!prior||!peer||!after||peer.stems.length!==1)return
		const old=isolated.find(t=>t.id===peer.stems[0])
		if(!old||old.heads.length!==1||!old.headPoint||!old.freePoint)return
		const near=links.at(-2),last=links.at(-1)
		if(!near||!(u(near.tip)<u(last.tip)&&u(last.tip)<pos(after)))return
		const branch=one(old.lineIds.flatMap(ink).filter(e=>ends(e).some(v=>at(v,old.headPoint))&&ends(e).some(v=>at(v,old.freePoint)&&leaf(v))))
		if(!branch||!available(branch))return
		const row=near.crossings.at(-1)
		const twigs=[]
		for(const side of incident[row].filter(e=>labels(e).some(l=>l.startsWith(staff+'/')))){
			const joint=other(side,row)
			if(!available(side)||!(u(row)<u(joint)&&u(joint)<pos(after)))continue
			const forward=one(incident[joint].filter(e=>through(joint,side,e)))
			if(!forward||!available(forward)||!labels(forward).some(l=>labels(side).includes(l)))continue
			const twig=one(incident[joint].filter(e=>e!==side&&e!==forward))
			if(!twig||!leaf(other(twig,joint))||!available(twig))continue
			const line=one(twig.lineIds.filter(i=>free(i)&&ink(i).includes(twig)))
			if(line===undefined)continue
			const samples=twig.points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
			const mean=j=>samples.reduce((a,p)=>a+p[j],0)/twig.points.length
			twigs.push({line,edge:twig.id,joint,side:side.id,forward:forward.id,x:mean(0),y:mean(1)})
		}
		const twig=one(twigs)
		if(!twig||!(pos(peer)<pos(twig)&&pos(twig)<pos(after)))return
		const st=r.staves.find(t=>t.id===staff)
		const all=r.staves.flatMap(t=>t.rows)
		const band=p=>all.filter(l=>V(p)>l.a+l.b*U(p)).length
		const above=V(g.nodes[near.end])<V(g.nodes[near.tip])
		const outside=p=>band(p)===all.filter(l=>l.a+l.b*U(p)<st.rows[0].a+st.rows[0].b*U(p)).length+(above?0:st.rows.length)
		const masses=g.masses.filter(t=>pos(prior)<pos(t)&&pos(t)<pos(peer)&&t!==m&&
			outside(t)&&
			!hs.some(p=>p.x===t.x&&p.y===t.y)&&solid(t)).sort((a,b)=>pos(a)-pos(b))
		const distant=links.slice(0,-2)
		if(masses.length!==distant.length+1||!ordered([outer.nodes[0],...distant.map(t=>t.end),near.end]))return
		if(r.links.accidentalHead?.some(t=>[h.id,peer.id].includes(t.headId)))return
		return {staff,anchor:s.id,head:h.id,peer:peer.id,replace:old.id,mass:m.id,ports:ids([entry,exit]),branch:branch.id,
			inner,outer,links,twig,masses:masses.map(t=>t.id)}
	}
	function resources(c){
		return [c.anchor,c.replace].map(i=>'stem'+i).concat(c.masses.map(i=>'mass'+i),
			[c.inner.line,c.outer.line,c.twig.line,...c.links.map(t=>t.line)].map(i=>'line'+i))
	}
	return options.filter(c=>!options.some(t=>t!==c&&resources(t).some(i=>resources(c).includes(i))))
}
module.exports={ladders}
