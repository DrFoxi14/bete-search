'use strict'
const assert=require('node:assert/strict')
const {envelope,separated}=require('./score-separated')
for(const d of [[1,0],[0,1],[-1,0]]){
	const xy=u=>d.map(t=>t*u)
	const carrier=(id,a,b)=>{
		const [x1,y1]=xy(a),[x2,y2]=xy(b)
		return {id,x1,y1,x2,y2}
	}
	const [x,y]=xy(-6)
	const input={relations:{frame:{d},staves:[],barlines:[],stems:[{...carrier(0,8,7),lineIds:[9]},carrier(1,1,2)],
		beams:[carrier(3,2,7)],signals:[{source:'pen-reversal',stems:[1],prior:{stem:carrier(1,3,4),head:{x,y}}}]},
		res:{lines:[{id:9,points:[xy(10),xy(11)]}]}}
	const part={ids:[0,1,2]}
	const m={vars:[{kind:'stem',ref:0,staff:0,heads:[]},{kind:'beam',ref:3},{kind:'stem',ref:1,staff:0,heads:[4],lo:0,hi:2}],
		open:[{staff:0,ref:0,reason:'unplaced',range:null}],independent:[part]}
	assert.deepEqual(envelope(input,m,part),[-6,11])
	input.relations.stems[0].inkPath={pixels:[xy(-8)]}
	assert.deepEqual(envelope(input,m,part),[-8,11])
	input.res.lines=[]
	assert.equal(envelope(input,m,part),null)
	assert.equal(separated(input,m,{links:[]},[]),null)
	input.res.lines=[{id:9,points:[[NaN,NaN]]}]
	assert.equal(envelope(input,m,part),null)
}
const {aliases}=require('./score-separator-aliases')
const shape={top:2,left:3,w:1,h:2,mask:Uint8Array.of(1,1)}
const a={...shape,id:1,cls:'measureSeparator',in:[],out:[3,5]}
const b={...shape,id:2,cls:'measureSeparator',in:[],out:[4,5]}
const c={...shape,id:3,cls:'barline',in:[1],out:[]}
const e={...shape,id:4,cls:'barline',in:[2],out:[]}
const index=new Map([[3,c],[4,e],[5,{cls:'staff'}],[6,{cls:'staff'}]])
assert.deepEqual(aliases([a,b],index).unique,[a])
assert.equal(aliases([a,{...b,out:[4,6]}],index).unique.length,2)
assert.equal(aliases([a,{...b,data:{role:'repeat'}}],index).unique.length,2)
e.mask=Uint8Array.of(1,0)
assert.equal(aliases([a,b],index).unique.length,2)
