'use strict'
// Reference-only. Count contacts visible within each pair of masks on
// the original page. No attribution of adjacent third-party strokes.
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {name}=require('./beam-stages').select('beam-inner')
const root='data/int-results/',counts={},records=[]
for(const page of pages){
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {stemBeam}=evalPage(page,root+'integral-'+name,{})
	const found=new Set(stemBeam.foundIds),cache=new Map(),seen=new Set()
	function pixels(id){
		if(cache.has(id))return cache.get(id)
		const m=byId.get(id),keys=new Set()
		for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(m.mask[x+y*m.w]){
			const k=(y+m.top)*im.width+x+m.left
			if(im.v[k])keys.add(k)
		}
		cache.set(id,keys)
		return keys
	}
	for(const h of nodes.filter(n=>n.cls.startsWith('notehead'))){
		const targets=h.out.map(i=>byId.get(i))
		for(const s of targets.filter(n=>n.cls==='stem'))for(const b of targets.filter(n=>n.cls==='beam')){
			const key=s.id+':'+b.id
			if(seen.has(key))continue
			seen.add(key)
			const S=pixels(s.id),B=pixels(b.id)
			let overlap=0,adjacent=0
			for(const k of S){
				if(B.has(k)){overlap++;continue}
				if([-1,0,1].some(dx=>k%im.width+dx>=0&&k%im.width+dx<im.width&&
					[-1,0,1].some(dy=>B.has(k+dx+im.width*dy))))adjacent++
			}
			const kind=!S.size||!B.size?'empty':overlap?'overlap':adjacent?'adjacent':'separate'
			const row=counts[kind]??={found:0,missing:0}
			row[found.has(key)?'found':'missing']++
			records.push({page,key,kind,overlap,adjacent,found:found.has(key)})
		}
	}
	if(seen.size!==stemBeam.gt||[...found].some(k=>!seen.has(k)))throw Error('Different reference population on '+page)
}
fs.writeFileSync(root+name+'-contacts.json',JSON.stringify({counts,records},null,2))
console.log(counts)
