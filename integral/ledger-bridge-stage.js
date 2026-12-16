'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('ledger-bridge')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {g}=ctx,conflicts=r.ownershipConflicts||[]
		const head=1+Math.max(...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const stem=1+Math.max(...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const heads=[c.head,head],stems=[stem,stem+1]
		const previous=r.heads.findIndex(h=>h.id===c.head)
		const before={head:r.heads[previous],signals:[],records:[]}
		const ledger=c.arms.flatMap(t=>t.ledger)
		for(const [i,t] of r.signals.entries()){
			if(!t.heads?.includes(c.head))continue
			if(t.kind==='cap-fără-tijă-confirmată'||(t.kind==='punct-ambiguu'&&t.items?.some(q=>q.kind==='trăsătură'&&ledger.includes(q.id)))){
				before.signals.push([i,t])
				r.signals[i]={kind:'lectură-revizuită',heads:[c.head],stems:[],hypothesis:true,priorKind:t.kind}
			}
		}
		const edgeMap=new Map(g.edges.map(e=>[e.id,e]))
		const peer=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===c.peer)
		const pts=edgeMap.get(peer.edges[0]).points
		const x=pts.reduce((a,p)=>a+p[0],0)/pts.length,y=pts.reduce((a,p)=>a+p[1],0)/pts.length
		const {staff}=c
		for(const [i,t] of c.arms.entries()){
			const id=stems[i],hid=heads[i]
			const h={id:hid,staff,stems:[id],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
			if(i)r.heads.push({...h,x,y,size:[0,0]})
			else r.heads[previous]={...h,x:before.head.x,y:before.head.y,size:before.head.size,hollow:before.head.hollow,alternatives:before.head.alternatives}
			const {x:x1,y:y1}=g.nodes[t.tip],{x:x2,y:y2}=g.nodes[t.start]
			r.stems.push({id,lineId:t.lines[0],lineIds:t.lines,edges:t.edges,staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
				heads:[hid],beams:[],beamCount:0,alternatives:[{beamCount:1,source:'punte comună'}],hypothesis:true})
			r.links.headStem.push({stemId:id,headId:hid,contact:'detached',hypothesis:true})
		}
		const items=[]
		for(const [k,t] of r.unexplained.entries()){
			if(t.kind!=='trăsătură')continue
			const a=c.arms.findIndex(s=>s.records.includes(t.id)),b=c.arms.findIndex(s=>s.ledger.includes(t.id))
			if(a<0&&b<0&&t!==peer&&t.id!==c.bridge)continue
			before.records.push([k,structuredClone(t)])
			items.push({kind:t.kind,id:t.id})
			t.hypothesis=true
			t.staves=[staff]
			if(b>=0){
				t.class='linie-suplimentară'
				t.ledgerHeads=[heads[b]]
				if(b===1&&t.id===c.arms[1].ledger.at(-1))t.touches.heads.push(head)
			}else if(a>=0){
				t.class='tijă-candidată'
				t.touches.stems=[stems[a]]
			}else if(t===peer){
				t.class='cap-candidat'
				t.touches.heads.push(head)
			}else{
				t.class='punte-candidată'
				t.touches.stems=stems
			}
		}
		r.signals.push({kind:'grindă-ambiguă',heads,stems,items,proof:c,before,hypothesis:true,
			note:'Punte comună cu continuări la ambele contacte. Legăturile peste hârtie și duratele rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
