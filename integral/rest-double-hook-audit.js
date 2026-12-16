'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('rest-double-hook')
const natural=name==='natural-arms'
const stems=c=>c.stems||[c.stem]
const counts={groups:0,before:0,after:0},report=[]
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.filter(t=>t.symbol!=null&&next.r.symbols.slice(old.r.symbols.length).some(z=>z.id===t.symbol))
	changes.sort((a,b)=>a.symbol-b.symbol)
	const n=changes.length
	if(!n)assert.deepEqual(next.input,old.input)
	for(const g of groups){
		const a=status(g,old.r,old),b=status(g,next.r,next)
		counts.groups++
		if(a.complete){
			counts.before++
			assert(b.complete)
		}
		if(b.complete)counts.after++
		for(const k of ['heads','stems','beams','hs','sb'])for(const t of a[k])assert(b[k].includes(t))
	}
	const x=old.e,y=next.e
	assert.deepEqual(next.trace,old.trace)
	const expectedDots=structuredClone(x.dots)
	for(const k of Object.keys(x))if(k!=='dots'&&!['heads','stems','headStem','stemBeam','coreFP','cond','cannib'].includes(k))assert.deepEqual(y[k],x[k])
	if(!n){
		assert.deepEqual(y,x)
		continue
	}
	const restored=structuredClone(next.r)
	const added=restored.links.accidentalHead.splice(old.r.links.accidentalHead.length)
	assert.deepEqual(restored.links.accidentalHead,old.r.links.accidentalHead)
	assert.equal(added.length,changes.filter(t=>t.proof.target!=null).length)
	let removed=0,removedStems=0,removedLinks=0
	const accepted=new Set()
	for(const signal of changes.reverse()){
		const {proof:c,before}=signal
		const mark=restored.symbols.pop()
		if(['rest-mass-fork','rest-row-hook','rest-inner-hook'].includes(name)){
			const original=before.signals.entries[0]?.[1]
			if(original){
				assert.equal(signal.kind,original.kind)
				assert.deepEqual(signal.stems,(original.stems||[]).filter(i=>i!==c.stem))
				assert.deepEqual(signal.readings,original.readings)
				assert.deepEqual(signal.staves,original.staves)
				assert.equal(signal.stroke,original.stroke)
			}
			assert(c.proof.levels.every(l=>l.startsWith(mark.staff+'/')))
		}
		assert(mark.hypothesis&&mark.kind===(natural?'becar':['rest-fork-open','rest-mass-fork','rest-row-hook','rest-inner-hook','rest-branch','rest-terminal'].includes(name)?'pauză-optime':'pauză-șaisprezecime')&&mark.duration===null&&mark.id===signal.symbol)
		const refs=c.heads.map(i=>x.heads.fp.find(f=>f.id===i).gt)
		assert.equal(new Set(refs).size,1)
		const ref=byId.get(refs[0])
		assert.equal(ref.cls,natural?'accidentalNatural':['rest-fork-open','rest-mass-fork','rest-row-hook','rest-inner-hook','rest-branch','rest-terminal'].includes(name)?'rest8th':'rest16th')
		assert(!accepted.has(ref.id))
		accepted.add(ref.id)
		const links=added.filter(t=>t.symbol===mark.id)
		assert.equal(links.length,c.target==null?0:1)
		for(const t of links){
			assert(natural&&t.hypothesis&&t.head===c.target&&t.staff===c.staff)
			assert(ref.in.includes(new Map(next.trace.heads).get(t.head)))
			assert(!ref.in.some(i=>byId.get(i).cls==='keySignature'))
		}
		const g=next.input.res.graph
		const inside=([x,y])=>{
			const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
			return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
		}
		let contactStats
		const samples=mark.edges.flatMap(i=>{
			const e=g.edges.find(t=>t.id===i)
			if(name!=='rest-terminal'||i!==c.proof.terminalEdge)return e.points
			const tip=g.nodes[c.proof.tip]
			assert.equal(tip.degree,1)
			assert.equal(tip.pixels.length,1)
			assert(e.a===tip.id||e.b===tip.id)
			const points=e.points.slice(),k=e.a===tip.id?0:points.length-1
			assert.deepEqual(points[k],[tip.x,tip.y])
			contactStats={fittedInside:Boolean(inside(points[k])),rasterInside:Boolean(inside(tip.pixels[0]))}
			points[k]=tip.pixels[0]
			return points
		})
		if(name==='rest-terminal')assert(contactStats?.rasterInside)
		if(['rest-mass-fork','rest-row-hook','rest-inner-hook','rest-branch','rest-terminal'].includes(name)){
			const staff=y.clefTruth.find(a=>a.staff===mark.staff)
			assert(staff?.strict&&ref.out.includes(staff.gt))
			assert(samples.length&&samples.every(inside))
			if(name==='rest-inner-hook'){
				const apex=g.nodes[c.proof.apex]
				assert(inside([apex.x,apex.y]))
				if(signal.kind==='punct-ambiguu'){
					if(c.proof.dot)assert.deepEqual(signal.items,[{kind:'masă',id:c.proof.dot.mass}])
					else assert.deepEqual(signal.items,before.signals.entries[0][1].items)
					assert.deepEqual(signal.heads,[])
					assert.deepEqual(signal.stems,[])
					const m=g.masses[signal.items[0].id]
					const dots=ref.out.map(i=>byId.get(i)).filter(q=>q.cls==='augmentationDot')
					assert.equal(dots.length,1)
					const [dot]=dots,u=Math.round(m.x)-dot.left,v=Math.round(m.y)-dot.top
					assert(u>=0&&v>=0&&u<dot.w&&v<dot.h&&dot.mask[u+v*dot.w])
					if(c.proof.dot){
						assert(!expectedDots.foundIds.includes(dot.id))
						expectedDots.foundIds.push(dot.id)
						expectedDots.hyp++
						expectedDots.tp++
						expectedDots.found++
					}else assert(x.dots.foundIds.includes(dot.id))
					contactStats={dot:dot.id}
				}
			}
			if(name==='rest-row-hook'&&c.proof.contact){
				assert.deepEqual(mark.sharedContact,c.proof.contact)
				const {edge,leaf,row}=mark.sharedContact
				assert(c.proof.support.includes(edge)&&!mark.edges.includes(edge))
				const line=byId.get(staff.gt).out.map(i=>byId.get(i)).filter(t=>t.cls==='staffLine').sort((a,b)=>a.top-b.top)[Number(row.split('/')[1])]
				const e=g.edges.find(t=>t.id===edge)
				assert(e.a===leaf||e.b===leaf)
				const points=e.b===leaf?e.points:[...e.points].reverse()
				assert(points.length&&inside(points[0]))
				let onRow=0
				for(const pt of points){
					if(inside(pt)){
						assert.equal(onRow,0)
						continue
					}
					const u=Math.round(pt[0])-line.left,v=Math.round(pt[1])-line.top
					assert(u>=0&&v>=0&&u<line.w&&v<line.h&&line.mask[u+v*line.w])
					onRow++
				}
				contactStats={samples:points.length,onRow,rest:points.length-onRow}
			}
			if(name==='rest-branch'){
				assert(c.proof.levels.every(l=>l.startsWith(mark.staff+'/')))
				assert.equal(mark.masses.length,c.proof.shared?1:0)
				if(c.proof.shared){
					assert.deepEqual(mark.sharedContact,c.proof.shared)
					const {edge,mass}=mark.sharedContact
					assert.equal(mark.masses[0],mass)
					assert(c.proof.support.includes(edge))
					const shared=g.edges.find(e=>e.id===edge)
					assert(shared.points.length&&shared.points.every(inside))
					contactStats={shared:shared.points.length}
				}
			}else assert.equal(mark.masses.length,1)
			assert.deepEqual(mark.edges,c.proof.edges)
			assert(mark.edges.every(i=>!c.proof.support.includes(i)))
		}
		for(const id of mark.edges)assert(g.edges.find(e=>e.id===id).points.some(inside))
		for(const id of mark.masses){
			const m=g.masses[id]
			assert(inside([m.x,m.y]))
		}
		const drop=stems(c)
		assert.deepEqual(x.cannib.find(t=>t.id===ref.id).eaten,{head:c.heads.length,stem:drop.length})
		assert.equal(y.cannib.find(t=>t.id===ref.id).eaten,null)
		for(const stem of drop){
			assert(x.stems.fp.some(t=>t.id===stem))
			assert(x.coreFP.some(t=>t.kind==='stem'&&t.id===stem&&t.gt===ref.id))
			assert(!restored.stems.some(s=>s.id===stem))
			assert(!restored.beamGroups.flat().includes(stem))
			assert(!restored.links.beamStem.some(t=>t.stemId===stem))
			assert(!restored.beams.some(t=>t.stems.includes(stem)))
			for(const t of [...restored.unexplained,...restored.residual]){
				assert(!t.touches?.heads?.some(i=>c.heads.includes(i))&&!t.touches?.stems?.includes(stem))
				assert(!t.stemContacts?.some(z=>z.stem===stem))
			}
		}
		removedStems+=drop.length
		removedLinks+=before.headStem.entries.length
		removed+=c.heads.length
		const slot=name==='rest-inner-hook'&&before.signals.entries.length?before.signals.entries[0][0]:restored.signals.length-1
		assert.deepEqual(restored.signals.splice(slot,1),[signal])
		for(const [key,{entries,remove}] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)if(remove)list.splice(i,0,t)
			else list[i]=t
		}
		report.push({page,ref:ref.id,...(contactStats?{contactStats}:{}),heads:c.heads,stem:c.stem,stems:c.stems,target:c.target,hits:samples.filter(inside).length,samples:samples.length})
	}
	assert.deepEqual(y.dots,expectedDots)
	assert.deepEqual({...next.input,relations:restored},old.input)
	for(const k of ['heads','stems']){
		const drop=changes.flatMap(q=>k==='heads'?q.proof.heads:stems(q.proof))
		assert.deepEqual(y[k],{...x[k],idsr:x[k].idsr-drop.length,fp:x[k].fp.filter(t=>!drop.includes(t.id))})
	}
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr-removedLinks,unverifiable:x.headStem.unverifiable-removedLinks})
	assert.deepEqual(y.stemBeam,x.stemBeam)
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='stem'||!changes.some(q=>stems(q.proof).includes(t.id))))
	assert.deepEqual(y.cannib.filter(t=>!accepted.has(t.id)),x.cannib.filter(t=>!accepted.has(t.id)))
	const expected=structuredClone(x.cond)
	expected.heads.fp=expected.heads.fp.filter(t=>!changes.some(q=>q.proof.heads.includes(t.id)))
	expected.heads.idsr-=removed
	expected.stems.idsr-=removedStems
	// Conditional stem errors are reported by source class only.
	for(const id of accepted)for(let j=0;j<(natural?2:1);j++){
		const i=expected.stems.fp.indexOf(byId.get(id).cls)
		assert(i>=0)
		expected.stems.fp.splice(i,1)
	}
	expected.stems.fp.sort()
	const actual=structuredClone(y.cond)
	actual.stems.fp.sort()
	expected.cannib[natural?'alterații':'pauze'].eaten-=n
	assert.deepEqual(actual,expected)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
