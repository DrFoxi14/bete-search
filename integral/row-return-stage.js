'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {returns,detached}=require('./row-return')
const dir='data/int-results/integral-row-return'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-pocket/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const changes=returns(ctx,im)
	for(const c of changes){
		const s=r.stems.find(s=>s.id===c.peer)
		const stem=1+Math.max(...r.stems.map(s=>s.id),...(r.ownershipConflicts||[]).flatMap(t=>t.stems))
		const head=1+Math.max(...r.heads.map(h=>h.id),...(r.ownershipConflicts||[]).map(t=>t.head))
		const terminal=g.edges.find(e=>e.id===c.route.at(-1))
		const points=terminal.b===c.leaf?terminal.points:terminal.points.slice().reverse()
		const [x,y]=points[Math.floor(points.length/2)]
		const {x:x1,y:y1}=g.nodes[c.joint],{x:x2,y:y2}=g.nodes[terminal.a===c.leaf?terminal.b:terminal.a]
		const claimed=new Set([...c.route,...c.bridge])
		const prior={stem:structuredClone(s),heads:[],signals:[],ink:[]}
		for(const h of r.heads.filter(h=>s.heads.includes(h.id))){
			prior.heads.push(structuredClone(h))
			h.duration=null
		}
		const alt=detached(ctx,c,im)
		if(alt){
			c.detached=alt
			const i=r.heads.findIndex(h=>h.id===alt.head)
			const j=r.links.headStem.findIndex(a=>a.headId===alt.head&&a.stemId===s.id)
			prior.link=r.links.headStem[j]
			const {x,y}=g.nodes[alt.center]
			r.heads[i]={id:alt.head,staff:s.staff,x,y,stems:[s.id],size:[0,0],lineId:alt.line,
				duration:null,alternatives:[{fill:'unresolved'}],hypothesis:true}
			r.links.headStem[j]={headId:alt.head,stemId:s.id,contact:'detached',hypothesis:true}
			for(const id of alt.arms)claimed.add(id)
			r.signals.push({kind:'cap-detașat',heads:[alt.head],stems:[s.id],hypothesis:true,
				note:'Lipsește contactul direct între tijă și contur. Poziția anterioară rămâne o alternativă.'})
		}
		r.unexplained=r.unexplained.filter((u,index)=>{
			if(!u.edges?.length||!u.edges.every(i=>claimed.has(i)))return true
			prior.ink.push({index,u})
			return false
		})
		r.signals=r.signals.filter((a,index)=>{
			if(a.kind!=='steag-ambiguu'||a.stems.length!==1||a.stems[0]!==s.id||!a.items?.length||
				!a.items.every(t=>prior.ink.some(({u})=>u.id===t.id&&u.kind===t.kind)))return true
			prior.signals.push({index,a})
			return false
		})
		if(prior.signals.length&&!r.signals.some(a=>a.kind==='steag-ambiguu'&&a.stems.includes(s.id)))
			s.alternatives=s.alternatives.filter(a=>a.source!=='steag')
		r.heads.push({id:head,staff:c.staff,x,y,stems:[stem],size:[0,0],duration:null,alternatives:[{fill:'unresolved'}],hypothesis:true})
		r.stems.push({id:stem,staff:c.staff,lineId:c.line,lineIds:[c.line],heads:[head],x1,y1,x2,y2,
			headPoint:[x2,y2],freePoint:[x1,y1],beams:[],beamCount:0,alternatives:[],hypothesis:true})
		r.links.headStem.push({headId:head,stemId:stem,contact:'terminal',hypothesis:true})
		const members=[s.id,stem]
		for(const line of [c.beam,c.hook]){
			const id=1+Math.max(0,...r.beams.map(b=>b.id))
			const pts=ctx.raw.get(line).points,[x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			const stems=line===c.beam?members:[stem]
			r.beams.push({id,lineId:line,lineIds:[line],stems,x1,y1,x2,y2,hypothesis:true})
			for(const stemId of stems){
				const owner=r.stems.find(s=>s.id===stemId)
				owner.beams.push(id)
				owner.beamCount=owner.beams.length
				r.links.beamStem.push({stemId,beamId:id,hypothesis:true})
			}
		}
		r.beamGroups.push(members)
		r.signals.push({kind:'grindă-ambiguă',heads:[head],stems:members,proof:c,prior,hypothesis:true,
			note:'Traseul de întoarcere coincide cu un rând al portativului. Grinda parțială rămâne ipotetică.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
