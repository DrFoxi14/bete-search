'use strict'
const fs=require('node:fs')
const read=p=>JSON.parse(fs.readFileSync('data/int-results/'+p+'.json','utf8'))
// New beam variables renumber the events. Compare by musical identity.
function voices(stage,page){
	const path='score-'+stage+'/'+page
	const score=read(path+'.voices'),model=read(path+'.fill')
	const name=i=>[model.vars[i].kind,model.vars[i].ref]
	for(const side of score.sides){
		side.events=side.events.map(name)
		for(const opt of side.options){
			opt.voices=opt.voices.map(voice=>voice.map(name))
			opt.picks=opt.picks.map((k,j)=>model.vars[side.ids[j]].choices[k])
		}
		side.ids=side.ids.map(name)
	}
	return score
}
module.exports={voices}
