'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('shaft-ring')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {proof:p,stem,staff}=c
		const id=1+Math.max(...r.heads.map(q=>q.id))
		const f=g.faces[p.face],s=r.stems.find(t=>t.id===stem)
		const before=structuredClone(s)
		const xs=f.runs.flatMap(([,a,b])=>[a,b]),ys=f.runs.map(([y])=>y)
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		r.heads.push({id,x:f.x,y:f.y,face:f.id,staff,size:[extent(xs),extent(ys)],hollow:true,stems:[stem],
			hypothesis:true,alternatives:[],duration:null})
		s.heads.push(id)
		s.hypothesis=true
		s.ringContacts=[...(s.ringContacts||[]),{head:id,ports:p.ports}]
		r.links.headStem.push({stemId:stem,headId:id,hypothesis:true,contact:name})
		r.signals.push({kind:'contur-pe-traseu',heads:[id],stems:[stem],before,proof:c,hypothesis:true,
			note:'Traseul tijei delimitează un alt gol. Durată nedeterminată.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
