"use strict";
const $ = id => document.getElementById(id);
let entries = [], selected = null, currentState = {}, busy = false, galleryGeneration = 0;
const commandQueue = [];
const notice = text => { $("message").textContent = text; };
async function command(command, value) {
  galleryGeneration++;
  const response = await fetch("/art-reference/command", {method:"POST", headers:{"Content-Type":"application/json", "X-Art-Reference":"1"}, body:JSON.stringify({command,value})});
  if (!response.ok) { let data; try { data = await response.json(); } catch { /* Use the generic message when the response is not JSON. */ } throw new Error(data?.error || "Could not contact the mirror."); }
  currentState = await response.json();
  if (command === "select") selected = currentState.selected;
  try { await refresh(); } catch { notice("Saved, but the reference list could not refresh."); }
}
function setImage(element, src) {
  element.referrerPolicy = "no-referrer";
  element.hidden = !src;
  if (src) element.src = src;
  else element.removeAttribute("src");
}
function render() {
  const index = entries.findIndex(entry => entry.id === selected);
  const has = index >= 0;
  $("count").textContent = has ? `${index + 1} / ${entries.length}` : "0 / 0";
  $("empty").hidden = has;
  setImage($("current-image"), has ? entries[index].src : null);
  for (const [id,offset] of [["previous",-1],["next",1]]) {
    $(id).disabled = entries.length < 2;
    setImage($(id + "-image"), has ? entries[(index + offset + entries.length) % entries.length].src : null);
  }
  const strip = $("thumbnails");
  const oldScroll = strip.scrollLeft;
  const focused = strip.contains(document.activeElement) ? document.activeElement.dataset.entryId : null;
  let focusedReplacement = null;
  strip.replaceChildren();
  entries.forEach((entry, i) => {
    const button = document.createElement("button"); button.type = "button";
    button.dataset.entryId = entry.id;
    if (entry.id === focused) focusedReplacement = button;
    button.setAttribute("aria-label", `Show reference ${i + 1}`);
    button.setAttribute("aria-pressed", String(entry.id === selected));
    const image = document.createElement("img"); image.alt = ""; image.loading = "lazy"; setImage(image,entry.src);
    button.append(image); button.addEventListener("click", () => send("select",entry.id)); strip.append(button);
  });
  strip.scrollLeft = oldScroll;
  focusedReplacement?.focus({preventScroll:true});
  for (const setting of ["brightness","size"]) { $(setting).value = currentState[setting]; $(setting + "-value").textContent = currentState[setting] + "%"; }
  $("posterize").value = String(currentState.posterize ?? 0);
  for (const setting of ["grayscale","flip","grid"]) document.querySelector(`[data-command="${setting}"]`).setAttribute("aria-pressed",String(!!currentState[setting]));
  $("background").textContent = currentState.background === "#ffffff" ? "Black surround" : "White surround";
}
let signature = "";
async function refresh() {
  const requestGeneration = ++galleryGeneration;
  const response = await fetch("/art-reference/gallery", {cache:"no-store"});
  if (!response.ok) throw new Error("Could not load references.");
  const data = await response.json();
  if (requestGeneration !== galleryGeneration) return;
  const next = JSON.stringify(data);
  if (next !== signature) { signature = next; entries = data.entries; selected = data.selected; currentState = data.state; render(); }
}
async function drainCommands() {
  if (busy) return;
  busy = true;
  try {
    while (commandQueue.length) {
      let {name, value} = commandQueue.shift();
      if (name === "step") {
        const index = entries.findIndex(entry => entry.id === selected);
        if (index < 0 || entries.length < 2) continue;
        value = entries[(index + value + entries.length) % entries.length].id;
        name = "select";
      } else if (name === "toggle-background") {
        value = currentState.background === "#ffffff" ? "#000000" : "#ffffff";
        name = "background";
      }
      try { await command(name, value); notice(""); }
      catch (error) { notice(error.message); }
    }
  } finally { busy = false; }
}
function send(name, value) {
  commandQueue.push({name, value});
  return drainCommands();
}
for (const [id,offset] of [["previous",-1],["next",1]]) $(id).addEventListener("click", () => send("step", offset));
let touchStart;
$("current").addEventListener("touchstart",e=>{ if(e.touches.length===1) touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY}; },{passive:true});
$("current").addEventListener("touchend",e=>{ if(!touchStart || !e.changedTouches.length) return; const dx=e.changedTouches[0].clientX-touchStart.x, dy=e.changedTouches[0].clientY-touchStart.y; touchStart=null; if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.3) $(dx<0?"next":"previous").click(); },{passive:true});
$("current").addEventListener("touchcancel",()=>{touchStart=null;});
document.querySelectorAll("[data-command]").forEach(button=>button.addEventListener("click",()=>send(button.dataset.command)));
$("posterize").addEventListener("change", () => send("posterize", Number($("posterize").value)));
$("background").addEventListener("click",()=>send("toggle-background"));
for (const setting of ["brightness","size"]) { $(setting).addEventListener("input",()=>{$(setting+"-value").textContent=$(setting).value+"%";}); $(setting).addEventListener("change",()=>send(setting,Number($(setting).value))); }
$("add-url").addEventListener("click",async()=>{const value=$("url").value.trim(); if(!value) return; if (busy) return; busy=true; try {await command("url",value); $("url").value=""; notice("Image link added.");} catch(error){notice(error.message);} finally{busy=false; void drainCommands();}});
$("files").addEventListener("change",async event=>{
  const input=event.currentTarget, files=Array.from(input.files); if (!files.length || busy) return; busy=true; input.disabled=true;
  for (const setting of ["brightness", "size", "posterize"]) $(setting).disabled = true;
  let saved=0; const errors=[];
  for (const [i,file] of files.entries()) {
    let bitmap;
    try {
      if(file.size>30*1024*1024) throw new Error("Choose an image under 30 MB.");
      notice(`Adding image ${i+1} of ${files.length}…`); bitmap=await createImageBitmap(file);
      let scale=Math.min(1,1920/Math.max(bitmap.width,bitmap.height)), data; const canvas=document.createElement("canvas");
      for(let attempt=0;attempt<8;attempt++) {canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);data=canvas.toDataURL("image/jpeg",0.9);if(data.length<750000)break;scale*=0.8;}
      if(data.length>=750000) throw new Error("Choose a smaller image.");
      await command("upload",data); saved++;
    } catch(error) { errors.push(`${file.name}: ${error.message || "Could not open image."}`); } finally {bitmap?.close();}
  }
  input.value=""; input.disabled=false;
  for (const setting of ["brightness", "size", "posterize"]) $(setting).disabled = false;
  busy=false; void drainCommands(); notice(`${saved} of ${files.length} saved.`+(errors.length ? " " + errors.join(" ") : ""));
});
refresh().catch(()=>notice("Could not load references. Check the mirror connection."));
setInterval(()=>{if(!busy && document.visibilityState==="visible") refresh().catch(()=>{});},5000);
