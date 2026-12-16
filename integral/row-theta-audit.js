'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('row-theta')
const flagLedger=name==='chord-flag-ledger'
const full=flagLedger||name==='chord-row-forks'
const paired=name==='paired-dots',detached=name==='detached-fork'||name==='detached-ring'||paired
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
	const appended=next.r.signals.slice(old.r.signals.length)
	const changes=appended.filter(t=>t.kind===(full?'ramură-de-acord':['rim-carrier','rim-outside','rim-relay'].includes(name)?'tijă-pe-contur':detached?'contur-detașat':'contur-traversat'))
	assert.equal(appended.length,changes.length*(paired?3:1))
	const n=changes.length,x=old.e,y=next.e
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
	if(!n){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(y,x)
		continue
	}
	const after=new Map(next.trace.heads)
	for(const [id,v] of old.trace.heads)assert.equal(after.get(id),v)
	assert.equal(after.size,old.trace.heads.length+n)
	const added=changes.filter(t=>t.proof.stem==null).length
	const mapped=new Map(next.trace.stems)
	for(const [id,v] of old.trace.stems)assert.equal(mapped.get(id),v)
	assert.equal(mapped.size,old.trace.stems.length+added)
	assert.deepEqual(next.trace.beams,old.trace.beams)
	for(const id of old.trace.stemIds)assert(next.trace.stemIds.includes(id))
	for(const k in x)if(!['heads','headStem','cond','stems','stemBeam'].includes(k)&&!(flagLedger&&['ledgers','flags'].includes(k))&&!(paired&&k==='dots'))assert.deepEqual(y[k],x[k])
	const restored=structuredClone(next.r),recovered=[],links=[],dots=[]
	for(const signal of changes.reverse()){
		const {proof:c,before,heads:[id]}=signal
		const [stem]=signal.stems,shaft=mapped.get(stem),ref=byId.get(after.get(id))
		assert.equal(byId.get(shaft).cls,'stem')
		assert.equal(ref.cls,full?'noteheadFull':'noteheadHalf')
		assert(ref.out.includes(shaft))
		assert(x.heads.fn.some(t=>t.id===ref.id))
		recovered.push(ref.id)
		links.push(ref.id+':'+shaft)
		const index=restored.stems.findIndex(s=>s.id===stem)
		assert.deepEqual(restored.stems[index].heads,[...(before.heads||[]),id])
		if(c.stem==null){
			assert(!old.trace.stemIds.includes(shaft))
			const addedStem=restored.stems.pop()
			assert.equal(addedStem.id,stem)
			if(detached)assert(addedStem.headPoint===null&&addedStem.detachedEnd&&addedStem.hypothesis)
			const k=restored.unexplained.findIndex(t=>t.kind==='trăsătură'&&t.id===c.proof.stroke)
			assert.equal(restored.unexplained[k].assignedStem,stem)
			restored.unexplained[k]=before
		}else{
			assert.equal(c.stem,stem)
			for(const j of before.heads)assert(byId.get(after.get(j)).out.includes(shaft))
			restored.stems[index]=before
		}
		const link=restored.links.headStem.pop()
		assert(link.hypothesis&&link.stemId===stem&&link.headId===id)
		const h=restored.heads.pop()
		assert(h.id===id&&h.hypothesis&&h.hollow===!full&&h.duration===null)
		assert.deepEqual(h.stems,[stem])
		let detail
		if(full){
			const g=next.input.res.graph
			const inside=([x,y])=>{
				const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
				return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
			}
			assert(inside([h.x,h.y]))
			if(flagLedger){
				detail=require('./chord-flag-ledger-audit').verify({signal,c,restored,g,ref,byId,shaft,after,mapped,inside})
			}else{
				assert.deepEqual(signal.competingBeams,old.r.beams.filter(t=>t.lineIds.includes(c.proof.branchLine)).map(t=>t.id).sort((a,b)=>a-b))
				assert.equal(changes.filter(t=>t.stems.includes(stem)).length,2)
				for(const i of c.proof.edges){
					const e=g.edges.find(t=>t.id===i),points=e.points.slice()
					for(const v of c.proof.tips)if(e.a===v||e.b===v){
						assert.equal(g.nodes[v].pixels.length,1)
						points[e.a===v?0:points.length-1]=g.nodes[v].pixels[0]
					}
					assert(points.every(inside))
				}
			}
		}
		assert.deepEqual(restored.signals.pop(),signal)
		const dotLinks=[]
		if(paired){
			const peer=c.proof.peer
			for(const [owner,carrier,mass] of [[peer.head,peer.stem,peer.mass],[id,stem,peer.single]]){
				const d=restored.signals.pop()
				assert(d.hypothesis&&d.kind==='punct-ambiguu'&&d.dots===1)
				assert.deepEqual(d.heads,[owner])
				assert.deepEqual(d.stems,[carrier])
				assert.deepEqual(d.items,[{kind:'masă',id:mass}])
				const h=byId.get(after.get(owner)),m=next.input.res.graph.masses[mass]
				const refs=h.out.map(i=>byId.get(i)).filter(q=>q.cls==='augmentationDot')
				assert.equal(refs.length,1)
				const [dot]=refs,u=Math.round(m.x)-dot.left,v=Math.round(m.y)-dot.top
				assert(u>=0&&u<dot.w&&v>=0&&v<dot.h&&dot.mask[u+v*dot.w])
				assert(!x.dots.foundIds.includes(dot.id)&&!dots.includes(dot.id))
				dots.push(dot.id)
				dotLinks.push({head:h.id,dot:dot.id})
			}
		}
		report.push({page,ref:ref.id,shaft,...detail,newStem:c.stem==null,dotLinks})
	}
	if(flagLedger)require('./chord-flag-ledger-audit').totals(x,y,n)
	assert.deepEqual({...next.input,relations:restored},old.input)
	assert.deepEqual(y.stems,{...x.stems,idsr:x.stems.idsr+added,tp:x.stems.tp+added,found:x.stems.found+added})
	if(paired)assert.deepEqual(y.dots,{...x.dots,foundIds:[...x.dots.foundIds,...dots.reverse()],
		hyp:x.dots.hyp+dots.length,tp:x.dots.tp+dots.length,found:x.dots.found+dots.length})
	const bc=x.stemBeam.beamCount
	assert.deepEqual(y.stemBeam,{...x.stemBeam,beamCount:{...bc,n:bc.n+added,exact:bc.exact+added}})
	const expected=structuredClone(x.heads)
	expected.tpMain+=n
	expected.idsr+=n
	expected.fn=expected.fn.filter(t=>!recovered.includes(t.id))
	if(full)expected.fillConf.noteheadFull.plin+=n
	else expected.fillConf.noteheadHalf.gol+=n
	assert.deepEqual(y.heads,expected)
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr+n,ok:x.headStem.ok+n,recalled:x.headStem.recalled+n,
		bothFound:x.headStem.bothFound+n,foundIds:[...x.headStem.foundIds,...links.reverse()]})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
