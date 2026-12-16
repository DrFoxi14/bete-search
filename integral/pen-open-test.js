'use strict'
const assert=require('node:assert/strict')
const {examine,sameContacts}=require('./pen-open')
assert(sameContacts([1,2],[2,1]))
assert(!sameContacts([1,2],[1,2,3]))
assert(!sameContacts([1,2],[2,3]))
const path=[{a:0,b:1},{a:1,b:2}],fork=[...path,{a:1,b:3}]
for(const reverse of [false,true]){
	const edges=es=>reverse?es.map(({a,b})=>({a:b,b:a})).reverse():es
	assert.deepEqual(examine(edges(path),[0,2],[0],true).reasons,[])
	assert.deepEqual(examine(edges(fork),[0,2],[0,2],true).reasons,[])
	assert.deepEqual(examine(edges(fork),[0,2],[0],true).reasons,['circular-branch'])
	assert.deepEqual(examine(edges(path),[0,0],[0,2]).reasons,['shared-terminal'])
	assert.deepEqual(examine(edges(fork),[0,4],[0,4]).reasons,['incomplete-branched-carrier'])
}
