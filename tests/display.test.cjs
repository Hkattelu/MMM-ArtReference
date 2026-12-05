const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
test('a pending image cannot replace a newly reselected image', () => {
  let module, images=[];
  class Element { constructor(){this.style={};this.hidden=false;this.attributes={};} append(){} removeAttribute(){} setAttribute(k,v){this.attributes[k]=v;} }
  class Candidate { constructor(){images.push(this);this.naturalWidth=100;this.naturalHeight=100;} }
  const context={Module:{register(name,def){module=def;}},document:{createElement:()=>new Element(),createElementNS:()=>new Element()},window:{innerWidth:100,innerHeight:100},Image:Candidate};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../MMM-ArtReference.js'),'utf8'),context);
  module.start(); module.getDom(); module.ready=true;
  const state = src => ({active:true,src,background:'#000000',brightness:100,size:90,grayscale:false,flip:false,grid:false});
  module.socketNotificationReceived('ART_STATE', state('/a.jpg'));
  images[0].onload(); assert.equal(module.img.src,'/a.jpg');
  module.socketNotificationReceived('ART_STATE', state('/b.jpg'));
  module.socketNotificationReceived('ART_STATE', state('/a.jpg'));
  images[1].onload(); assert.equal(module.img.src,'/a.jpg');
  module.socketNotificationReceived('ART_STATE', state('/bad.jpg'));
  images[2].onerror(); assert.equal(module.message.hidden,false);
  module.socketNotificationReceived('ART_STATE', state('/a.jpg'));
  assert.equal(module.message.hidden,true); assert.equal(module.picture.hidden,false);
});

test('posterize builds discrete levels and combines with grayscale', () => {
  let module;
  class Element { constructor(){this.style={};this.attributes={};} append(){} removeAttribute(){} setAttribute(k,v){this.attributes[k]=v;} }
  const context={Module:{register(name,def){module=def;}},document:{createElement:()=>new Element(),createElementNS:()=>new Element()},window:{innerWidth:100,innerHeight:100},Image:class{}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../MMM-ArtReference.js'),'utf8'),context);
  module.start(); module.getDom(); module.ready=true;
  module.socketNotificationReceived('ART_STATE',{active:true,src:null,background:'#000000',brightness:100,size:90,grayscale:true,flip:false,grid:false,posterize:3});
  assert.equal(module.img.style.filter,'grayscale(1) url(#art-reference-posterize)');
  assert.equal(module.posterizeChannels[0].attributes.tableValues,'0.000000 0.500000 1.000000');
  module.socketNotificationReceived('ART_STATE',{active:true,src:null,background:'#000000',brightness:100,size:90,grayscale:false,flip:false,grid:false,posterize:0});
  assert.equal(module.img.style.filter,'none');
});
