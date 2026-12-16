'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('system-boundaries')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const {line,staves,claims,shafts}=proof
		const {points,thickness}=ctx.raw.get(line)
		const present=([x,y])=>im.v[Math.round(x)+im.width*Math.round(y)]
		const [x1,y1]=points.find(present),[x2,y2]=points.findLast(present)
		const U=((x1+x2)*r.frame.d[0]+(y1+y2)*r.frame.d[1])/2
		const u=Object.fromEntries(r.staves.filter(s=>staves.includes(s.id)).map(s=>[s.id,(U-s.U0)/s.S]))
		const id=1+Math.max(-1,...r.barlines.map(t=>t.id))
		r.barlines.push({id,lineId:line,lineIds:[line],staves,x1,y1,x2,y2,U,u,thickness,multi:staves.length>1,hypothesis:true,proof})
		// A numeric duration that depends on a contested owner is not a
		// musical conclusion. Archive it even when a group already abstains.
		const contested=new Set([...shafts,...r.beams.filter(b=>claims.includes(b.id)).flatMap(b=>b.stems)])
		const previous=[]
		for(const h of r.heads){
			if(!h.stems?.some(i=>contested.has(i))||h.duration==null)continue
			previous.push(structuredClone(h))
			h.duration=null
			h.hypothesis=true
		}
		r.staffSignals.push({previous,kind:'limită-candidată',barline:id,staves,competingBeams:claims,competingStems:shafts,hypothesis:true,
			note:proof.missing?.length?'Contact exterior incomplet. Traseul rămâne ipotetic și nu delimitează încă măsuri.':
				shafts.length?'Traseu revendicat și de o tijă. Delimitarea măsurilor rămâne deschisă.':
				claims.length?'Traseu revendicat și de o grindă. Delimitarea măsurilor rămâne deschisă.':
				'Traseu cu incidențe ordonate pe portativ. Funcția limitei și întinderea măsurilor rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
