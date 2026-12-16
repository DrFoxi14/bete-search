'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('flag-loop-pair')
let hooks=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	g.edges.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	r.stems.reverse()
	r.heads.reverse()
	assert.deepEqual(run(),base)
	for(const p of base){
		hooks++
		const reject=()=>assert(!run().some(t=>t.root===p.root))
		const change=(x,y,expected)=>{
			const k=y*im.width+x,v=im.v[k]
			assert.equal(Boolean(v),expected)
			im.v[k]=v?0:1
			reject()
			im.v[k]=v
			cuts++
		}
		for(const id of p.edges){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			change(x,y,true)
		}
		for(const id of p.body||[p.arm]){
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		r.symbols.push({lineIds:[p.primary]})
		reject()
		r.symbols.pop()
		const links=r.links.headStem
		for(const id of [p.stem,p.peer]){
			r.links.headStem=links.filter(t=>t.stemId!==id)
			reject()
			r.links.headStem=links
			r.links.beamStem.push({stemId:id,beamId:p.primary})
			reject()
			r.links.beamStem.pop()
		}
		if(p.detached){
			const peer=r.stems.find(s=>s.id===p.peer)
			const root=g.nodes[p.root]
			const freePoint=[(root.x+peer.freePoint[0])/2,(root.y+peer.freePoint[1])/2]
			for(const pt of [freePoint,peer.freePoint]){
				r.stems.push({...peer,id:-1,freePoint:pt})
				reject()
				r.stems.pop()
			}
		}
		if(p.mass!=null){
			const [y,x]=g.masses[p.mass].runs[0]
			change(x,y,true)
		}
		if(p.old!=null&&p.head!=null){
			r.symbols.push({edges:[p.head]})
			reject()
			r.symbols.pop()
			const u=r.unexplained.find(q=>q.kind==='trăsătură'&&q.edges.includes(p.head))
			r.signals.push({kind:'test',items:[{kind:u.kind,id:u.id}]})
			reject()
			r.signals.pop()
			for(const record of r.unexplained.filter(q=>q.ledgerHeads?.includes(p.old))){
				record.ledgerHeads.push(-1)
				reject()
				record.ledgerHeads.pop()
			}
		}
		const slots=p.slots||[p.slot]
		const original=r.signals
		r.signals=original.filter((_,i)=>!slots.includes(i))
		reject()
		r.signals=original
	}
	assert.deepEqual(run(),base)
}
assert(hooks&&cuts)
console.log({hooks,cuts})
