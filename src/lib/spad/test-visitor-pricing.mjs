import assert from 'node:assert/strict';
import fs from 'node:fs';
import {visitorContext,indicativePrice,pricingContext} from './visitorPricing.mjs';
const records=JSON.parse(fs.readFileSync(new URL('../../data/phones/gc07IndicativePricing.json',import.meta.url)));
const c=visitorContext('journey=buy&purchase=upgrade&who=senior&region=DE&prio=price,battery,storage&budget=900&resale=200&storageGB=256');
assert.equal(c.journey,'upgrade');assert.equal(c.profile,'elder');assert.deepEqual(c.areaPriorities,['battery','performance']);assert.deepEqual(c.unmappedPriorities,['price']);assert.equal(c.storageGB,256);
assert.equal(visitorContext('journey=explore&explorer=creator&budget=500&resale=100').budget,null);assert.equal(visitorContext('journey=buy&purchase=new&resale=100').resale,null);assert.equal(visitorContext('journey=buy').journey,null);assert.equal(visitorContext('region=XX').market,null);assert.equal(visitorContext('who=constructor&journey=buy').profile,null);
let valid=0;for(const r of records){const p=indicativePrice(records,{id:r.modelId,brand:r.brand},r.region);if(p){valid++;assert.equal(p.scoreApproved,false);assert.equal(p.median,r.median);}}
const de=records.filter(r=>r.region==='DE'&&indicativePrice(records,{id:r.modelId,brand:r.brand},'DE'));const [a,b]=de.map(r=>({id:r.modelId,brand:r.brand}));const result=pricingContext(records,a,b,c);assert.equal(result.comparable,false);assert.equal(result.cost,result.proposed.median-200);assert.equal(indicativePrice([...records,records[0]],{id:records[0].modelId,brand:records[0].brand},records[0].region),null);
console.log(`PASS: visitor handover, optional budget/resale, market isolation, ${valid}/${records.length} indicative ranges, duplicate hold and VM approval isolation`);
