'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('twin-rim')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {g}=ctx
		const i=r.heads.findIndex(h=>h.id===c.head),old=r.heads[i]
		const s=r.stems.find(t=>t.id===c.stem),j=r.links.headStem.findIndex(t=>t.headId===c.head)
		const id=1+Math.max(...r.heads.map(h=>h.id),...(r.ownershipConflicts||[]).map(t=>t.head))
		const before={head:old,stem:{...s},link:r.links.headStem[j],records:[]}
		function head(face,id,stems){
			const f=g.faces[face],extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
			const size=[extent(f.runs.flatMap(([,a,b])=>[a,b])),extent(f.runs.map(([y])=>y))]
			return {id,x:f.x,y:f.y,face,staff:old.staff,size,hollow:true,stems,hypothesis:true,alternatives:[],duration:null}
		}
		r.heads[i]=head(c.faces[1],old.id,[])
		r.heads.push(head(c.faces[0],id,[s.id]))
		Object.assign(s,{heads:[id],hypothesis:true})
		r.links.headStem[j]={stemId:s.id,headId:id,contact:name,hypothesis:true}
		const nodes=es=>new Set(es.flatMap(k=>{const e=g.edges.find(t=>t.id===k);return [e.a,e.b]}))
		const [direct,other]=c.rims.map(nodes)
		for(const [k,t] of r.unexplained.entries()){
			if(!t.touches?.heads?.includes(old.id)||!t.edges?.length)continue
			const vs=[...nodes(t.edges)]
			if(!vs.some(v=>direct.has(v)))continue
			before.records.push([k,structuredClone(t)])
			if(!vs.some(v=>other.has(v)))t.touches.heads=t.touches.heads.filter(v=>v!==old.id)
			t.touches.heads.push(id)
		}
		r.signals.push({kind:'contururi-tangente',stems:[s.id],heads:[id,old.id],proof:c,before,hypothesis:true,
			note:'Două contururi închise ating aceeași joncțiune. Numai unul atinge tija direct. Duratele rămân nedecise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
