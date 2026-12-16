'use strict'
// Reference-only diagnostic. A common component may run through a staff
// or other symbols and cannot by itself establish beam ownership.
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {suffix}=require('./rhythm-input')
const root='data/int-results/'
const {reference}=JSON.parse(fs.readFileSync(root+'rhythm-census'+suffix+'.json'))
function neighbors({width:w,height:h},k,visit){
	const x=k%w,y=Math.floor(k/w)
	for(let i=Math.max(0,x-1);i<=Math.min(w-1,x+1);i++)
		for(let j=Math.max(0,y-1);j<=Math.min(h-1,y+1);j++)if(i+j*w!==k)visit(i+j*w)
}
function pixels(im,n){
	const out=[]
	for(let y=n.top;y<n.top+n.h;y++)for(let x=n.left;x<n.left+n.w;x++){
		const k=x+y*im.width
		if(maskAt(n,x,y)&&im.v[k])out.push(k)
	}
	return out
}
function components(im){
	const ids=new Uint32Array(im.v.length),queue=new Uint32Array(ids.length)
	let id=0
	return k=>{
		if(ids[k])return ids[k]
		ids[k]=++id
		queue[0]=k
		let end=1
		for(let i=0;i<end;i++)neighbors(im,queue[i],j=>{
			if(!ids[j]&&im.v[j]){
				ids[j]=id
				queue[end++]=j
			}
		})
		return id
	}
}
function contact(im,component,a,b){
	const sites=new Set(b)
	if(!a.length||!b.length)return 'empty'
	if(a.some(k=>sites.has(k)))return 'overlap'
	let adjacent=false
	for(const k of a)neighbors(im,k,j=>{if(sites.has(j))adjacent=true})
	if(adjacent)return 'adjacent'
	const labels=new Set(b.map(component))
	return a.some(k=>labels.has(component(k)))?'connected':'apart'
}
const {records}=JSON.parse(fs.readFileSync(root+suffix.slice(1)+'-contacts.json'))
const local=new Map(records.map(t=>[t.page+'/'+t.key,t]))
const rows=[],totals={},links={}
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),label=components(im)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const seen=new Set()
	for(const c of reference.filter(c=>c.page===page))for(const id of c.beams){
		assert(!seen.has(id))
		seen.add(id)
		const n=byId.get(id),a=pixels(im,n)
		const stems=new Set(n.in.map(i=>byId.get(i)).filter(h=>h.cls.startsWith('notehead')).flatMap(h=>h.out.filter(i=>byId.get(i).cls==='stem')))
		for(const stem of stems){
			const kind=contact(im,label,a,pixels(im,byId.get(stem)))
			const missing=c.absent.beams.includes(id),partial=stems.size===1
			const key=[partial?'single':'shared',missing?'missing':'found',kind].join('/')
			totals[key]=(totals[key]||0)+1
			const k=page+'/'+stem+':'+id,t=local.get(k)
			assert(t&&local.delete(k))
			assert.equal(t.kind,['connected','apart'].includes(kind)?'separate':kind)
			const bucket=links[kind]??={found:0,missing:0}
			bucket[t.found?'found':'missing']++
			rows.push({page,beam:id,stem,partial,missing,kind,linkFound:t.found,localPath:t.path})
		}
	}
}
assert.equal(local.size,0)
fs.writeFileSync(root+'beam-mask-connectivity'+suffix+'.json',JSON.stringify({totals,links,rows},null,'\t'))
console.log(totals,links)
