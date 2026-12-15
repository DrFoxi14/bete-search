'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const dir='data/int-results/integral-loops'
fs.mkdirSync(dir,{recursive:true})
for(const p of pages){
	const input=require('../data/int-results/integral-pairs/'+p+'.json')
	const {relations:r,res}=input
	const im=decodeGray('data/muscima-pp/images/'+p+'.png')
	const changes=require('./common-edge')(input)
	for(const z of changes)r.beams.find(b=>b.id===z.beamId).lineIds.push(z.line)
	for(const z of require('./loops').loops(input,im)){
		const l=res.lines.find(l=>l.id===z.line)
		const id=1+Math.max(-1,...r.stems.map(s=>s.id))
		const stem={id,lineId:l.id,lineIds:[l.id],staff:z.staff,heads:[],beams:[],beamCount:0,alternatives:[],hypothesis:true,...l.seg}
		r.stems.push(stem)
		for(const {xy,ring} of z.heads){
			const head=1+Math.max(-1,...r.heads.map(h=>h.id))
			const [x,y]=xy
			r.heads.push({id:head,x,y,size:[0,0],staff:z.staff,stems:[id],alternatives:[{fill:'unresolved'}],hypothesis:true})
			r.links.headStem.push({stemId:id,headId:head,hypothesis:true})
			stem.heads.push(head)
			changes.push({id,head,xy,ring,staff:z.staff,cuts:z.cuts,line:z.line,chord:z.heads.length>1})
		}
	}
	fs.writeFileSync(dir+'/'+p+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+p+'.changes.json',JSON.stringify(changes))
	fs.copyFileSync('data/int-results/integral-pairs/'+p+'.meta.json',dir+'/'+p+'.meta.json')
}
