'use strict'
const assert=require('node:assert/strict')
const {route}=require('./ink-row-route')
const {timing}=require('./score-empty-rest')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=([u,v])=>d.map((x,i)=>5+x*u+n[i]*v)
	const index=([x,y])=>x+y*11
	const im={width:11,height:11,v:new Uint8Array(121)}
	const U=5*(d[0]+d[1]),V=5*(n[0]+n[1])
	const bounds={lo:U-5,hi:U+5,top:{a:V-3,b:0},bottom:{a:V+3,b:0}}
	const ports=[[-4,0],[4,0]].map(xy),points=[[0,1],[0,2]].map(xy)
	for(let i=-4;i<=4;i++)im.v[index(xy([i,0]))]=1
	for(const p of points)im.v[index(p)]=1
	const before=im.v.slice()
	const q=route(im,frame,bounds,points,ports)
	assert.deepEqual(q.ends,ports.map(index))
	assert.deepEqual(im.v,before)
	assert.equal(route(im,frame,bounds,points,ports.slice(1)),null)
	assert.equal(route(im,frame,bounds,[...points,xy([2,2])],ports),null)
	for(const u of [-2,2]){
		im.v[index(xy([u,0]))]=0
		assert.equal(route(im,frame,bounds,points,ports),null)
		im.v.set(before)
	}
}
const slot={staff:1,bars:[0,1]}
const peer=(staff,...times)=>({...slot,staff,options:times.map(ticks=>({ticks}))})
const pair={lines:[peer(2,'12','16'),peer(3,'16','12')],solutions:[{picks:[0,0]},{picks:[1,1]}]}
const targets=(sides,groups=[])=>timing(slot,{sides},groups).targets
assert.equal(targets([peer(1,'12'),{...peer(2,'12'),bars:[0,2]}]),null)
assert.deepEqual(targets([peer(4,'12','16')],[pair]),[])
pair.solutions.push({picks:[0,1]})
assert.deepEqual(targets([peer(4,'12','16')],[pair]),['12'])
assert.deepEqual(targets([peer(4,'16')],[pair]),[])
assert.equal(targets([peer(4,null)]),null)
assert.deepEqual(targets([peer(4,'9007199254740993'),peer(5,'9007199254740992')]),[])
