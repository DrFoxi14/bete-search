'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('port-hooks')
const root='data/int-results/'
const counts=stages.map(()=>({beams:0,total:0,fp:0,links:0,wrong:0,unverified:0,exact:0,ambiguous:0,wrongCount:0}))
const report=[]
const sorted=a=>[...a].sort((a,b)=>a-b)
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const c=counts[k],{beams:b,stemBeam:s}=e
		c.beams+=b.found
		c.total+=b.gt
		c.fp+=b.fp.length
		c.links+=s.recalled
		c.wrong+=s.wrong
		c.unverified+=s.unverifiable
		c.exact+=s.beamCount.exact
		c.ambiguous+=s.beamCount.ambiguousWithTruth
		c.wrongCount+=s.beamCount.wrong
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))}
	})
	const prior=require('../'+root+'integral-rhythm-'+stages[0]+'/'+page+'.json')
	const result=require('../'+root+'integral-rhythm-'+name+'/'+page+'.json')
	assert.deepEqual(result.chords,prior.chords)
	assert.deepEqual(result.augmentation,prior.augmentation)
	for(const key of ['beamDomains','inkDomains'])for(const d of prior[key]){
		assert.deepEqual(result[key].find(q=>q.members.join()===d.members.join()),d)
	}
	const accepted=t=>t.groups.filter(g=>g.events.length)
	assert.deepEqual(accepted(result),accepted(prior))
	const signals=next.input.relations.signals.slice(old.input.relations.signals.length)
	assert.deepEqual(result.exterior,prior.exterior)
	if(!signals.length){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(next.e,old.e)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {relations:r,res:{lines}}=next.input
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems),B=new Map(next.trace.beams)
	assert.deepEqual(next.trace,{...old.trace,beams:next.trace.beams})
	for(const [id,refs] of old.trace.beams)assert.deepEqual(B.get(id),refs)
	const a=old.e,b=next.e
	for(const k of ['beams','stemBeam'])for(const i of a[k].foundIds)assert(b[k].foundIds.includes(i))
	for(const fp of b.beams.fp)assert(a.beams.fp.some(q=>q.id===fp.id&&q.src===fp.src))
	assert(b.stemBeam.wrong<=a.stemBeam.wrong&&b.stemBeam.unverifiable<=a.stemBeam.unverifiable)
	assert(b.stemBeam.beamCount.wrong<=a.stemBeam.beamCount.wrong)
	assert.deepEqual(b,{...a,cond:{...a.cond,beams:b.cond.beams,stemBeam:b.cond.stemBeam},
		beams:b.beams,stemBeam:b.stemBeam})
	const added=[],located=[]
	let partialCounts=0
	for(const t of signals.reverse()){
		const ink=[],p=t.proof
		for(const id of t.beams){
			assert.equal(B.get(id)?.length,1)
			const [ref]=B.get(id),n=byId.get(ref)
			assert(!added.includes(ref))
			if(a.beams.foundIds.includes(ref)){
				assert(p.terminalArm&&!old.trace.beams.some(([,ids])=>ids.includes(ref)))
			}else located.push(ref)
			assert(b.beams.foundIds.includes(ref))
			assert(!a.stemBeam.foundIds.includes(S.get(p.stem)+':'+ref))
			assert(b.stemBeam.foundIds.includes(S.get(p.stem)+':'+ref))
			added.push(ref)
			const beam=r.beams.find(b=>b.id===id)
			for(const line of beam.lineIds){
				const points=lines.find(l=>l.id===line).points.map(p=>p.map(Math.round))
				const hits=points.filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
				assert(hits)
				ink.push({ref,line,hits,total:points.length})
			}
			const owners=new Set(n.in.flatMap(i=>byId.get(i).out.filter(j=>byId.get(j).cls==='stem')))
			assert.deepEqual(sorted(owners),sorted(beam.stems.map(i=>S.get(i))))
		}
		const current=r.stems.find(s=>s.id===p.stem)
		assert.deepEqual(current.beams,[p.primary,...t.beams])
		assert.equal(current.beamCount,current.beams.length)
		for(const record of t.before.records){
			const u=r.unexplained.find(q=>q.id===record.id&&q.kind===record.kind)
			assert.deepEqual(u,{...record,touches:{...record.touches,beams:[...record.touches.beams,...t.beams]}})
		}
		for(const domains of [result.beamDomains,result.inkDomains]){
			const d=domains.find(d=>d.members.includes(p.stem))
			const previous=prior.groups.find(q=>q.members.includes(p.stem))
			if(p.terminalArm||p.rowLoop||p.rowSpur){
				assert.equal(d,undefined)
				const full=require('./rhythm-graph').projection({stems:[],beams:[]},old.input.relations)
				const oldGroup=full.groups.find(g=>g.members.includes(p.stem))
				const group=result.groups.find(q=>q.members.includes(p.stem))
				assert.deepEqual(group.issues,[...new Set([...oldGroup.issues,'competing-count','grindă-ambiguă'])].sort())
				assert.deepEqual(group.events,[])
				assert.deepEqual(group.warnings,oldGroup.warnings)
				assert(current.alternatives.some(q=>q.beamCount===1))
				if(p.rowLoop){
					const other=signals.find(q=>q.proof.stem===p.peer)
					assert(other?.proof.rowLoop&&other.proof.peer===p.stem)
					assert.deepEqual(other.proof.edges,p.edges)
					assert.equal(other.proof.primary,p.primary)
					assert.notEqual(other.proof.line,p.line)
				}else if(p.rowSpur){
					assert.equal(t.kind,'grindă-ambiguă')
					assert.equal(group.members.includes(p.peer),true)
					assert(r.staves.some(st=>st.rows.some(row=>row.lineIds.includes(p.row))))
					assert.deepEqual(t.before.stem.beams,[p.primary])
				}else assert.equal(t.before.records[0].class,p.alternative)
				continue
			}
			if(previous?.issues.includes('hollow-with-beam')){
				assert.equal(d,undefined)
				const group=result.groups.find(q=>q.members.includes(p.stem))
				assert.deepEqual(group.issues,[...new Set([...previous.issues,'competing-count'])].sort())
				assert.deepEqual(group.events,[])
				assert.deepEqual(group.warnings,previous.warnings)
				assert(current.alternatives.some(q=>q.beamCount===1))
				continue
			}
			if(p.openBridge||p.shared||name==='row-fork-hooks'){
				if(!p.shared&&!p.openBridge){
					assert(t.before.stem.alternatives.some(q=>q.beamCount===2))
					assert(r.signals.some(q=>q.kind==='grindă-ambiguă'&&q.stems.includes(p.stem)))
				}
				assert.equal(d,undefined)
				const group=result.groups.find(q=>q.members.includes(p.stem))
				assert.deepEqual(group.issues,['competing-count','grindă-ambiguă'])
				assert.deepEqual(group.events,[])
				assert(current.alternatives.some(q=>q.beamCount===1))
				continue
			}
			assert(d)
			assert.deepEqual(d.members,sorted([p.stem,p.peer]))
			assert.equal(d.solutions.length,2)
			const event=d.events.find(e=>e.stem===p.stem)
			assert.deepEqual(event.counts,[1,2])
			if(p.normalizePeer){
				const peer=d.events.find(e=>e.stem===p.peer)
				assert.deepEqual(peer.counts,[1])
				assert.deepEqual(peer.unsupported,[2])
				const full=require('./rhythm-graph').projection({stems:[],beams:[]},old.input.relations)
				assert.deepEqual(full.groups.find(g=>g.members.includes(p.stem)).issues,['competing-count','count-disagreement'])
			}
			assert.equal(event.baseQuarter,null)
			assert(d.events.every(e=>e.duration===null))
			assert(d.solutions.every(q=>q.required.includes(p.primary)))
		}
		const stem=byId.get(S.get(p.stem))
		const refs=stem.in.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
		assert(refs.length)
		const unmatched=t.heads.filter(i=>!H.has(i))
		for(const i of t.heads){
			if(H.has(i))assert(refs.some(n=>n.id===H.get(i)))
			const h=r.heads.find(q=>q.id===i)
			assert(h.hypothesis&&h.duration===null)
		}
		let unresolved
		if(p.terminalArm||p.rowLoop||p.rowSpur){
			const truth=new Set(refs.flatMap(n=>n.out.filter(i=>byId.get(i).cls==='beam')))
			assert(truth.size>=2)
			for(const n of refs)for(const item of ink)assert(n.out.includes(item.ref))
			const mapped=current.beams.flatMap(i=>B.get(i)||[])
			assert(mapped.every(i=>truth.has(i)))
			if(truth.size!==current.beamCount)partialCounts++
			unresolved={missing:[...truth].filter(i=>!mapped.includes(i)),unmapped:current.beams.filter(i=>!B.has(i)),
				alreadyLocated:ink.filter(v=>a.beams.foundIds.includes(v.ref)).map(v=>v.ref),alternative:p.alternative}
		}else for(const n of refs)assert.deepEqual(sorted(n.out.filter(i=>byId.get(i).cls==='beam')),
			sorted([p.primary,...t.beams].flatMap(i=>B.get(i))))
		let conflict
		if(p.shared){
			const peer=byId.get(S.get(p.peer)),[primary]=B.get(p.primary),bar=byId.get(primary)
			const otherHeads=peer.in.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
			assert(otherHeads.length&&otherHeads.every(n=>!n.out.includes(primary)))
			assert(refs.every(n=>n.out.includes(primary)))
			let overlap=0
			for(let y=peer.top;y<peer.top+peer.h;y++)for(let x=peer.left;x<peer.left+peer.w;x++){
				if(maskAt(peer,x,y)&&maskAt(bar,x,y))overlap++
			}
			assert(overlap)
			conflict={peer:peer.id,primary,overlap}
		}
		report.push({page,prediction:p.rowSpur?p.stem:undefined,ink,unresolved,openBridge:p.openBridge,normalizePeer:p.normalizePeer,stem:stem.id,conflict,unmatched,expectedHeads:refs.map(n=>n.id)})
		if(p.normalizePeer){
			const i=r.stems.findIndex(s=>s.id===p.peer)
			assert.equal(r.stems[i].beamCount,1)
			assert.equal(t.before.peer.beamCount,2)
			assert(r.stems[i].alternatives.some(a=>a.beamCount===2))
			r.stems[i]=t.before.peer
			for(const h of t.before.peerHeads){
				const j=r.heads.findIndex(q=>q.id===h.id)
				assert.deepEqual(r.heads[j],{...h,hypothesis:true,duration:null})
				r.heads[j]=h
			}
		}
		assert.equal(r.signals.pop(),t)
		assert.equal(r.beams.pop().id,t.beams[0])
		assert.deepEqual(r.links.beamStem.pop(),{stemId:p.stem,beamId:t.beams[0],hypothesis:true,contact:p.carrier!=null?'rim':p.mass!=null&&name!=='circuit-hooks'?'mass':'joint'})
		r.stems[r.stems.findIndex(s=>s.id===p.stem)]=t.before.stem
		for(const h of t.before.heads)r.heads[r.heads.findIndex(q=>q.id===h.id)]=h
		for(const u of t.before.records)r.unexplained[r.unexplained.findIndex(q=>q.kind===u.kind&&q.id===u.id)]=u
	}
	assert.deepEqual(next.input,old.input)
	assert.equal(b.stemBeam.recalled-a.stemBeam.recalled,added.length)
	assert.equal(b.stemBeam.beamCount.exact,a.stemBeam.beamCount.exact)
	const recovered=signals.filter(t=>t.before.stem.beamCount!==2&&!t.before.stem.alternatives?.some(a=>a.beamCount===2)).length-partialCounts
	assert.equal(b.stemBeam.beamCount.ambiguousWithTruth-a.stemBeam.beamCount.ambiguousWithTruth,recovered)
	assert.equal(a.stemBeam.beamCount.wrong-b.stemBeam.beamCount.wrong,recovered)
	assert.equal(b.beams.found-a.beams.found,located.length)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report.flatMap(t=>t.ink))
