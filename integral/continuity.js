'use strict'
const fs=require('fs')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const dir='data/int-results/integral-continuity'
fs.mkdirSync(dir,{recursive:true})
for(const p of pages){
	const {flip,lines,groups}=require('../data/int-results/'+p+'.json')
	const input=require('../data/int-results/integral-shared/'+p+'.json')
	const {relations:r,res}=input
	const im=decodeGray('data/muscima-pp/images/'+p+'.png')
	const byId=new Map(res.lines.map(l=>[l.id,l]))
	const U=pt=>Math.round(pt[flip]),V=pt=>Math.round(pt[1-flip])
	const width=flip?im.height:im.width,height=flip?im.width:im.height
	const ink=(u,v)=>u>=0&&u<width&&v>=0&&v<height&&im.v[flip?u*im.width+v:v*im.width+u]
	const on=(l,pt)=>{
		const k=1+2*(U(pt)-l[0])
		return k>0&&k<l.length&&l[k]<=V(pt)&&V(pt)<=l[k+1]
	}
	function run(u,v){
		if(!ink(u,v))return null
		let a=u,b=u
		while(ink(a-1,v))--a
		while(ink(b+1,v))++b
		return [a,b]
	}
	function walk(a,b){
		let rows=[run(U(a),V(a))]
		if(!rows[0]||!ink(U(b),V(b)))return false
		const d=Math.sign(V(b)-V(a))
		for(let y=V(a);y!==V(b);){
			y+=d
			const next=[]
			for(const [lo,hi] of rows)for(let x=lo-1;x<=hi+1;x++){
				const pair=run(x,y)
				if(!pair)continue
				if(!next.length||next.at(-1)[1]<pair[0])next.push(pair)
				x=pair[1]
			}
			rows=next
			if(!rows.length)return false
		}
		return rows.some(([a,c])=>a<=U(b)&&U(b)<=c)
	}
	if(flip===null||!groups)throw Error('Ambiguous staff grouping for '+p)
	const groupOf=new Map(groups.flatMap((g,i)=>g.paths.map(j=>[lines[j],i])))
	const chords=require('./chords')(input,im)
	const {heads,bridges}=require('./contacts')(input,im,{flip,lines})
	const changes=[]
	const claimed=new Set([...r.beams,...r.barlines,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	for(const s of r.stems){
		if(!s.headPoint||!s.freePoint||!s.heads.length||s.lineIds.length!==1||claimed.has(s.lineId))continue
		if(r.stems.some(t=>t!==s&&t.lineIds.includes(s.lineId)))continue
		const l=byId.get(s.lineId)
		if(!l?.points.length)continue
		const a=s.headPoint,b=s.freePoint,d=Math.sign(V(b)-V(a))
		const pts=l.points.filter(q=>ink(U(q),V(q))).sort((x,y)=>d*(V(x)-V(y)))
		const c=pts.at(-1)
		if(!c||!d||d*(V(c)-V(b))<=0)continue
		const staff=lines.filter(t=>on(t,b))
		const more=lines.filter(t=>!staff.includes(t)&&pts.some(q=>d*(V(q)-V(b))>0&&on(t,q)))
		if(!staff.length||!more.length||!walk(b,c)||!walk(a,b))continue
		if(s.heads.some(id=>r.heads.find(h=>h.id===id).stems.length!==1))continue
		if(new Set([...staff,...more].map(l=>groupOf.get(l))).size!==1)continue
		const fresh=more.some(t=>!pts.some(q=>d*(V(q)-V(b))<=0&&on(t,q)))
		if(!fresh&&s.heads.length===1&&!chords.some(z=>z.id===s.id))continue
		if(s.x1===b[0]&&s.y1===b[1]){s.x1=c[0];s.y1=c[1]}
		else if(s.x2===b[0]&&s.y2===b[1]){s.x2=c[0];s.y2=c[1]}
		else continue
		changes.push({id:s.id,from:b,to:c,fresh})
		s.freePoint=c
	}
	function addHead(h){
		const s=r.stems.find(s=>s.id===h.id)
		const [x,y]=h.mid,id=1+Math.max(...r.heads.map(h=>h.id))
		r.heads.push({id,x,y,size:[0,0],staff:s.staff,stems:[s.id],alternatives:[{fill:'unresolved'}],hypothesis:true})
		s.heads.push(id)
		r.links.headStem.push({stemId:s.id,headId:id,hypothesis:true})
		changes.push({head:id,...h})
	}
	for(const h of chords)addHead(h)
	for(const h of heads.filter(t=>!t.dual&&t.beamed)){
		if(!heads.some(t=>t.dual&&t.id===h.id&&t.line===h.line))continue
		if(heads.some(t=>t.id===h.id&&t.line!==h.line))continue
		const s=r.stems.find(s=>s.id===h.id)
		if(!walk(s.headPoint,h.mid)||!walk(s.headPoint,s.freePoint))continue
		if(!s.heads.length)addHead(h)
	}
	for(const z of bridges.filter(t=>!t.dual&&t.hit>=2)){
		if(!bridges.some(t=>t.dual&&t.id===z.id&&t.line===z.line))continue
		if(bridges.some(t=>t.line===z.line&&t.id!==z.id))continue
		const b=r.beams.find(b=>b.id===z.id)
		b.lineIds.push(z.line)
		changes.push({beamId:z.id,...z})
	}
	for(const z of require('./crossings')(input,im)){
		if(z.groups.length!==1)continue
		const [beamId]=z.groups
		const confirmations=bridges.filter(t=>t.dual&&t.line===z.line)
		if(confirmations.length!==1||confirmations[0].staff||confirmations[0].id!==beamId)continue
		const b=r.beams.find(b=>b.id===beamId)
		b.lineIds.push(z.line)
		changes.push({beamId,...z})
	}
	fs.writeFileSync(dir+'/'+p+'.changes.json',JSON.stringify(changes))
	fs.writeFileSync(dir+'/'+p+'.json',JSON.stringify(input))
	fs.copyFileSync('data/int-results/integral-shared/'+p+'.meta.json',dir+'/'+p+'.meta.json')
}
