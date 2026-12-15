'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {circuit,separate}=require('./beam-circuit')
const {rejoin,interior}=require('./beam-rejoin')

const edge=(a,b)=>({a,b})
const shared=edge(4,5),first=[edge(1,2),edge(2,3),shared]
assert.deepEqual(circuit(first,[edge(3,6),edge(6,1),shared]),[1,3])
assert(!circuit(first,[...first]))
assert(!circuit(first,[edge(1,6),edge(3,7),shared]))
assert(!circuit(first,[edge(3,6),edge(6,4),shared]))

const ss=[{lineIds:[8]},{lineIds:[9]}]
const row={a:5,b:6,lineIds:[1]}
const arms=[row,{a:1,b:2,lineIds:[8]},{a:2,b:5,lineIds:[]},
	{a:5,b:3,lineIds:[]},{a:3,b:4,lineIds:[9]}]
assert(interior(arms,[row],ss))
assert(!interior(arms.slice(0,-1),[row],ss))
assert(!interior([...arms,{a:2,b:3,lineIds:[]}],[row],ss))
assert(!interior(arms,[row],[{lineIds:[8,9]}]))
assert(!interior(arms.map(e=>e.a===2?{...e,lineIds:[8]}:e),[row],ss))

for(const [base,detect] of [['shaft',separate],['circuit',rejoin]]){
	let count=0
	for(const page of pages){
		const ctx=index(JSON.parse(fs.readFileSync('data/int-results/integral-'+base+'/'+page+'.json')))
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
			const id=c.parent??c.beam
			const reject=()=>assert(!detect(ctx,im).some(t=>(t.parent??t.beam)===id),page+' '+id)
			const lines=c.parts?c.parts.map(t=>t.line):[c.line,...c.extensions.map(t=>t.line)]
			for(const line of lines){
				const [e]=edges.get(line)
				const [x,y]=g.nodes[e.a].pixels[0],k=y*im.width+x
				const ink=im.v[k]
				assert(ink)
				im.v[k]=0
				reject()
				im.v[k]=ink
			}
			if(c.parts){
				const line=lines[0]
				rows.set(line,'competing row')
				reject()
				rows.delete(line)
				const other={id:-1,lineIds:[line],stems:[]}
				r.beams.push(other)
				reject()
				r.beams.pop()
			}else{
				const s=r.stems.find(t=>t.id===c.stem)
				const alternatives=s.alternatives
				s.alternatives=[]
				assert.deepEqual(detect(ctx,im),cases)
				s.alternatives=alternatives
				for(const id of c.path.shaft){
					const saved=s.lineIds.map(i=>edges.get(i))
					s.lineIds.forEach((i,j)=>edges.set(i,saved[j].filter(e=>e.id!==id)))
					reject()
					s.lineIds.forEach((i,j)=>edges.set(i,saved[j]))
				}
				for(const t of c.extensions){
					const row=rows.get(t.line)
					rows.delete(t.line)
					reject()
					rows.set(t.line,row)
				}
			}
			assert.deepEqual(detect(ctx,im),cases)
		}
	}
	assert(count)
	console.log(detect.name,'OK',count)
}
