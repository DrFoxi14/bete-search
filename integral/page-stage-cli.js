'use strict'
// Retain the individual V1 materialisation commands for regression audits.
const fs=require('node:fs')
const {decodeGray}=require('../tools/muscima/png')
const {sequence}=require('./page-sequence')
function run(source,advance){
	const variants=sequence.filter(t=>t.source===source)
	const flags=variants.filter(t=>process.argv.includes('--'+t.name))
	if(flags.length>1)throw Error('Conflicting stage arguments')
	const step=flags[0]||variants[0],previous=sequence[sequence.indexOf(step)-1]
	const root='data/int-results/integral-',dir=root+step.name
	fs.mkdirSync(dir,{recursive:true})
	for(const page of require('../data/muscima-pp/splits.json').waves.v1.pages){
		const base=root+previous.name+'/'+page
		const input=JSON.parse(fs.readFileSync(base+'.json'))
		const im=decodeGray('data/muscima-pp/images/'+page+'.png')
		const sweep=['continuity','pairs'].includes(source)?JSON.parse(fs.readFileSync('data/int-results/'+page+'.json')):undefined
		const changes=advance(input,im,step.name,sweep,proof=>console.log(page,proof))
		fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
		fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
		if(changes)fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
	}
}
module.exports={run}
