'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('chord-rim-gap')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{g,r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const i=r.stems.findIndex(s=>s.id===c.stem),j=r.heads.findIndex(h=>h.id===c.head)
		const k=r.links.headStem.findIndex(t=>t.stemId===c.stem&&t.headId===c.head)
		const before=structuredClone({stem:r.stems[i],head:r.heads[j],link:r.links.headStem[k]})
		const p=g.nodes[c.near],q=g.nodes[c.far]
		r.stems[i]={id:c.stem,staff:before.head.staff,lineId:c.line,lineIds:[c.line],edges:[...c.shaft,c.tip],
			x1:q.x,y1:q.y,x2:p.x,y2:p.y,freePoint:[q.x,q.y],headPoint:[p.x,p.y],detachedEnd:c.near,
			heads:[c.head],beams:[],beamCount:0,alternatives:[],hypothesis:true}
		Object.assign(r.heads[j],{hypothesis:true,duration:null,rim:c.rim})
		r.links.headStem[k]={stemId:c.stem,headId:c.head,contact:'detached',hypothesis:true}
		for(const field of ['unexplained','residual']){
			const entries=[...r[field].entries()].filter(([,t])=>t.touches?.stems?.includes(c.stem)||
				t.stemContacts?.some(z=>z.stem===c.stem)||t.kind==='trăsătură'&&c.items.includes(t.id))
			before[field]=structuredClone(entries)
			for(const [,t] of entries){
				if(t.touches?.stems)t.touches.stems=t.touches.stems.filter(id=>id!==c.stem)
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>z.stem!==c.stem)
				if(t.kind==='trăsătură'&&c.items.includes(t.id))t.assignedStem=c.stem
			}
		}
		r.signals.push({kind:'contur-prin-gol',heads:[c.head],stems:[c.stem],proof:c,before,hypothesis:true,
			items:c.items.map(id=>({id,kind:'trăsătură'})),
			note:'Două extremități libere la aceeași față. Contact fizic absent. Legătura este ipotetică, durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
