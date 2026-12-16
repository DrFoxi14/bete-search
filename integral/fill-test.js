'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {extend}=require('./fill-chords')
const {enclosed}=require('./fill-ink')
const root='../data/int-results/integral-'
const box={width:3,height:3,v:Uint8Array.from([1,1,1,1,0,1,1,1,1])}
assert(enclosed({runs:[[1,1,1]]},box))
box.v[1]=0
assert(!enclosed({runs:[[1,1,1]]},box))
let paper=0,ink=0,links=0
for(const page of pages){
	const input=require(root+'repeat-pairs/'+page+'.json'),{relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const prior=require(root+'rhythm-repeat-pairs/'+page+'.json')
	const run=()=>extend(index(input),im,prior)
	const base=run()
	assert.deepEqual(base,require(root+'rhythm-fill-chords/'+page+'.json'))
	g.edges.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	r.stems.reverse()
	r.heads.reverse()
	r.signals.reverse()
	for(const s of r.stems)s.heads.reverse()
	assert.deepEqual(run(),base)
	for(const c of base.chords){
		const id=c.proof.stem
		const reject=()=>assert(!run().chords.some(q=>q.proof.stem===id))
		for(const p of c.proof.parts){
			for(const i of p.faces){
				const [y,x]=g.faces[i].runs[0],k=y*im.width+x
				assert(!im.v[k])
				im.v[k]=1
				reject()
				im.v[k]=0
				paper++
			}
			const j=r.links.headStem.findIndex(t=>t.headId===p.head&&t.stemId===id)
			assert(j>=0)
			const [saved]=r.links.headStem.splice(j,1)
			reject()
			r.links.headStem.splice(j,0,saved)
			links++
		}
		r.signals.push({kind:'cap-sau-acord',stems:[id]})
		reject()
		r.signals.pop()
	}
	for(const q of base.groups.filter(g=>g.junctions)){
		const reject=()=>assert(!run().groups.some(a=>a.members.includes(q.members[0])))
		for(const i of [...q.junctions.route,...q.junctions.sites.map(s=>s.shaft)]){
			const edge=g.edges.find(e=>e.id===i)
			const [x,y]=edge.points[0].map(Math.round),k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			ink++
		}
		const first=q.junctions.sites[0]
		const edge=g.edges.find(e=>e.id===first.shaft)
		g.edges.push({...edge,id:Math.max(...g.edges.map(e=>e.id))+1,lineIds:[]})
		reject()
		g.edges.pop()
	}
	assert.deepEqual(run(),base)
}
assert(paper&&links&&ink)
console.log({paper,links,ink})
