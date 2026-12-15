'use strict'
const assert=require('assert/strict')
function verify(old,next,changes){
	const x=old.e,y=next.e,r=next.relations
	for(const k of Object.keys(x))if(!['heads','stems','headStem','coreFP','cond','cannib'].includes(k))
		assert.deepEqual(y[k],x[k])
	const heads=changes.map(c=>c.head),stems=changes.flatMap(c=>c.stems)
	for(const [k,ids] of [['heads',heads],['stems',stems]]){
		const {fp,idsr,fn,...before}=x[k]
		for(const id of ids)assert(fp.some(t=>t.id===id))
		assert.deepEqual(y[k],{...before,idsr:idsr-ids.length,fp:fp.filter(t=>!ids.includes(t.id)),...(fn?{fn:y[k].fn}:{})})
	}
	const released=[]
	assert.equal(y.heads.fn.length,x.heads.fn.length)
	for(const [i,t] of x.heads.fn.entries()){
		const after=y.heads.fn[i]
		assert.deepEqual({...t,why:after.why,own:after.own},after)
		if(t.why!==after.why){
			assert.equal(t.why,'înghițit-de-tijă')
			assert.equal(after.why,'neexplicat')
			released.push(t.id)
		}
	}
	const symbols=[]
	assert.equal(y.cannib.length,x.cannib.length)
	for(const [i,t] of x.cannib.entries()){
		const after=y.cannib[i]
		const eaten={...t.eaten}
		for(const [k,ids,kind] of [['heads',heads,'head'],['stems',stems,'stem']]){
			for(const fp of x[k].fp)if(ids.includes(fp.id)&&fp.gt===t.id&&!fp.src.startsWith('dublură')){
				assert(eaten[kind]>0)
				if(!--eaten[kind])delete eaten[kind]
			}
		}
		assert.deepEqual({...t,cat:after.cat,eaten:Object.keys(eaten).length?eaten:null},after)
		if(t.cat!==after.cat){
			assert.equal(t.cat,'mâncat')
			assert.equal(after.cat,'parțial-neexplicat')
			symbols.push({id:t.id,cls:t.cls})
		}
	}
	const previous=old.relations.ownershipConflicts||[]
	const all=r.ownershipConflicts||[]
	assert.deepEqual(all.slice(0,previous.length),previous)
	const records=all.slice(previous.length)
	assert.equal(records.length,changes.length)
	const links=old.relations.links.headStem.filter(t=>stems.includes(t.stemId))
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr-links.length,unverifiable:x.headStem.unverifiable-links.length})
	assert.deepEqual(r.links.headStem,old.relations.links.headStem.filter(t=>!stems.includes(t.stemId)))
	for(const k of ['staves','beams','beamGroups','barlines','symbols'])assert.deepEqual(r[k],old.relations[k])
	assert.deepEqual(r.links.beamStem,old.relations.links.beamStem)
	for(const c of records){
		const {before}=c
		assert.deepEqual(before.head,old.relations.heads.find(h=>h.id===c.head))
		assert.deepEqual(before.stems,old.relations.stems.filter(s=>c.stems.includes(s.id)))
		assert.deepEqual(before.links,links.filter(t=>c.stems.includes(t.stemId)))
		assert(!r.heads.some(h=>h.id===c.head||h.stems.some(i=>c.stems.includes(i))))
		assert(!r.stems.some(s=>c.stems.includes(s.id)||s.heads.includes(c.head)))
		for(const h of before.affected){
			const current=r.heads.find(t=>t.id===h.id)
			assert.deepEqual(current,{...h,stems:h.stems.filter(i=>!c.stems.includes(i)),hypothesis:true,duration:null})
			assert(current.stems.length)
		}
		for(const u of [...r.unexplained,...r.residual]){
			assert(!u.touches?.heads.includes(c.head)&&!u.touches?.stems.some(i=>c.stems.includes(i)))
			assert(!u.stemContacts?.some(t=>c.stems.includes(t.stem)))
		}
		for(const t of r.signals)assert(!t.heads?.includes(c.head)&&!t.stems?.some(i=>c.stems.includes(i)))
	}
	return {released,symbols}
}
module.exports={verify}
