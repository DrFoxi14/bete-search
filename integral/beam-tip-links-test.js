'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-tip-links')
let cuts=0,links=0,releases=0
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-'+prior+'/'+page+'.json','utf8'))
	const ctx=index(input),{g,r}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(ctx,im),base=run()
	if(!base.length)continue
	const cut=(id,check)=>{
		const e=g.edges.find(e=>e.id===id)
		const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
		const k=x+y*im.width,old=im.v[k]
		assert(old)
		im.v[k]=0
		check(run())
		im.v[k]=old
		cuts++
	}
	for(const q of base){
		for(const t of q.links){
			links++
			const find=out=>out.flatMap(p=>p.links).find(a=>a.stem===t.stem&&a.beam===t.beam)
			for(const w of t.witnesses||[]){
				for(const i of [...w.edges,w.leg,...w.arms])cut(i,out=>{
					const changed=find(out)?.witnesses.find(v=>v.owner===w.owner)
					if(changed)assert(![...changed.edges,changed.leg,...changed.arms].includes(i))
				})
			}
			if(t.extension)for(const i of [...t.extension.edges,...t.extension.arms])cut(i,out=>assert(!find(out)))
			const s=r.stems.find(s=>s.id===t.stem),prev=s.freePoint
			s.freePoint=null
			assert(!find(run()))
			s.freePoint=prev
			const b=r.beams.find(b=>b.id===t.beam)
			b.stems.push(t.stem)
			assert(!find(run()))
			b.stems.pop()
		}
		for(const t of q.releases){
			releases++
			for(const i of [t.contact,t.tail,...t.retained])cut(i,out=>{
				assert(!out.flatMap(p=>p.releases).some(v=>v.stem===t.stem&&v.beam===t.beam))
			})
		}
	}
	assert.deepEqual(run(),base)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(detect(index(input),im),base)
}
assert(cuts&&links&&releases)
console.log({cuts,links,releases})
