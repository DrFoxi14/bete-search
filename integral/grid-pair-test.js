'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('grid-pair')
const {project}=require('./grid-pair-stage')
const {adjacentHeads}=require('./grid-pair')
let tested=0,cuts=0,linked=0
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
	if(!base.length)continue
	const ctx=index(input),after=project(ctx,im,base)
	const marks=after.symbols.slice(r.symbols.length)
	assert.equal(marks.length,base.length)
	const links=after.links.accidentalHead.splice(r.links.accidentalHead.length)
	const attach=()=>adjacentHeads({...ctx,r:after},im,marks)
	assert.deepEqual(attach(),links)
	for(const link of links){
		const reject=()=>assert(!attach().some(t=>t.symbol===link.symbol))
		const h=after.heads.find(t=>t.id===link.head)
		after.heads.push({...h,id:-1})
		reject()
		after.heads.pop()
		after.barlines.push({staves:[h.staff],U:h.x*r.frame.d[0]+h.y*r.frame.d[1]})
		reject()
		after.barlines.pop()
		const pts=g.edges.find(t=>t.id===link.contact.edge).points
		const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
		const k=y*im.width+x,saved=im.v[k]
		assert(saved)
		im.v[k]=0
		reject()
		im.v[k]=saved
		assert.deepEqual(attach(),links)
		linked++
	}
	r.links.accidentalHead.push({symbol:-1,head:-1,prior:base[0].stems})
	assert.equal(project(ctx,im,base),r)
	r.links.accidentalHead.pop()
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.face===c.face))
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of [...c.rim,...c.arms,...(c.internal||[])]){
			const pts=g.edges.find(t=>t.id===id).points
			cut(...pts[Math.floor(pts.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const id of c.masses){
			const [y,x]=g.masses[id].runs[0]
			cut(x,y)
			r.symbols.push({masses:[id]})
			reject()
			r.symbols.pop()
		}
		const beam=r.beams.find(t=>t.id===c.beam)
		if(beam){
			beam.stems.push(-1)
			reject()
			beam.stems.pop()
		}else{
			r.beamGroups.push([...c.stems,-1])
			reject()
			r.beamGroups.pop()
		}
		r.links.accidentalHead.push({head:c.heads[0]})
		reject()
		r.links.accidentalHead.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested&&linked)
console.log({tested,cuts,linked})
