'use strict'
const fs=require('node:fs')
const {isDeepStrictEqual:same}=require('node:util')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {processPage}=require('./page-engine')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
function check(a,b,path){
	if(same(a,b))return
	if(a&&b&&typeof a==='object'&&typeof b==='object'){
		for(const k of new Set([...Object.keys(a),...Object.keys(b)]))check(a[k],b[k],path+'.'+k)
	}
	throw Error(path+' '+String(a).slice(0,100)+' vs '+String(b).slice(0,100))
}
for(const page of pages){
	const input=read('integral-ledger-fragments/'+page)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	let count=0
	const out=processPage(input,im,(k,g)=>{
		count++
		if(process.argv.includes('--trace'))check(g,read('integral-pen-'+k+'/'+page),page+'/'+k)
	})
	check(out.graph,read('integral-pen-flag-shared-end/'+page),page)
	const base='score-pen-flag-shared-end/'
	for(const [k,v] of Object.entries(out.score)){
		const name=k==='coexist'?'coexist/'+page:page+(k==='strict'?'':'.'+k)
		check(v,read(base+name),page+'/'+k)
	}
	console.log(page,count,Object.keys(out.score).length)
}
