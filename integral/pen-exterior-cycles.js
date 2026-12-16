'use strict'
const exterior=require('./pen-exterior-sign')
module.exports={candidates:(input,im)=>exterior.candidates(input,im,true),apply:exterior.apply}
