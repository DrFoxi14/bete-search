'use strict'
// Reference-only. Count contacts visible within each pair of masks on
// the original page. No attribution of adjacent third-party strokes.
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {name}=require('./beam-stages').select('beam-inner')
const root='data/int-results/',counts={},records=[],missing={},multi=[],support={}
for(const page of pages){
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trace={},dir=root+'integral-'+name
	const {stemBeam}=evalPage(page,dir,trace)
	const r=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8')).relations
	const local=new Map()
	const found=new Set(stemBeam.foundIds),cache=new Map(),seen=new Set()
	function pixels(id){
		if(cache.has(id))return cache.get(id)
		const m=byId.get(id),keys=new Set()
		for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(m.mask[x+y*m.w]){
			const k=(y+m.top)*im.width+x+m.left
			if(im.v[k])keys.add(k)
		}
		cache.set(id,keys)
		return keys
	}
	// Require a path joining ink exclusive to each of the two masks.
	// An isolated shared fragment alone cannot witness such a path.
	function joins(S,B){
		const seen=new Set()
		for(const k of S)if(!B.has(k))seen.add(k)
		if(!seen.size||![...B].some(k=>!S.has(k)))return 'noExclusive'
		for(const k of seen)for(let dx=-1;dx<=1;dx++){
			if(k%im.width+dx<0||k%im.width+dx>=im.width)continue
			for(let dy=-1;dy<=1;dy++){
				const j=k+dx+im.width*dy
				if(B.has(j)&&!S.has(j))return 'connected'
				if(S.has(j))seen.add(j)
			}
		}
		return 'disconnected'
	}
	for(const h of nodes.filter(n=>n.cls.startsWith('notehead'))){
		const targets=h.out.map(i=>byId.get(i))
		for(const s of targets.filter(n=>n.cls==='stem'))for(const b of targets.filter(n=>n.cls==='beam')){
			const key=s.id+':'+b.id
			if(seen.has(key))continue
			seen.add(key)
			const S=pixels(s.id),B=pixels(b.id)
			let overlap=0,adjacent=0
			for(const k of S){
				if(B.has(k)){overlap++;continue}
				if([-1,0,1].some(dx=>k%im.width+dx>=0&&k%im.width+dx<im.width&&
					[-1,0,1].some(dy=>B.has(k+dx+im.width*dy))))adjacent++
			}
			const kind=!S.size||!B.size?'empty':overlap?'overlap':adjacent?'adjacent':'separate'
			const row=counts[kind]??={found:0,missing:0}
			row[found.has(key)?'found':'missing']++
			const path=kind==='separate'?'disconnected':joins(S,B)
			const record={page,key,kind,overlap,adjacent,path,found:found.has(key)}
			const bucket=support[kind+'-'+path]??={found:0,missing:0}
			bucket[record.found?'found':'missing']++
			if(!record.found){
				const stems=trace.stems.filter(([,id])=>id===s.id).map(([i])=>i)
				const beams=trace.beams.filter(([,ids])=>ids.includes(b.id)).map(([i])=>i)
				const sameGroup=r.beamGroups.some(a=>a.some(i=>stems.includes(i))&&r.beams.some(t=>beams.includes(t.id)&&t.stems.some(i=>a.includes(i))))
				const reason=!stems.length?beams.length?'stem':'both':!beams.length?'beam':sameGroup?'internal':'external'
				const totals=missing[kind]??={}
				totals[reason]=(totals[reason]||0)+1
				Object.assign(record,{stems,beams,reason})
			}
			local.set(key,record)
			records.push(record)
		}
	}
	// The metric expands each head to stems × beams. Expose ambiguous
	// products without changing either the metric or predicted contacts.
	for(const h of nodes.filter(n=>n.cls.startsWith('notehead'))){
		const stems=h.out.filter(i=>byId.get(i).cls==='stem')
		const beams=h.out.filter(i=>byId.get(i).cls==='beam')
		if(stems.length<2||beams.length<2)continue
		const cells=stems.flatMap(s=>beams.map(b=>local.get(s+':'+b)))
		const direct=cells.filter(c=>c.path==='connected')
		const matching=direct.length===stems.length&&direct.length===beams.length&&
			[0,1].every(j=>new Set(direct.map(c=>c.key.split(':')[j])).size===direct.length)
		multi.push({page,head:h.id,stems,beams,matching,cells:cells.map(({key,kind,path,found})=>({key,kind,path,found}))})
	}
	if(seen.size!==stemBeam.gt||[...found].some(k=>!seen.has(k)))throw Error('Different reference population on '+page)
}
fs.writeFileSync(root+name+'-contacts.json',JSON.stringify({counts,missing,support,multi,records},null,2))
console.log(counts,missing,support)
