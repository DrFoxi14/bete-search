'use strict'
const {fixedGroups}=require('./sweep-groups')
const assert=require('node:assert/strict')
const row=(x,y,n)=>[x,...Array.from({length:n},()=>[y,y]).flat()]
const broad=y=>row(0,y,3)
const narrow=y=>[row(0,y,1),row(2,y,1)]
const partial=[broad(0),...narrow(1),broad(2),...narrow(3),broad(4),...narrow(5),broad(6)]
const fixed=fixedGroups(partial)
assert.equal(fixed.size,8)
for(const [i,l] of partial.entries())assert.equal(fixed.get(l),i===4||i===5?undefined:Math.floor(i/5))
const split=[0,1,2,3,4].flatMap(narrow)
assert.equal(fixedGroups(split).size,0)
assert.equal(fixedGroups([[0,1,1,3,3],[0,2,2,2,2],broad(4),broad(5),broad(6)]).size,0)
console.log('sweep-groups OK')
