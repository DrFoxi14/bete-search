'use strict'
const fs=require('node:fs')
const {isDeepStrictEqual:same}=require('node:util')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {processPage}=require('./page-engine')
const {fromInk}=require('./page-ink')
const direct=process.argv.includes('--png')
const trace=process.argv.includes('--trace')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
function check(a,b,path){
	if(same(a,b))return
	if(a&&b&&typeof a==='object'&&typeof b==='object'){
		for(const k of new Set([...Object.keys(a),...Object.keys(b)]))check(a[k],b[k],path+'.'+k)
	}
	throw Error(path+' '+String(a).slice(0,100)+' vs '+String(b).slice(0,100))
}
function reference(k,page){
	const g=k==='D5'?JSON.parse(fs.readFileSync('data/muscima-pp/out/D5/'+page+'.json')):read('integral-'+k+'/'+page)
	if(direct){
		delete g.res.stats.msDetect
		delete g.res.stats.msGroup
		delete g.relations.stats.ms
	}
	return g
}
const shard=process.argv.find(t=>t.startsWith('--shard='))
const [part,total]=shard?shard.slice(8).split('/').map(Number):[1,1]
if(!Number.isInteger(part)||!Number.isInteger(total)||part<1||part>total||total>pages.length)throw Error('Invalid shard')
for(const [i,page] of pages.entries()){
	if(i%total!==part-1)continue
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	let count=0
	const original=im.v.slice()
	const input=direct?fromInk(im,(k,g)=>{
		if(k!=='D5')count++
		if(trace||k==='D5'||k==='ledger-fragments')check(JSON.parse(JSON.stringify(g)),reference(k,page),page+'/'+k)
	},page):reference('ledger-fragments',page)
	const out=processPage(input,im,(k,g)=>{
		count++
		if(trace||k==='row-pair'||k==='row-loop')check(g,reference('pen-'+k,page),page+'/'+k)
	})
	check(im.v,original,page+'/ink')
	check(out.graph,reference('pen-row-contact',page),page)
	const base='score-pen-row-contact/'
	const saved=read(base+page+".review")
	check(out.review,saved,page+"/review")
	const contacts=reference('chord-contacts',page)
	check(out.paperRow,require('./paper-row').review(contacts,im,saved.contactPosition),page+'/paper-row')
	check(out.coreRow,require('./core-row').review(contacts,im,saved.contactPosition,out.paperRow),page+'/core-row')
	check(out.spaceCut,require('./space-cut').review(contacts,im,saved.contactPosition,out.paperRow,out.coreRow),page+'/space-cut')
	check(out.whiteBand,require('./white-band').review(contacts,im,saved.contactPosition,out.paperRow,out.coreRow,out.spaceCut),page+'/white-band')
	check(out.outerRow,require('./outer-row').review(contacts,im,saved.contactPosition,
		[out.paperRow,out.coreRow,out.spaceCut,out.whiteBand]),page+'/outer-row')
	check(out.staffSteps,require('./score-staff-steps').review(contacts.relations,saved.contactPosition,
		[out.paperRow,out.coreRow,out.spaceCut,out.whiteBand,out.outerRow],read(base+page+'.fill'),
		saved.separated?.model||read(base+page+'.systemBars').model),page+'/staff-steps')
	for(const [k,v] of Object.entries(out.score)){
		const name=k==='coexist'?'coexist/'+page:page+(k==='strict'?'':'.'+k)
		check(v,read(base+name),page+'/'+k)
	}
	console.log(page,count,Object.keys(out.score).length)
}
