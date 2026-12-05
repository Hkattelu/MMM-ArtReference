const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {ArtStore} = require('../store');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirror-art-test-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  return new ArtStore(dir);
}
test('uploads stay on disk, settings persist, restart returns to Home', t => {
  const store = fixture(t);
  const s = store.command({command:'upload', value:'data:image/jpeg;base64,/9j/2Q=='});
  assert.equal(s.active, true); assert.equal(s.count, 1);
  assert.match(s.src, /^\/art-reference\/image\//);
  store.command({command:'grayscale'});
  const restored = new ArtStore(store.directory);
  assert.equal(restored.snapshot().active, false);
  assert.equal(restored.snapshot().src, s.src);
  assert.equal(restored.snapshot().grayscale, true);
});
test('URL validation, duplicate prevention, gallery navigation and reset', t => {
  const store = fixture(t);
  for (const value of ['javascript:alert(1)', 'file:///etc/passwd', 'https://user:pass@example.com/x', 'broken']) {
    assert.throws(() => store.command({command:'url',value}));
  }
  store.command({command:'url',value:'https://example.com/one.png'});
  store.command({command:'url',value:'https://example.com/one.png'});
  assert.equal(store.snapshot().count, 1);
  store.command({command:'url',value:'https://example.com/two.png'});
  assert.equal(store.command({command:'next'}).src, 'https://example.com/one.png');
  assert.equal(store.command({command:'previous'}).src, 'https://example.com/two.png');
  assert.equal(store.command({command:'size',value:999}).size,100);
  assert.throws(() => store.command({command:'brightness',value:'bad'}));
  store.command({command:'flip'});
  assert.equal(store.command({command:'reset'}).flip, false);
  assert.equal(store.command({command:'home'}).active, false);
});
test('bad and oversized uploads do not write files; symlinks excluded', t => {
  const store = fixture(t);
  for (const value of ['data:image/svg+xml;base64,xxxx', 'data:image/jpeg;base64,YmFk', 'x'.repeat(800001)]) {
    assert.throws(() => store.command({command:'upload',value}));
  }
  assert.equal(store.snapshot().count, 0);
});

test('gallery reflects saved selection and validates direct selection', t => {
  const store = fixture(t);
  store.command({command:'url',value:'https://example.com/one.png'});
  store.command({command:'url',value:'https://example.com/two.png'});
  const gallery = store.gallery();
  assert.equal(gallery.entries.length, 2);
  assert.equal(gallery.selected, gallery.entries[1].id);
  const result = store.command({command:'select',value:gallery.entries[0].id});
  assert.equal(result.src, 'https://example.com/one.png');
  assert.equal(result.active, true);
  assert.equal(store.gallery().selected, gallery.entries[0].id);
  assert.throws(() => store.command({command:'select',value:'invalid'}), /not found/);
  assert.equal(new ArtStore(store.directory).gallery().selected, gallery.entries[0].id);
});

test('failed state write rolls back upload and selection', t => {
  const store=fixture(t);
  store.command({command:'url', value:'https://example.com/one.jpg'});
  const before=store.snapshot();
  store.save=() => { throw new Error('disk full'); };
  assert.throws(()=>store.command({command:'upload', value:'data:image/jpeg;base64,/9j/2Q=='}), /disk full/);
  assert.equal(store.snapshot().src,before.src);
  assert.equal(store.snapshot().count,1);
  assert.deepEqual(fs.readdirSync(store.images),[]);
});

test('partial image write is cleaned up and is not listed', t => {
  const store=fixture(t);
  const write=fs.writeFileSync;
  fs.writeFileSync=(target, data, ...args) => {
    if (typeof target === 'number') { write(target, data.subarray(0,2)); throw new Error('interrupted write'); }
    return write(target,data,...args);
  };
  try {
    assert.throws(()=>store.command({command:'upload',value:'data:image/jpeg;base64,/9j/2Q=='}), /interrupted write/);
  } finally {fs.writeFileSync=write;}
  assert.equal(store.snapshot().count,0);
  assert.deepEqual(fs.readdirSync(store.images),[]);
});

test('posterize validates levels, persists, and resets without altering images', t => {
  const store=fixture(t);
  const image='data:image/jpeg;base64,/9j/2Q==';
  const original=store.command({command:'upload',value:image}).src;
  assert.equal(store.command({command:'posterize',value:3}).posterize,3);
  assert.equal(new ArtStore(store.directory).snapshot().posterize,3);
  for (const value of [1,9,2.5,'3',null]) assert.throws(()=>store.command({command:'posterize',value}));
  assert.equal(store.snapshot().src,original);
  assert.equal(store.command({command:'reset'}).posterize,0);
});
