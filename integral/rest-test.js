'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const turn=process.argv.includes('--rest-turn')
const detect=turn?require('./rest-turn').turns:require('./rest-hook').hooks
const source=turn?'rest-hook':'grid-cycle'
let cuts=0,tested=0
for(const page of pages){
	const input=JSON.parse(require('fs').readFileSync('data/int-results/integral-'+source+'/'+page+'.json','utf8'))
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
	for(const l of input.res.lines)l.points.reverse()
	for(const m of g.masses)m.nodes.reverse()
	assert.deepEqual(run(),base)
	for(const {head,stems,pair,proof:p} of base){
		const reject=()=>assert(!run().some(t=>(pair||[head]).includes(t.head)))
		if(pair){
			const degree=g.nodes.map(()=>0)
			for(const e of g.edges){degree[e.a]++;degree[e.b]++}
			const last=g.edges.find(e=>p.down.includes(e.id)&&(degree[e.a]===1||degree[e.b]===1))
			const junction=g.nodes[degree[last.a]===1?last.b:last.a]
			assert(junction)
			const through=junction.through
			junction.through=[]
			reject()
			junction.through=through
		}
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of turn?[...p.up,...p.down,...p.internal]:[p.arm,...p.joint,...p.shaft]){
			const pts=g.edges.find(e=>e.id===id).points
			cut(pts[Math.floor(pts.length/2)])
			r.symbols.push({kind:'occupied',edges:[id]})
			reject()
			r.symbols.pop()
		}
		const [y,x]=g.masses[p.mass].runs[0]
		cut([x,y])
		r.symbols.push({kind:'occupied',masses:[p.mass]})
		reject()
		r.symbols.pop()
		r.beamGroups.push(stems)
		reject()
		r.beamGroups.pop()
		r.links.accidentalHead.push({head})
		reject()
		r.links.accidentalHead.pop()
		if(turn){
			const [s]=r.stems.filter(t=>t.id===stems[0])
			const point=pair?.[1]===head?s.headPoint:s.freePoint
			const tip=g.nodes.find(t=>t.x===point[0]&&t.y===point[1])
			g.edges.push({id:-1,a:tip.id,b:tip.id,lineIds:[],points:[[tip.x,tip.y]]})
			reject()
			g.edges.pop()
			const h=r.heads.find(t=>t.id===head)
			h.stems.reverse()
			assert.deepEqual(run(),base)
			h.stems.reverse()
		}
		const sides=g.edges.filter(e=>turn?p.contacts.includes(e.id):p.crossings.some(t=>t.edges.includes(e.id)))
		const labels=sides.map(e=>e.lineIds)
		for(const e of sides)e.lineIds=[]
		reject()
		sides.forEach((e,i)=>{e.lineIds=labels[i]})
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
