'use strict'
// Compare every new contact against the path confined to the two
// reference masks. A longer path through other ink is not a joint.
const assert=require('assert/strict')
const root='../data/int-results/'
const {prior,name}=require('./beam-stages').select('flag-loop-pair')
const read=stage=>require(root+'beam-mask-connectivity-'+stage+'.json').rows
const old=read(prior),next=read(name)
const {report}=require(root+name+'.json')
const expected=new Map()
for(const {page,ink,stem:owner,stems,detached=[]} of report){
	if(name==='row-spur-hooks'){
		assert.equal(ink.length,1)
		expected.set([page,ink[0].ref,owner].join(),false)
		continue
	}
	if(name==='mass-shaft-path'){
		assert.equal(ink.length,1)
		assert.equal(stems.length,2)
		for(const stem of stems)expected.set([page,ink[0].ref,stem].join(),false)
		continue
	}
	const [shared,arm]=ink
	for(const stem of stems)expected.set([page,shared.ref,stem].join(),detached.includes(stem))
	expected.set([page,arm.ref,stems[0]].join(),false)
}
assert.equal(expected.size,report.length*(name==='row-spur-hooks'?1:name==='mass-shaft-path'?2:3))
assert.equal(next.length,old.length)
let joint=0,open=0
for(const [i,t] of next.entries()){
	const key=[t.page,t.beam,t.stem].join()
	if(!expected.has(key)){
		assert.deepEqual(t,old[i])
		continue
	}
	const gap=expected.get(key)
	assert.equal(t.localPath,gap?'disconnected':'connected')
	assert.deepEqual(old[i],{...t,missing:true,linkFound:false})
	assert(t.linkFound&&!t.missing)
	expected.delete(key)
	if(gap)open++
	else joint++
}
assert.equal(expected.size,0)
console.log({joint,open})
