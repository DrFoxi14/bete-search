'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('ledger-obligation')
let proposals=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {g,r}=index(input),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const h=r.heads.find(h=>h.id===p.head),staff=r.staves.find(s=>s.id===p.staff)
		const sign=Math.sign(h.pos),row=sign>0?staff.rows.at(-1):staff.rows[0]
		for(const id of new Set([...p.edges,...p.parts?.flatMap(t=>t.edges)||[]])){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,old=im.v[k]
			assert(old)
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		h.pos=sign*staff.rows.length/2
		reject()
		h.pos=p.position
		if(p.fragments){
			const support=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.fragments[0])
			support.ledgerHeads.push(-1)
			reject()
			support.ledgerHeads.pop()
		}
		r.unexplained.push({ledgerHeads:[h.id]})
		reject()
		r.unexplained.pop()
		r.signals.push({kind:'punct-ambiguu',heads:[p.head]})
		reject()
		r.signals.pop()
		const [a,b]=r.frame.d,[c,d]=r.frame.n
		const u=a*h.x+b*h.y,v=(row.a+row.b*u+c*h.x+d*h.y)/2
		g.edges.push({a:0,b:1,lineIds:[],points:[u-staff.S,u+staff.S].map(q=>[q*a+v*c,q*b+v*d])})
		reject()
		g.edges.pop()
		assert.deepEqual(run(),base)
	}
}
assert(proposals)
console.log({proposals,cuts})
if(process.argv.includes('--ledger-fragments')){
	const {reconcile}=require('./ledger-fragments')
	const line=ids=>({class:'linie-suplimentară',ledgerHeads:ids})
	const r={heads:[{id:0}],unexplained:[line([0,2]),line([2]),line([0]),line(undefined)]}
	reconcile(r)
	assert.deepEqual(r.unexplained[0].ledgerHeads,[0])
	assert.equal(r.unexplained[1].class,undefined)
	assert.deepEqual(r.unexplained[1].previousLedger.heads,[2])
	assert.deepEqual(r.unexplained.slice(2),[line([0]),line(undefined)])
	const once=structuredClone(r)
	reconcile(r)
	assert.deepEqual(r,once)
}
