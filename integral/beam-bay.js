'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
const at=(p,n)=>p&&p[0]===n.x&&p[1]===n.y
function bays(ctx,im){
	const {g,r,rows,free,edges}=ctx,{incident,ink,valid,strokes,byId}=evidence(ctx,im)
	const unclaimed=new Set(strokes.flatMap(t=>t.edges))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const u=v=>U(g.nodes[v]),v=i=>V(g.nodes[i])
	const inside=(x,l,h)=>l<x&&x<h
	const leaf=i=>incident[i].length===1&&!g.nodes[i].masses.length
	const lane=(e,k)=>e.lineIds.some(i=>rows.get(i)===k)
	const crosses=(i,k)=>incident[i].filter(e=>lane(e,k)).length>=2
	const owned=new Set(r.signals.flatMap(a=>a.items?.filter(t=>t.kind==='masă').map(t=>t.id)||[]))
	const masses=g.masses.filter(m=>r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id)&&!owned.has(m.id)&&
		!r.heads.some(h=>h.x===m.x&&h.y===m.y))
	function onRow(m,k){
		if(m.nodes.length!==2)return false
		return m.nodes.every(i=>incident[i].some(e=>!m.nodes.includes(other(e,i))&&lane(e,k)&&valid([e])))
	}
	function isolated(m,insideCell){
		if(m.holes||!m.runs.length)return false
		const cells=new Set()
		for(const [y,l,h] of m.runs)for(let x=l;x<=h;x++)cells.add(x+y*im.width)
		const seen=new Set([cells.values().next().value])
		for(const i of seen){
			if(!im.v[i])return false
			for(const a of [-1,0,1])for(const b of [-1,0,1]){
				const x=i%im.width+a,j=i+a+b*im.width
				if(x<0||x>=im.width||!im.v[j])continue
				if(!insideCell({x,y:Math.floor(j/im.width)}))return false
				seen.add(j)
			}
		}
		return [...cells].every(i=>seen.has(i))
	}
	function match(st,k,d,a,b,anchor,left,tail){
		const row=i=>st.id+'/'+i
		const boundary=incident[a].filter(e=>e!==left&&e!==tail&&lane(e,row(k))&&u(other(e,a))<u(a)&&e.lineIds.some(i=>rows.get(i)===row(k)&&ink(i).includes(e))&&valid([e]))
		if(boundary.length!==1)return
		const low=u(other(boundary[0],a)),high=u(b)
		const band=m=>st.rows.filter(t=>V(m)>t.a+t.b*U(m)).length
		const space=d>0?k+2:k-1
		const local=masses.filter(m=>inside(U(m),low,high)&&band(m)===space)
		const first=local.filter(m=>onRow(m,row(k+2*d)))
		if(first.length!==1)return
		const [head]=first
		const dots=local.filter(m=>U(m)>U(head)&&isolated(m,p=>band(p)===space&&inside(U(p),U(head),high)))
		if(dots.length!==1||local.some(m=>m!==dots[0]&&U(m)>U(head)))return
		const [dot]=dots
		if(!head.nodes.every(i=>u(i)<U(dot)))return
		if(anchor){
			const h=r.heads.find(h=>h.id===anchor.heads[0])
			if(!h||h.stems.length!==1||h.staff!==st.id||U(h)<=U(dot))return
			return {mass:head.id,dot:dot.id,existing:h.id}
		}
		const second=masses.filter(m=>onRow(m,row(k+d))&&m.nodes.some(i=>u(i)<high)&&m.nodes.some(i=>u(i)>high))
		if(second.length===1&&U(second[0])>U(dot)&&second[0]!==head)return {mass:head.id,dot:dot.id,peer:second[0].id}
	}
	function hook(i,a,b){
		const options=[]
		for(const line of unique(incident[i].flatMap(e=>e.lineIds.filter(free)))){
			const es=ink(line)
			if(!es.some(e=>ends(e).includes(i))||!es.some(e=>unclaimed.has(e.id))||!valid(es))continue
			const sites=unique(es.flatMap(ends))
			if(!sites.some(leaf)||!sites.every(j=>j===i||inside(u(j),u(a),u(b))))continue
			options.push({line,edges:es.map(e=>e.id).sort((a,b)=>a-b)})
		}
		if(options.length===1)return options[0]
	}
	function rowPath(x,y,k,stub){
		const path=[]
		while(x!==y){
			const es=incident[x].filter(e=>(lane(e,k)||stub.edges.includes(e.id))&&u(other(e,x))>u(x)&&u(other(e,x))<=u(y)&&valid([e]))
			if(es.length!==1)return
			path.push(es[0])
			x=other(es[0],x)
		}
		if(valid(path))return path.map(e=>e.id)
	}
	const out=[]
	for(const st of r.staves)for(const [k,row] of st.rows.entries()){
		for(const base of unique(row.lineIds.flatMap(i=>edges.get(i)))){
			if(!valid([base]))continue
			const [a,b]=ends(base).sort((x,y)=>u(x)-u(y))
			if(u(a)>=u(b)||!crosses(a,st.id+'/'+k)||!crosses(b,st.id+'/'+k))continue
			for(const d of [-1,1]){
				if(!st.rows[k+2*d]||!st.rows[k-d])continue
				const upper=st.id+'/'+(k-d)
				const up=i=>incident[i].filter(e=>d*(v(i)-v(other(e,i)))>0&&crosses(other(e,i),upper)&&valid([e]))
				for(const left of up(a)){
					if(!unclaimed.has(left.id))continue
					const lines=left.lineIds.filter(i=>free(i)&&ink(i).includes(left))
					if(lines.length!==1)continue
					const [line]=lines,x=other(left,a)
					const tails=incident[a].filter(e=>e!==left&&ink(line).includes(e)&&unclaimed.has(e.id)&&valid([e]))
					if(tails.length!==1)continue
					const start=other(tails[0],a)
					for(const right of up(b)){
						const y=other(right,b)
						if(u(x)>=u(y))continue
						const stub=hook(y,x,y)
						if(!stub)continue
						const rhs=right.lineIds.filter(i=>ink(i).includes(right)&&!rows.has(i))
						if(rhs.length!==1)continue
						const [peer]=rhs
						const anchors=r.stems.filter(s=>s.lineIds.includes(peer)&&s.heads.length===1&&!s.beams.length)
						if(anchors.length>1||(!anchors.length&&!free(peer)))continue
						const [anchor]=anchors
						const across=rowPath(x,y,upper,stub)
						if(!across)continue
						const heads=match(st,k,d,a,b,anchor,left,tails[0])
						if(!heads)continue
						const common={across,staff:st.id,line,peer,start,x,y,a,b,heads,stub,base:base.id,left:left.id,right:right.id,tail:tails[0].id}
						const joins=incident[y].filter(e=>e!==right&&(anchor?anchor.lineIds.some(i=>ink(i).includes(e)):!crosses(other(e,y),upper))&&d*(v(y)-v(other(e,y)))>0&&valid([e]))
						for(const join of joins){
							const z=other(join,y)
							if(!anchor){
								const continuation=join.lineIds.filter(i=>free(i)&&right.lineIds.includes(i)&&ink(i).includes(join))
								if(continuation.length!==1)continue
								const bridges=incident[z].filter(e=>other(e,z)===x&&unclaimed.has(e.id)&&valid([e]))
								if(bridges.length!==1)continue
								const bars=bridges[0].lineIds.filter(i=>free(i)&&ink(i).includes(bridges[0]))
								if(bars.length!==1||!valid([left,bridges[0],join,right,base]))continue
								out.push({...common,z,join:join.id,extension:continuation[0],main:bars[0],beam:[bridges[0].id]})
							}else{
								const signals=r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.length===1&&t.stems[0]===anchor.id&&t.items?.length&&t.items.every(u=>u.kind==='trăsătură'))
								if(signals.length!==1||!anchor.lineIds.some(i=>join.lineIds.includes(i)))continue
								const [signal]=signals
								const items=signal.items.map(it=>r.unexplained.find(t=>t.kind===it.kind&&t.id===it.id))
								if(items.some(t=>!t?.edges))continue
								const beam=unique(items.flatMap(t=>t.edges)).sort((a,b)=>a-b)
								const es=beam.map(i=>byId.get(i)),path=chain(es)
								if(!path||!valid(es))continue
								if(!at(anchor.freePoint,g.nodes[path[0]]))path.reverse()
								const end=path.at(-1),tip=path[0]
								if(!at(anchor.freePoint,g.nodes[tip])||!leaf(end)||!inside(u(end),u(a),u(b)))continue
								const bars=es[0].lineIds.filter(i=>free(i)&&es.every(e=>e.lineIds.includes(i)))
								if(bars.length!==1)continue
								const arm=incident[z].filter(e=>other(e,z)===tip&&anchor.lineIds.some(i=>e.lineIds.includes(i)))
								if(arm.length!==1||!valid([...es,...arm,join,right]))continue
								out.push({...common,z:tip,join:join.id,arm:arm[0].id,anchor:anchor.id,main:bars[0],beam,detached:true})
							}
						}
					}
				}
			}
		}
	}
	const ids=c=>[c.line,c.peer,c.extension,c.stub.line,c.main].filter(i=>i!==undefined)
	const claimed=c=>[c.heads.mass,c.heads.peer,c.heads.dot].filter(i=>i!==undefined)
	return out.filter(c=>unique(ids(c)).length===ids(c).length&&!out.some(t=>t!==c&&
		(ids(t).some(i=>ids(c).includes(i))||claimed(t).some(i=>claimed(c).includes(i)))))
}
module.exports={bays}
