'use strict'
const incidence=process.argv.includes('--pen-incidence')
const root='data/int-results/'
const source=root+'integral-'+(incidence?'pen-incidence':'ledger-fragments')
const dir=root+(incidence?'score-pen-incidence/':'score-system/')
module.exports={source,dir}
