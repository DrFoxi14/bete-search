'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pixels}=require('./gap-mass')
const {candidates}=require('./pen-row-rest-domain')
const {requests,apply}=require('./score-row-rest-domain')
const read=p=>JSON.parse(fs.readFileSync('data/int-results/'+p+'.json'))
const results=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['curl-levels','row-rest-domain'].map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const marks=candidates(a,im)
	const path='score-pen-curl-levels/'+page
	const m=read(path+'.fill'),v=read(path+'.voices')
	const report=requests(m,v,marks)
	assert.deepEqual(report,read('integral-pen-row-rest-domain/'+page+'.requests'))
	if(report.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		for(const p of report){
			const mass=a.res.graph.masses[p.mark.mass]
			const hits=gt.nodes.filter(n=>/^(notehead|rest)/.test(n.cls)&&mass.lobes.every(q=>maskAt(n,Math.round(q.x),Math.round(q.y))))
			results.push({page,mass:mass.id,refs:hits.map(n=>[n.id,n.cls]),proposed:p.proposed})
			if(!p.proposed)continue
			assert.equal(hits.length,1)
			assert(['restHalf','restWhole'].includes(hits[0].cls))
			assert(p.unique&&p.peers.length)
			for(const proof of p.peers){
				const picks=new Map()
				for(const [k,index] of proof.sides.entries()){
					const side=v.sides[index],o=side.options[proof.witness[k]]
					assert.equal(o.voices.length,1)
					assert.deepEqual(side.bars,p.mark.bars)
					assert.equal(o.ticks,side.staff===p.mark.staff?proof.from:proof.ticks)
					side.ids.forEach((id,j)=>{
						if(picks.has(id))assert.equal(picks.get(id),o.picks[j])
						picks.set(id,o.picks[j])
					})
				}
				assert.equal(BigInt(proof.ticks)-BigInt(proof.from),BigInt(m.unit)*(hits[0].cls==='restHalf'?2n:4n))
			}
			const ink=im.v.slice()
			for(const [x,y] of pixels(mass))ink[y*im.width+x]=0
			assert(!candidates(a,{...im,v:ink}).some(t=>t.mass===mass.id))
			apply(a,p)
			const symbol=a.relations.symbols.at(-1)
			const event=read('score-pen-row-rest-domain/'+page+'.fill').vars.find(q=>q.kind==='rest'&&q.ref===symbol.id)
			assert.equal(event.duration,null)
			assert.deepEqual(event.retained.map(i=>event.choices[i].restUnits||0),[2,4,0])
		}
		if(report.some(t=>t.proposed)&&a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
console.log(JSON.stringify(results))
