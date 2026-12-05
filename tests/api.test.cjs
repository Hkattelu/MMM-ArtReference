const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Module = require("node:module");

test("control endpoint rejects cross-origin requests and accepts same-origin commands", t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "art-api-test-"));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const routes = new Map(), original = Module._load;
  let helper;
  try {
    Module._load = function(name, ...args) {
      if (name === "node_helper") return {create(value) { return value; }};
      if (name === "express") return {json() { return (req, res, next) => next(); }};
      if (name === "node:os") return {homedir: () => dir};
      return original.call(this,name,...args);
    };
    delete require.cache[require.resolve("../node_helper")];
    helper = require("../node_helper");
  } finally { Module._load = original; }
  const messages = [];
  helper.expressApp = {get(path, ...handlers) {routes.set("GET " + path, handlers);}, post(path, ...handlers) {routes.set("POST " + path, handlers);}};
  helper.sendSocketNotification = (...args) => messages.push(args);
  helper.start();
  const run = (origin, value, header = "1") => {
    const req = {protocol:"http", body:value, get(name) {return {origin, host:"mirror.local:8080", "x-art-reference":header}[name];}};
    const result = {statusCode:200, set() {}, status(code) {this.statusCode=code; return this;}, sendStatus(code) {this.statusCode=code;}, json(body) {this.body=body;}};
    const handlers = routes.get("POST /art-reference/command"); let i=0;
    const next = () => handlers[i++](req,result,next); next(); return result;
  };
  assert.equal(run("https://attacker.example", {command:"show"}).statusCode,403);
  assert.equal(run(undefined, {command:"show"}).statusCode,403);
  assert.equal(run("http://mirror.local:8080", {command:"show"}, "").statusCode,403);
  assert.equal(messages.length,0);
  const result = run("http://mirror.local:8080", {command:"url", value:"https://example.com/a.jpg"});
  assert.equal(result.statusCode,200);
  assert.equal(result.body.active,true);
  assert.equal(messages[0][0],"ART_STATE");
  assert.equal(messages[0][1].src,"https://example.com/a.jpg");
  assert.equal(run("http://mirror.local:8080", {command:"select", value:"missing"}).statusCode,400);
});
