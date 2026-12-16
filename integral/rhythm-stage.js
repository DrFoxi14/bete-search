'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {closure}=require('./bridge-closure')
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {projection}=require('./rhythm-graph')
const {source,suffix}=require('./rhythm-input')
const dir='data/int-results/integral-rhythm'+suffix
fs.mkdirSync(dir,{recursive:true})
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
for(const page of pages){
	const base=read('data/muscima-pp/out/D5/'+page+'.json')
	const current=read(source+'/'+page+'.json')
	const ctx=index(current),closures=new Map()
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const signal of current.relations.signals){
		const proof=closure(ctx,im,signal)
		if(proof)closures.set(signal,proof)
	}
	const result=projection(base.relations,current.relations,closures)
	const output=['-exterior-beams','-exterior-arms','-row-beam-hooks','-gap-fork','-gap-mass','-gap-row','-gap-interval','-gap-chord','-flag-row-cycle','-flag-conflicts'].includes(suffix)?require('./exterior-readings').exteriorReadings(ctx,im,result):result
	if(suffix==='-flag-conflicts')output.beamDomains=require("./beam-domains").domains(ctx.r,output.groups)
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(output,null,'\t'))
}
