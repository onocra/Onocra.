import assert from "node:assert/strict";
import { readState, stepUrl, toQuery } from "../src/lib/reviewFlow.ts";
const gallery = readState("?from=gallery&model=iphone17-pro&region=UK&storageGB=256&priceCondition=refurbished&lang=de");
const route = {...gallery, mode:"match", journey:"buy", intent:"buying", purchase:"upgrade"};
const profile = {...readState(stepUrl("who",route).split("?")[1]), who:"adult"};
const priorities = {...readState(stepUrl("priorities",profile).split("?")[1]), prio:["camera","battery"]};
const models = {...readState(stepUrl("models",priorities).split("?")[1]), compare:["iphone16-pro","iphone15-pro"]};
const v = readState(stepUrl("verdict",models).split("?")[1]);
for (const k of ["from","model","region","storageGB","priceCondition","lang","purchase","journey","who"]) assert.equal(v[k],models[k],k);
assert.deepEqual(v.prio,["camera","battery"]);
assert.deepEqual(v.compare,["iphone16-pro","iphone15-pro"]);
assert.equal(v.storageGB,256);
assert.equal(readState("?storageGB=-1&from=external").storageGB,undefined);
assert.equal(readState("?storageGB=Infinity").storageGB,undefined);
assert.equal(readState("?storageGB=0").storageGB,undefined);
assert.equal(readState("?storageGB=123456").storageGB,undefined);
assert.equal(readState("?from=external").from,undefined);
assert.equal(toQuery({...v,model:"",compare:[]}).includes("storageGB"),false);
assert.equal(toQuery({...v,model:"",compare:[]}).includes("from=gallery"),false);

// CP-B10-B: Explicit regional condition must survive navigation.
for (const region of ["US", "UK", "DE"]) {
  for (const phoneCondition of ["new", "refurbished", "pending"]) {
    const input = {
      ...v,
      region,
      phoneCondition,
      storageGB: 256,
    };

    const result = readState(toQuery(input));

    assert.equal(result.phoneCondition, phoneCondition);
    assert.equal(result.region, region);
    assert.equal(result.storageGB, 256);
    assert.equal(result.model, input.model);
    assert.deepEqual(result.prio, input.prio);
    assert.deepEqual(result.compare, input.compare);
  }
}

assert.equal(
  readState("?phoneCondition=invalid").phoneCondition,
  undefined
);

assert.equal(
  toQuery({...v, model: "", phoneCondition: "pending"})
    .includes("phoneCondition"),
  false
);
