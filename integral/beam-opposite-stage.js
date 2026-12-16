'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-opposite')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const s=r.stems.find(t=>t.id===c.stem),h=r.heads.find(t=>t.id===c.head)
		const link=r.links.headStem.find(t=>t.stemId===s.id)
		const before=structuredClone({stem:s,head:h,link})
		const id=c.head??1+Math.max(-1,...r.heads.map(t=>t.id),...(r.ownershipConflicts||[]).map(t=>t.head))
		const head={id,x:c.x,y:c.y,staff:c.staff,stems:[s.id],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
		const next={headId:id,stemId:s.id,contact:c.source,hypothesis:true}
		if(h){
			r.heads[r.heads.indexOf(h)]=head
			r.links.headStem[r.links.headStem.indexOf(link)]=next
		}else{
			r.heads.push(head)
			r.links.headStem.push(next)
		}
		const point=i=>[g.nodes[i].x,g.nodes[i].y]
		s.heads=[id]
		s.headPoint=h?s.freePoint:point(c.other)
		s.freePoint=point(c.tip)
		s.dir=null
		s.hypothesis=true
		r.signals.push({kind:'cap-ambiguu',heads:[id],stems:[s.id],proof:c,before,hypothesis:true,
			reservedLines:h?[c.line]:[],items:h?[{kind:'trăsătură',id:c.stroke}]:[{kind:'masă',id:c.mass}],
			note:h?'Trăsătură separată de tijă printr-un gol. Citirea veche a conturului comun rămâne alternativă.':'Masa opusă grinzii are un singur braț în afara trecerii portativului. Umplerea și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
