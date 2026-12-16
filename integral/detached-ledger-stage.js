'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('detached-ledger')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	let id=Math.max(-1,...r.heads.map(h=>h.id),...(r.ownershipConflicts||[]).map(t=>t.head))
	for(const proof of detect(ctx,im)){
		const {stem,staff}=proof,s=r.stems.find(t=>t.id===stem)
		const record=i=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===i)
		const body=record(proof.body),support=record(proof.support)
		const before=structuredClone({stem:s,body,support})
		const points=ctx.raw.get(proof.head).points,[x,y]=points[Math.floor(points.length/2)]
		const head=++id
		r.heads.push({id:head,lineId:proof.head,x,y,staff,stems:[stem],size:[0,0],duration:null,
			hypothesis:true,alternatives:[{fill:'unresolved'}]})
		const {start,joint}=s.continuation
		const {x:x1,y:y1}=ctx.g.nodes[start],{x:x2,y:y2}=ctx.g.nodes[joint]
		const line=r.signals.find(t=>t.kind==='bară-sau-tijă'&&t.proof.stem===stem).proof.line
		s.segments=[{lineId:line,x1,y1,x2,y2},{lineId:s.lineId,x1:x2,y1:y2,x2:s.freePoint[0],y2:s.freePoint[1]}]
		Object.assign(s,s.segments[0],{headPoint:[x1,y1],lineIds:s.segments.map(t=>t.lineId)})
		for(let k of ['u','length','dir','vTop','vBottom'])delete s[k]
		s.heads.push(head)
		s.detachedEnd=s.continuation.start
		s.continuation.head=head
		r.links.headStem.push({stemId:stem,headId:head,contact:'detached',hypothesis:true})
		for(const u of [body,support]){
			u.touches.heads.push(head)
			u.staves=[...new Set([...u.staves,staff])]
		}
		Object.assign(support,{class:'linie-suplimentară',ledgerHeads:[head],hypothesis:true})
		r.signals.push({kind:'cap-detașat',stems:[stem],heads:[head],proof,before,hypothesis:true,
			reservedLines:[proof.head,proof.ledger],
			note:'Trăsături izolate de tijă. Încadrarea permite un cap cu linie suplimentară. Legătura fizică lipsește, iar durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
