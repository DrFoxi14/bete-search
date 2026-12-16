'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('gap-fork')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const p of detect(ctx,im)){
		const s=r.stems.find(s=>s.id===p.stem),id=p.head
		const pts=p.body.flatMap(i=>g.edges.find(e=>e.id===i).points)
		const samples=[...new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))].sort((a,b)=>a-b)
		const xs=samples.map(i=>i%im.width),ys=samples.map(i=>Math.floor(i/im.width))
		const mean=a=>a.reduce((n,k)=>n+k,0)/a.length
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		const hi=r.heads.findIndex(h=>h.id===id)
		const li=r.links.headStem.findIndex(q=>q.headId===id&&q.stemId===s.id)
		const si=r.signals.findIndex(q=>q.kind==='cap-prin-gol'&&q.heads.includes(id))
		const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&p.records.includes(u.id))
		const before={head:r.heads[hi],link:r.links.headStem[li],signal:r.signals[si],records:structuredClone(records)}
		r.heads[hi]={id,x:mean(xs),y:mean(ys),size:[extent(xs),extent(ys)],staff:s.staff,stems:[s.id],
			hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]}
		r.links.headStem[li]={stemId:s.id,headId:id,contact:name,hypothesis:true}
		for(const u of records)if(u.edges.some(i=>p.body.includes(i))&&!u.touches.heads.includes(id))u.touches.heads.push(id)
		r.signals[si]={kind:'ramură-pe-linie-suplimentară',heads:[id],stems:[s.id],before,proof:p,hypothesis:true,
			reservedLines:p.lines,note:'Ramură terminală pe linia suplimentară a tijei. Candidatul separat se păstrează în istoric.'}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
