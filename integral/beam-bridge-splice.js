'use strict'
const {splices}=require('./beam-splice')
module.exports={rejoin:(ctx,im)=>splices(ctx,im,true)}
