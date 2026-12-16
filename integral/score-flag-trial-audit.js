'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {source,dir}=require('./score-source')
const read=k=>JSON.parse(fs.readFileSync(dir+k+'.json'))
const base=read('system-bars-local-audit'),trial=read('flag-trial-local-audit')
const stage=require('node:path').basename(source).slice('integral-'.length)
const previous=stage==='pen-flat-ports'?null:require('./pen-flag-stages').pair(stage)[0]
const earlier=previous&&JSON.parse(fs.readFileSync('data/int-results/score-'+previous+'/flag-trial-local-audit.json'))
const key=t=>[t.page,t.staff,...t.bars].join('/')
let owners=0
assert.equal(pages.length,15)
for(const page of pages){
	const branch=read(page+'.systemBars').flagTrial
	if(!branch)continue
	const tr={flagLinks:[]}
	evalPage(page,source,tr,{useInkPaths:true})
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const retired=read(page+'.retired'),evidence=read(page+'.evidence')
	for(const {owner,alternative,flags} of branch.assumptions){
		const links=tr.flagLinks.filter(t=>t[0]===owner)
		assert.equal(links.length,1)
		const [,flag,level]=links[0]
		assert.equal(level,flags)
		const stem=new Map(tr.stems).get(owner)
		const event=evidence.find(q=>q.stem===owner)
		assert(event.heads.some(i=>{
			const n=byId.get(new Map(tr.heads).get(i))
			return n&&n.out.includes(flag)&&n.out.includes(stem)
		}))
		assert(retired.some(q=>q.flagOwner===owner&&q.event.stem===alternative.ref))
		owners++
	}
}
for(const k of ['local','parallel','uniform']){
	const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
	const prior=hits(base),now=hits(trial)
	for(const id of prior)assert(now.has(id),id)
	console.log(k,[...now].filter(t=>!prior.has(t)))
	if(earlier){
		const before=hits(earlier)
		for(const id of before)assert(now.has(id),id)
		console.log(previous,k,[...now].filter(t=>!before.has(t)))
	}
}
console.log({owners,additional:trial.reports.filter(t=>!base.reports.some(b=>key(t)===key(b))).map(t=>[key(t),t.local])})
