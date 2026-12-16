'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-shared-voices')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const dir='score-pen-shared-voices/',cases=read(dir+'evidence-audit').absent,groups=[],doubles=[]
function overlap(a,b){
	let count=0
	for(let y=Math.max(a.top,b.top);y<Math.min(a.top+a.h,b.top+b.h);y++){
		for(let x=Math.max(a.left,b.left);x<Math.min(a.left+a.w,b.left+b.w);x++){
			if(maskAt(a,x,y)&&maskAt(b,x,y))count++
		}
	}
	return count
}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-beam-ring','pen-shared-voices'].map(k=>{
		const path=root+'integral-'+k,trace={flagLinks:[]},e=evalPage(page,path,trace)
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence')}
	})
	assert.deepEqual(a.trace,b.trace)
	assert.deepEqual(voices('pen-beam-ring',page),voices('pen-shared-voices',page))
	for(const k of ['heads','stems','bars','headStem','stemBeam','dots','ledgers','flags','beams'])assert.deepEqual(a.e[k],b.e[k])
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(b.trace.heads),stems=new Map(b.trace.stems),beams=new Map(b.trace.beams)
	const m=read(dir+page+'.fill'),solved=read(dir+page+'.shared')
	const marks=(h,kind)=>h.out.map(i=>byId.get(i)).filter(n=>n.cls===kind)
	for(const t of cases.filter(t=>t.page===page&&t.reason==='count'&&t.expected.every(z=>z.count===2))){
		const v=m.vars.find(v=>v.kind==='stem'&&v.ref===t.stem)
		if(!v.choices.every(q=>q.flag||q.count===1))continue
		const owners=t.heads.map(i=>byId.get(heads.get(i)))
		const data=owners.map(h=>({head:h.id,stems:marks(h,'stem').map(n=>n.id),
			contacts:marks(h,'beam').map(n=>[n.id,overlap(byId.get(stems.get(t.stem)),n)])}))
		doubles.push({page,stem:t.stem,data})
	}
	assert.equal(solved.length,proofs.length)
	for(const [i,p] of proofs.entries()){
		const z=solved[i],contacts=[]
		assert(z.conditional)
		for(const pair of p.pairs){
			const h=byId.get(heads.get(pair.head))
			assert.equal(marks(h,'stem').length,2)
			assert.equal(marks(h,'beam').length,2)
			for(const [j,id] of pair.stems.entries()){
				const s=byId.get(stems.get(id))
				assert(h.out.includes(s.id))
				const hits=marks(h,'beam').map(n=>[n.id,overlap(s,n)]).filter(t=>t[1])
				assert.equal(hits.length,1)
				assert(beams.get(p.beams[j]).includes(hits[0][0]))
				contacts.push({stem:id,reference:s.id,beam:hits[0][0],pixels:hits[0][1]})
			}
			assert.equal(b.d.relations.heads.find(t=>t.id===pair.head).duration,null)
		}
		const witnesses=z.solutions.filter(s=>s.events.every(e=>e.counts.every(k=>k===1)))
		assert.equal(witnesses.length,1)
		for(const solution of z.solutions){
			const clock=[0n,0n]
			for(const e of solution.events)for(const j of [0,1]){
				assert.equal(clock[j],BigInt(e.onset))
				clock[j]+=BigInt(e.ticks[j])
			}
		}
		if(p.detached){
			const {stem,edges}=p.detached
			assert(witnesses[0].acrossPaper.includes(stem))
			assert(z.solutions.some(s=>!s.acrossPaper.includes(stem)))
			assert(!b.d.relations.beams.find(t=>t.id===p.detached.beam).stems.includes(stem))
			for(const id of edges){
				const v=im.v.slice()
				for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a.d,{...im,v}).some(q=>q.detached?.stem===stem))
			}
		}
		groups.push({page,contacts,solutions:z.solutions.length,acrossPaper:witnesses[0].acrossPaper})
		apply(a.d,p)
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		const u=b.ev.find(q=>q.stem===t.stem)
		for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
}
const shared=doubles.filter(t=>groups.some(g=>g.page===t.page&&g.contacts.some(c=>c.stem===t.stem)))
const stats={doubles:doubles.length,shared:shared.length,other:doubles.length-shared.length,groups:groups.length,
	contacts:groups.reduce((n,g)=>n+g.contacts.length,0),acrossPaper:groups.flatMap(g=>g.acrossPaper).length}
const remaining=doubles.filter(t=>!shared.includes(t))
stats.maskContacts=[0,1,2].map(n=>remaining.filter(t=>t.data.every(h=>h.contacts.filter(q=>q[1]).length===n)).length)
console.log(stats)
fs.writeFileSync(root+dir+'voice-contacts.json',JSON.stringify({stats,groups,doubles},null,'\t'))
