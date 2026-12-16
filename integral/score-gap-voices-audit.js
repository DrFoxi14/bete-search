'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {source,dir}=require('./score-source')
const read=file=>JSON.parse(fs.readFileSync(file+'.json'))
const results=[]
assert.equal(pages.length,15)
for(const page of pages){
	const tests=read(dir+page+'.gap-voices')
	if(!tests.length)continue
	const trace={},score=evalPage(page,source,trace,{useInkPaths:true})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const m=read(dir+page+'.fill'),v=read(dir+page+'.voices'),{relations:r,res}=read(source+'/'+page)
	const H=new Map(trace.heads),S=new Map(trace.stems)
	const U=n=>r.frame.d[0]*(n.left+n.w/2)+r.frame.d[1]*(n.top+n.h/2)
	for(const t of tests){
		assert(t.conditional&&!t.reconstructed)
		const owners=t.layout.staves.map(id=>score.clefTruth.find(k=>k.staff===id&&k.strict)?.gt)
		const [lo,hi]=t.bars.map(i=>r.barlines.find(b=>b.id===i).U)
		const expected=gt.nodes.filter(n=>/^(notehead|rest)/.test(n.cls)&&lo<U(n)&&U(n)<hi&&owners.some(i=>n.out.includes(i)))
		const ids=v.systems[t.id].sides.flatMap(i=>v.sides[i].events)
		const reports=t.solutions.map(s=>{
			const picks=new Map(s.picks)
			for(const row of m.rows.filter(q=>q.kind==='incidence'&&q.terms.some(a=>picks.has(a.id)))){
				assert.equal(row.terms.reduce((z,a)=>z+BigInt(a.values[picks.get(a.id)]),0n),BigInt(row.target))
			}
			assert.deepEqual([...s.voices.flat(),...(s.ornaments||[])].map(e=>e.id).sort(),[...ids].sort())
			const actual=[],staffSets=[],errors=[],rests=[]
			const ownersByStaff=t.layout.staves
			for(const o of s.ornaments||[]){
				const row=s.voices[o.voice],k=row.findIndex(e=>e.id===o.anchor)
				assert(k>=0)
				const t=m.vars[o.id],anchor=m.vars[o.anchor],q=t.choices[o.pick]
				assert.equal(picks.get(o.id),o.pick)
				assert.equal(o.nominalTicks,q.ticks)
				assert.equal(o.performedTicks,null)
				assert(t.hi<anchor.lo&&(!k||m.vars[row[k-1].id].hi<t.lo))
				const h=gt.byId.get(H.get(t.heads[0]))
				const parent=anchor.heads.map(i=>gt.byId.get(H.get(i))).find(n=>n?.out.includes(h?.id))
				if(!h||!parent){errors.push('attachment');continue}
				actual.push(h.id)
				const marks=h.out.map(i=>gt.byId.get(i))
				if(t.heads.length!==1||h.cls!=='noteheadFullSmall'||!h.out.includes(S.get(t.ref))||
					!h.out.includes(owners[ownersByStaff.indexOf(t.staff)])||
					!marks.some(n=>n.cls==='slur'&&parent.out.includes(n.id))||U(h)>=U(parent)||
					q.flag!==marks.filter(n=>n.cls.startsWith('flag')).length)errors.push('ornament')
			}
			for(const voice of s.voices){
				let time=0n,end=-Infinity
				const staff=new Set()
				for(const e of voice){
					const variable=m.vars[e.id],q=variable.choices[e.pick]
					assert.equal(e.pick,picks.get(e.id))
					assert.equal(e.onset,String(time))
					assert.equal(e.ticks,q.ticks)
					time+=BigInt(e.ticks)
					if(variable.kind==='rest'){
						const sign=r.symbols.find(t=>t.id===variable.ref)
						const hits=expected.filter(n=>n.cls.startsWith('rest')&&sign.edges.length&&sign.edges.every(i=>
							res.graph.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
						if(hits.length!==1){errors.push('rest');continue}
						const [n]=hits
						if(n.cls!=='restQuarter'||q.reading!=='rest'||String(duration(gt,n.id,m.unit))!==e.ticks)errors.push(n.id)
						if(U(n)<=end)errors.push('order')
						end=U(n)
						actual.push(n.id)
						rests.push(n.id)
						for(const i of owners)if(n.out.includes(i))staff.add(i)
						continue
					}
					const heads=(q.heads||variable.heads).map(i=>gt.byId.get(H.get(i)))
					const stem=gt.byId.get(S.get(variable.ref))
					if(!stem||!heads.length||heads.some(h=>!h)){errors.push('unmatched');continue}
					if(heads.some(h=>U(h)<=end))errors.push('order')
					end=Math.max(...heads.map(U))
					if(stem.in.filter(i=>gt.byId.get(i).cls.startsWith('notehead')).length!==heads.length)errors.push('chord')
					for(const h of heads){
						actual.push(h.id)
						const marks=h.out.map(i=>gt.byId.get(i))
						const st=marks.filter(t=>t.cls==='staff')
						if(st.length!==1)errors.push('staff')
						else staff.add(st[0].id)
						if(!h.out.includes(stem.id)||q.hollow!==(h.cls==='noteheadHalf')||
							q.count!==marks.filter(n=>n.cls==='beam').length||q.d!==marks.filter(n=>n.cls==='augmentationDot').length||
							!!q.flag!==marks.some(n=>n.cls.startsWith('flag'))||String(duration(gt,h.id,m.unit))!==e.ticks)errors.push(h.id)
					}
				}
				assert.equal(String(time),s.ticks)
				staffSets.push([...staff])
			}
			const missing=expected.filter(n=>!actual.includes(n.id)).map(n=>({id:n.id,kind:n.cls}))
			if(actual.sort().join()!==expected.map(n=>n.id).sort().join())errors.push('inventory')
			const matchedOwners=[owners[0],owners[1]].filter(mid=>JSON.stringify(staffSets)===JSON.stringify([[owners[0]],[mid],[owners[1]]]))
			return {ticks:s.ticks,ornaments:s.ornaments?.length,unaccounted:s.ornaments?.flatMap(o=>o.unaccountedBranches),events:s.voices.map(q=>q.length),heads:actual.length-rests.length,rests,missing,errors,staffSets,matchedOwners}
		})
		const indices=t.continuation?.indices||[]
		if(indices.length===1){
			const q=reports[indices[0]]
			assert.deepEqual(q.errors,[])
			assert.equal(q.matchedOwners.length,1)
		}
		results.push({page,bars:t.bars,indices,reports})
	}
}
console.log(JSON.stringify(results))
fs.writeFileSync(dir+'gap-audit.json',JSON.stringify(results))
