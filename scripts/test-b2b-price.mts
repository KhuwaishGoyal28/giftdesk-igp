import assert from 'node:assert/strict'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { b2bUnitPrice } from '../src/lib/products/b2b-price.ts'

assert.equal(b2bUnitPrice({ price: 749, b2b_price: 520 }), 520, 'B2B price wins')
assert.equal(b2bUnitPrice({ price: 749, b2b_price: null }), 749, 'falls back to the selling price')
assert.equal(b2bUnitPrice({ price: '749', b2b_price: '0' }), 749, 'zero B2B price is not a price')
assert.equal(b2bUnitPrice(null), 0)
console.log('b2b price tests: all assertions passed')
