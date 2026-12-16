'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('row-theta')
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
	const changes=appended.filter(t=>t.kind===(['rim-carrier','rim-outside','rim-relay'].includes(name)?'tijă-pe-contur':detached?'contur-detașat':'contur-traversat'))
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
	for(const k in x)if(!['heads','headStem','cond','stems','stemBeam'].includes(k)&&!(paired&&k==='dots'))assert.deepEqual(y[k],x[k])
	const restored=structuredClone(next.r),recovered=[],links=[],dots=[]
	for(const signal of changes.reverse()){
		const {proof:c,before,heads:[id]}=signal
		const [stem]=signal.stems,shaft=mapped.get(stem),ref=byId.get(after.get(id))
		assert.equal(byId.get(shaft).cls,'stem')
		assert.equal(ref.cls,'noteheadHalf')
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
		assert(h.id===id&&h.hypothesis&&h.hollow&&h.duration===null)
		assert.deepEqual(h.stems,[stem])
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
		report.push({page,ref:ref.id,shaft,newStem:c.stem==null,dotLinks})
	}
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
	expected.fillConf.noteheadHalf.gol+=n
	assert.deepEqual(y.heads,expected)
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr+n,ok:x.headStem.ok+n,recalled:x.headStem.recalled+n,
		bothFound:x.headStem.bothFound+n,foundIds:[...x.headStem.foundIds,...links.reverse()]})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
