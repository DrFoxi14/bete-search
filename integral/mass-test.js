'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {choices}=require('./mass-choice')
const {loops}=require('./staff-loop')
for(const [prior,detect] of [['rejoin',loops],['staff-loop',choices]]){
	let count=0
	for(const page of pages){
		const ctx=index(JSON.parse(fs.readFileSync('data/int-results/integral-'+prior+'/'+page+'.json')))
		const {r,g,edges,rows}=ctx
		const im=decodeGray('data/muscima-pp/images/'+page+'.png')
		const cases=detect(ctx,im)
		if(!cases.length)continue
		const reverse=()=>{
			for(const e of g.edges)[e.a,e.b]=[e.b,e.a]
		}
		reverse()
		assert.deepEqual(detect(ctx,im),cases)
		reverse()
		for(const c of cases){
			count++
			const reject=()=>assert(!detect(ctx,im).some(t=>t.stem===c.stem),page+' '+c.stem)
			const s=r.stems.find(t=>t.id===c.stem)
			const m=g.masses[c.mass]
			const [x,y]=detect===loops?g.edges.find(e=>e.id===c.edge).points[0]:[m.x,m.y]
			const k=Math.round(y)*im.width+Math.round(x),ink=im.v[k]
			assert(ink)
			im.v[k]=0
			reject()
			im.v[k]=ink
			if(detect===loops){
				const row=rows.get(c.row)
				rows.delete(c.row)
				reject()
				rows.set(c.row,row)
				const es=edges.get(s.lineId)
				for(const id of c.route){
					edges.set(s.lineId,es.filter(e=>e.id!==id))
					reject()
				}
				edges.set(s.lineId,es)
				const beams=s.beams
				s.beams=[]
				reject()
				s.beams=beams
			}else{
				const v=g.nodes.find(n=>n.masses.includes(m.id))
				const w=g.nodes.find(n=>n.masses.length&&!n.masses.includes(m.id))
				const e={a:v.id,b:w.id,lineIds:[]}
				g.edges.push(e)
				reject()
				e.lineIds=s.lineIds
				reject()
				g.edges.pop()
				const runs=m.runs
				m.runs=[]
				reject()
				m.runs=runs
			}
			assert.deepEqual(detect(ctx,im),cases)
		}
	}
	assert(count)
	console.log(detect.name,'OK',count)
}
