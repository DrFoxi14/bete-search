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
for(const {page,ink,stems,detached=[]} of report){
	const [shared,arm]=ink
	for(const stem of stems)expected.set([page,shared.ref,stem].join(),detached.includes(stem))
	expected.set([page,arm.ref,stems[0]].join(),false)
}
assert.equal(expected.size,report.length*3)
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
