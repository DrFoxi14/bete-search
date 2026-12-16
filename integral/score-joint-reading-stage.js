'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {across}=require('./score-bar-branch')
const {dir,source}=require('./score-source')
const {joint}=require('./score-joint-reading')
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(dir+page+'.'+k+'.json'))
	const args=[read('fill'),read('voices'),read('ordered')]
	const branch=process.argv.includes('--pen-quarter-fork')
	const omit=branch?across(JSON.parse(fs.readFileSync(source+'/'+page+'.json')).relations):[]
	if(branch)fs.writeFileSync(dir+page+'.across.json',JSON.stringify(joint(...args)))
	const result=joint(...args,omit)
	fs.writeFileSync(dir+page+'.joint.json',JSON.stringify(result))
}
