'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const cross=process.argv.includes('--flag-cross')
const bundles=cross?require('./flag-cross').crosses:require('./flag-bundle').bundles
const source=cross?'flag-bundle':'ledger-pair'
let tested=0
for(const page of pages){
	const input=JSON.parse(require('fs').readFileSync('data/int-results/integral-'+source+'/'+page+'.json','utf8'))
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=bundles(index(input),im)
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
	const ctx=index(input)
	assert.deepEqual(bundles(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!bundles(ctx,im).some(t=>t.parts.some(p=>c.parts.some(q=>q.line===p.line))))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const id of [...c.row,...c.tie,...c.parts.flatMap(p=>[...p.shaft,...p.branch]),...c.inner.edges,...(c.outer||c.extension).edges]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
		}
		for(const i of [c.inner.line,(c.outer||c.extension).line,...c.parts.flatMap(p=>cross?[p.line,p.head,p.ledgerLine]:[p.line,p.head])]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		for(const p of c.parts){
			const item=r.unexplained.find(t=>t.edges?.includes(p.branch[0]))
			r.signals.push({kind:'occupied',items:[{kind:item.kind,id:item.id}]})
			reject()
			r.signals.pop()
		}
		const flag=r.signals.find(a=>a.kind==='steag-ambiguu'&&a.stems.includes(c.anchor))
		const original=flag.items
		for(const item of original){
			r.signals.push({kind:'occupied',items:[item]})
			reject()
			r.signals.pop()
		}
		if(cross){
			const id=1+Math.max(...r.unexplained.map(t=>t.id))
			for(const edge of [...c.parts[0].branch,...c.parts[0].shaft,...c.inner.edges,...c.extension.edges,...c.tie]){
				r.unexplained.push({kind:'trăsătură',id,edges:[edge]})
				r.signals.push({kind:'occupied',items:[{kind:'trăsătură',id}]})
				reject()
				r.signals.pop()
				r.unexplained.pop()
			}
		}
		if(c.fused){
			for(const item of original){
				flag.items=original.filter(a=>a!==item)
				reject()
			}
		}else{
			flag.items=original.filter(a=>a.kind!=='masă')
			reject()
		}
		flag.items=original.slice().reverse()
		assert.deepEqual(bundles(ctx,im),base)
		flag.items=original
		assert.deepEqual(bundles(index(input),im),base)
		tested++
	}
}
assert(tested>0)
console.log({tested})
