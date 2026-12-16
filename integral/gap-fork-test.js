'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('gap-fork')
let forks=0,cuts=0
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
		forks++
		const reject=()=>assert(!run().some(t=>t.root===p.root))
		const change=(x,y,expected)=>{
			const k=y*im.width+x,v=im.v[k]
			assert.equal(Boolean(v),expected)
			im.v[k]=v?0:1
			reject()
			im.v[k]=v
			cuts++
		}
		for(const id of [...p.body||[],...p.support||[],...p.shaft]){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			change(x,y,true)
		}
		if(p.mass!=null){
			const [y,x]=g.masses[p.mass].runs[0]
			change(x,y,true)
		}
		r.symbols.push(p.mass!=null?{mass:p.mass}:{edges:p.body})
		reject()
		r.symbols.pop()
		const links=r.links.headStem
		r.links.headStem=links.filter(t=>t.stemId!==p.stem)
		reject()
		r.links.headStem=links
		links.push({stemId:p.stem,headId:p.head})
		reject()
		links.pop()
		if(p.neighbors){
			const links=r.links.beamStem
			for(const i of p.neighbors){
				r.links.beamStem=links.filter(q=>q.stemId!==i)
				reject()
				r.links.beamStem=links
			}
			const u=r.unexplained.find(q=>q.kind==='masă'&&q.id===p.mass)
			const id=g.masses.length
			g.masses.push({...g.masses[p.mass],id})
			r.unexplained.push({...u,id})
			reject()
			r.unexplained.pop()
			g.masses.pop()
			continue
		}
		if(p.mass!=null){
			const peer=r.stems.find(s=>s.id===p.peer),lines=peer.lineIds
			peer.lineIds=[]
			reject()
			peer.lineIds=lines
			continue
		}
		if(p.level){
			const saved=r.signals
			if(p.staffChoices){
				const q=saved.find(t=>t.kind==='portativ-ambiguu'&&t.heads.includes(p.head))
				const {staves,incidence}=q
				q.staves=staves.filter(i=>!p.level.startsWith(i+'/'))
				reject()
				q.staves=staves
				q.incidence={...incidence,rows:incidence.rows.filter(pair=>pair.join('/')!==p.level)}
				reject()
				q.incidence=incidence
				r.signals=[...saved,q]
				reject()
			}
			r.signals=[...saved,{reservedLines:p.lines}]
			reject()
			r.signals=saved
			continue
		}
		const ledger=r.unexplained.find(q=>q.kind==='trăsătură'&&p.records.includes(q.id)&&q.class==='linie-suplimentară')
		const owners=ledger.ledgerHeads
		ledger.ledgerHeads=[]
		reject()
		ledger.ledgerHeads=owners
	}
	assert.deepEqual(run(),base)
}
assert(forks&&cuts)
console.log({forks,cuts})
