'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {name,prior,detect}=require('./beam-stages').select('rest-double-hook')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const line of input.res.lines)line.points.reverse()
	r.stems.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.heads[0]===c.heads[0]))
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of c.proof.edges){
			const e=g.edges.find(t=>t.id===id)
			cut(...e.points[Math.floor(e.points.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const id of c.proof.masses||[]){
			const [y,x]=g.masses[id].runs[0]
			cut(x,y)
			r.symbols.push({masses:[id]})
			reject()
			r.symbols.pop()
		}
		for(const id of c.proof.support||[]){
			const e=g.edges.find(t=>t.id===id)
			cut(...e.points[Math.floor(e.points.length/2)])
		}
		if(name==='rest-inner-hook'){
			const m=g.masses[c.proof.masses[0]],saved=m.nodes
			m.nodes=saved.filter(v=>v!==c.proof.apex)
			reject()
			m.nodes=saved
			if(c.proof.dot){
				const d=c.proof.dot
				const withoutDot=()=>{
					const rest=run().find(t=>t.stem===c.stem)
					assert(rest&&!rest.proof.dot)
				}
				r.symbols.push({masses:[d.mass]})
				withoutDot()
				r.symbols.pop()
				const [y,x]=g.masses[d.mass].runs[0]
				const offset=y*im.width+x,value=im.v[offset]
				assert(value)
				im.v[offset]=0
				withoutDot()
				im.v[offset]=value
				const exit=g.edges.find(e=>e.id===d.exit)
				const labels=exit.lineIds
				exit.lineIds=[]
				withoutDot()
				exit.lineIds=labels
			}
		}
		if(name==='rest-terminal'){
			const tip=g.nodes[c.proof.tip],saved=tip.pixels
			cut(...saved[0])
			tip.pixels=[]
			reject()
			tip.pixels=saved
			const edge=g.edges.find(e=>e.id===c.proof.terminalEdge)
			const k=edge.a===tip.id?0:edge.points.length-1
			const point=edge.points[k]
			edge.points[k]=edge.points[edge.points.length-1-k]
			reject()
			edge.points[k]=point
		}
		if(name==='rest-row-hook'||name==='rest-inner-hook'||name==='rest-branch'||name==='rest-terminal'){
			const staff=r.staves.find(t=>t.id===c.staff)
			const [a,b]=c.proof.levels.map(l=>Number(l.split('/')[1]))
			const swap=()=>{[staff.rows[a],staff.rows[b]]=[staff.rows[b],staff.rows[a]]}
			swap()
			reject()
			swap()
			if(c.proof.contact||c.proof.shared){
				const {edge}=c.proof.contact||c.proof.shared
				r.symbols.push({edges:[edge]})
				reject()
				r.symbols.pop()
				const branch=g.edges.find(e=>e.id===edge)
				g.edges.push({...branch,id:1+Math.max(...g.edges.map(e=>e.id))})
				reject()
				g.edges.pop()
			}
		}
		if(c.target!=null){
			const h=r.heads.find(q=>q.id===c.target)
			const noLink=()=>assert.equal(run().find(t=>t.heads[0]===c.heads[0]).target,null)
			r.heads.push({...h,id:1+Math.max(...r.heads.map(q=>q.id))})
			noLink()
			r.heads.pop()
			r.barlines.push({U:h.x*r.frame.d[0]+h.y*r.frame.d[1],staves:[h.staff]})
			noLink()
			r.barlines.pop()
			r.links.accidentalHead.push({head:h.id})
			noLink()
			r.links.accidentalHead.pop()
		}
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
