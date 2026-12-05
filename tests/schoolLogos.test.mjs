import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {schoolLogos,schoolLogoFor} from '../src/schoolLogos.js'

test('Ten transport schools use official local assets; old abbreviations resolve without matching unrelated campuses',async()=>{
  assert.equal(schoolLogos.length,10)
  for(const logo of schoolLogos){
    assert.equal(schoolLogoFor(logo.name),logo)
    for(const alias of logo.aliases) assert.equal(schoolLogoFor(' '+alias.toUpperCase()+' '),logo)
    const data=await readFile(new URL('../public'+logo.src,import.meta.url))
    if(logo.src.endsWith('.svg')) {assert.match(data.toString(),/<svg\b/);assert.doesNotMatch(data.toString(),/<script|<foreignObject|javascript:/i)}
    else assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  }
  assert.equal(schoolLogoFor('Cactus Ranch Elementary').id,'cactus-ranch')
  assert.equal(schoolLogoFor('Great Oak').id,'great-oaks')
  assert.equal(schoolLogoFor('Basis (Cedar Park Campus)').id,'basis-cedar-park')
  assert.equal(schoolLogoFor('BASIS Austin'),null)
  assert.equal(schoolLogoFor('Challenger Round Rock'),null)
  assert.equal(schoolLogoFor('Other Elementary School'),null)
})
