'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('dot-owners')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	r.heads.reverse()
	r.stems.reverse()
	r.signals.reverse()
	for(const t of r.signals.filter(t=>t.kind==='punct-ambiguu'))t.items.reverse()
	assert.deepEqual(run(),base)
	for(const {stem,links} of base){
		const reject=()=>assert(!run().some(x=>x.stem===stem))
		for(const {mass,head} of links){
			const [y,x]=g.masses[mass].runs[0],k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			r.symbols.push({masses:[mass]})
			reject()
			r.symbols.pop()
			const h=r.heads.find(q=>q.id===head)
			h.stems.push(-1)
			reject()
			h.stems.pop()
		}
		const [a,b]=links.map(p=>g.masses[p.mass])
		const old=[b.x,b.y]
		b.x=a.x
		b.y=a.y
		reject()
		;[b.x,b.y]=old
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested)
console.log({tested})
