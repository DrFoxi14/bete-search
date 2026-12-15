'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {spans,contacts,embedded,disconnected}=require('./beam-span')

assert.equal(contacts([[1],[1]]),undefined)
assert.equal(contacts([[1,2],[2,1],[1,2]]),undefined)
assert.deepEqual(contacts([[1,2],[1],[2,3]]),[2,1,3])
assert(disconnected([{a:1,b:2},{a:3,b:4}]))
assert(!disconnected([{a:1,b:2},{a:3,b:4},{a:3,b:2}]))

const counts={spans:0,embedded:0}
for(const page of pages){
	const ctx=index(JSON.parse(fs.readFileSync('data/int-results/integral-pair/'+page+'.json')))
	const {r,g,edges}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const detect of [spans,embedded]){
		const cases=detect(ctx,im)
		if(!cases.length)continue
		const reverse=()=>{
			for(const e of g.edges)[e.a,e.b]=[e.b,e.a]
		}
		reverse()
		assert.deepEqual(detect(ctx,im),cases)
		reverse()
		for(const c of cases){
			counts[detect.name]++
			const reject=()=>assert(!detect(ctx,im).some(t=>t.beam===c.beam),page+' '+c.beam)
			const b=r.beams.find(t=>t.id===c.beam)
			for(const i of c.tracks||[c.line]){
				const [e]=edges.get(i)
				const [x,y]=g.nodes[e.a].pixels[0],k=y*im.width+x,ink=im.v[k]
				assert(ink)
				im.v[k]=0
				reject()
				im.v[k]=ink
			}
			if(c.tracks){
				for(const line of c.other){
					const es=edges.get(line)
					const vs=[...new Set(es.flatMap(e=>[e.a,e.b]))]
					const bridges=vs.slice(1).map(v=>({a:vs[0],b:v,lineIds:[line]}))
					edges.set(line,[...es,...bridges])
					reject()
					edges.set(line,es)
				}
			}else{
				assert.equal(new Set(c.vertices).size,c.stems.length)
				const rival={id:-1,lineIds:[c.line],stems:[]}
				r.beams.push(rival)
				reject()
				r.beams.pop()
				const lines=b.lineIds
				b.lineIds=[c.line]
				reject()
				b.lineIds=lines
			}
			assert.deepEqual(detect(ctx,im),cases)
		}
	}
}
assert(counts.spans&&counts.embedded)
console.log('span-test OK',counts)
