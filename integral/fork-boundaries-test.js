'use strict'
const assert=require('node:assert/strict')
const {trunk}=require('./fork-boundaries')
function check(pairs,expected,extra=[]){
	for(const reverse of [false,true]){
		const edges=pairs.concat(extra).map(([a,b],id)=>reverse?{id,a:b,b:a}:{id,a,b})
		const incident=[]
		for(const e of edges)for(const v of [e.a,e.b])(incident[v]??=[]).push(e)
		const es=edges.slice(0,pairs.length)
		if(reverse)es.reverse()
		assert.deepEqual(trunk(es,incident),expected)
	}
}
const route=[[0,1],[1,2],[2,3]]
check(route,{path:[0,1,2,3],loops:[],forks:[]})
check([...route,[1,1]],{path:[0,1,2,3],loops:[3],forks:[]})
check([...route,[2,4]],{path:[0,1,2],loops:[],forks:[2,3]})
check([...route,[2,4]],undefined,[[4,5]])
check([...route,[4,4]],undefined)
check([...route,[3,0]],undefined)
check([...route,[1,4],[4,2]],undefined)
check([...route,[0,4],[0,5]],{path:[0,1,2,3],loops:[],forks:[3,4]})
console.log('fork-boundaries: 16 graph checks')
