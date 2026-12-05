const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('multiple selected images are saved in sequence and controls are disabled during upload', async () => {
  class Element {
    constructor() { this.events={}; this.dataset={}; this.attributes={}; this.children=[]; this.scrollLeft=0; this.value=''; }
    addEventListener(name,cb) {this.events[name]=cb;}
    setAttribute(name,value) {this.attributes[name]=value;}
    append(...children) {this.children.push(...children);}
    replaceChildren(...children) {this.children=children;}
    contains() {return false;}
    removeAttribute() {}
    getContext() {return {fillRect(){},drawImage(){}};}
    toDataURL() {return 'data:image/jpeg;base64,/9j/2Q==';}
  }
  const elements = {};
  const ids=['message','count','empty','current-image','previous','next','previous-image','next-image','thumbnails','brightness','brightness-value','size','size-value','background','current','url','add-url','files','posterize'];
  for (const id of ids) elements[id]=new Element();
  const toggles={grayscale:new Element(),flip:new Element(),grid:new Element()};
  const document={visibilityState:'visible',getElementById:id=>elements[id],createElement:()=>new Element(),querySelectorAll:()=>[],querySelector:s=>toggles[s.match(/"(.*?)"/)[1]]};
  const saved=[]; let release, releaseCommand, holdCommand=false, failNextGallery=false, selected='a', background='#000000';
  let heldCommand=new Promise(resolve=>{releaseCommand=resolve;});
  const firstBitmap=new Promise(resolve=>{release=resolve;});
  let decodes=0;
  const context={document,console,setInterval(){},createImageBitmap:async()=>{decodes++; if(decodes===1) await firstBitmap; return {width:100,height:100,close(){}};},fetch:async(url,options)=>{
    if(options?.method==='POST') {const body=JSON.parse(options.body); saved.push(body); if (holdCommand) { holdCommand=false; await heldCommand; } if(body.command==='select') selected=body.value; if(body.command==='background') background=body.value; return {ok:true,json:async()=>({brightness:100,size:90,background,selected})};}
    if (failNextGallery) {failNextGallery=false; throw new Error('gallery offline');}
    return {ok:true,json:async()=>({entries:[{id:'a',src:'/a'},{id:'b',src:'/b'},{id:'c',src:'/c'}],selected,state:{brightness:100,size:90,background}})};
  }};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/controls.js'),'utf8'),context);
  const input=elements.files; input.files=[{name:'one.jpg',size:10},{name:'two.png',size:10}];
  const upload=input.events.change({currentTarget:input});
  assert.equal(elements.brightness.disabled,true); assert.equal(elements.size.disabled,true);
  release(); await upload;
  assert.equal(saved.length,2); assert.ok(saved.every(x=>x.command==='upload'));
  assert.equal(elements.message.textContent,'2 of 2 saved.');
  assert.equal(input.disabled,false); assert.equal(elements.brightness.disabled,false); assert.equal(elements.size.disabled,false);
  holdCommand=true;
  const first=context.send('grayscale');
  const second=context.send('posterize',0);
  assert.equal(saved.length,3);
  releaseCommand(); await first; await second;
  assert.deepEqual(saved.slice(2).map(item=>item.command),['grayscale','posterize']);
  heldCommand=new Promise(resolve=>{releaseCommand=resolve;}); holdCommand=true;
  const stepOne=context.send('step',1), stepTwo=context.send('step',1);
  releaseCommand(); await stepOne; await stepTwo;
  assert.deepEqual(saved.slice(4,6).map(item=>item.value),['b','c']);
  const bgOne=context.send('toggle-background'), bgTwo=context.send('toggle-background');
  await bgOne; await bgTwo;
  assert.deepEqual(saved.slice(6,8).map(item=>item.value),['#ffffff','#000000']);
  failNextGallery=true;
  const offlineOne=context.send('step',1), offlineTwo=context.send('step',1);
  await offlineOne; await offlineTwo;
  assert.deepEqual(saved.slice(8,10).map(item=>item.value),['a','b']);
});
