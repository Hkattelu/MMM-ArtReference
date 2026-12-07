"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const defaults = { active: false, selected: null, brightness: 100, size: 90, background: "#000000", grayscale: false, flip: false, grid: false, posterize: 0 };
class ArtStore {
  constructor(directory) {
    this.directory = directory;
    this.images = path.join(directory, "images");
    fs.mkdirSync(this.images, {recursive: true, mode: 0o700});
    this.file = path.join(directory, "state.json");
    this.state = {...defaults};
    this.links = [];
    if (fs.existsSync(this.file)) {
      const saved = JSON.parse(fs.readFileSync(this.file, "utf8"));
      this.state = {...defaults, ...saved.state, active: false};
      this.links = saved.links || [];
    }
  }
  entries() {
    return [...fs.readdirSync(this.images).filter(n => /\.(png|jpe?g|webp)$/i.test(n) && fs.lstatSync(path.join(this.images, n)).isFile()).sort()
      .map(name => ({id: name, src: `/art-reference/image/${encodeURIComponent(name)}`})), ...this.links];
  }
  gallery() {
    const entries = this.entries();
    const selected = entries.find(e => e.id === this.state.selected) || entries[0];
    return {entries, selected: selected?.id || null};
  }
  snapshot() {
    const entries = this.entries();
    const selected = entries.find(e => e.id === this.state.selected) || entries[0];
    return {...this.state, src: selected?.src || null, count: entries.length};
  }
  save() {
    fs.writeFileSync(`${this.file}.tmp`, JSON.stringify({state: this.state, links: this.links}, null, 2), {mode: 0o600});
    fs.renameSync(`${this.file}.tmp`, this.file);
  }
  command(payload) {
    if (!payload || typeof payload !== "object") throw new Error("Invalid art command.");
    const {command, value} = payload;
    const previousState = {...this.state};
    const previousLinks = this.links.slice();
    let uploadedFile = null;
    switch (command) {
      case "show": this.state.active = true; break;
      case "home": this.state.active = false; break;
      case "url": {
        if (!value) return this.snapshot();
        if (typeof value !== "string" || value.length > 4096) throw new Error("Use a direct HTTP or HTTPS image link.");
        let url;
        try { url = new URL(value.trim()); } catch { throw new Error("Use a direct HTTP or HTTPS image link."); }
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("Use a direct HTTP or HTTPS image link without a login.");
        const id = crypto.createHash("sha256").update(url.href).digest("hex");
        if (!this.links.some(e => e.id === id)) {
          if (this.entries().length >= 100) throw new Error("The reference library is full (100 images).");
          this.links.push({id, src: url.href});
        }
        this.state.selected = id;
        this.state.active = true;
        break;
      }
      case "upload": {
        if (typeof value !== "string" || value.length > 800000) throw new Error("This upload is too large. Choose a smaller image.");
        const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
        if (!match) throw new Error("Upload a supported image using the art controls.");
        const bytes = Buffer.from(match[1], "base64");
        if (bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) throw new Error("Invalid image data.");
        if (this.entries().length >= 100) throw new Error("The reference library is full (100 images).");
        const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.jpg`;
        uploadedFile = path.join(this.images, name);
        let fd = null, created = false;
        try {
          fd = fs.openSync(uploadedFile, "wx", 0o600);
          created = true;
          fs.writeFileSync(fd, bytes);
          fs.closeSync(fd);
          fd = null;
        } catch (error) {
          if (fd !== null) { try { fs.closeSync(fd); } catch { /* Preserve the original write error. */ } }
          if (created) { try { fs.unlinkSync(uploadedFile); } catch (cleanupError) { console.error("[MMM-ArtReference] Could not remove failed upload:", cleanupError.code || cleanupError.message); } }
          throw error;
        }
        this.state.selected = name;
        this.state.active = true;
        break;
      }
      case "select": {
        const entry = this.entries().find(e => e.id === value);
        if (!entry) throw new Error("Reference not found.");
        this.state.selected = entry.id;
        this.state.active = true;
        break;
      }
      case "next": case "previous": {
        const entries = this.entries();
        if (entries.length) {
          const index = Math.max(0, entries.findIndex(e => e.id === this.state.selected));
          this.state.selected = entries[(index + (command === "next" ? 1 : -1) + entries.length) % entries.length].id;
        }
        break;
      }
      case "brightness": case "size": {
        const number = Number(value);
        if (!Number.isFinite(number)) throw new Error("Invalid display setting.");
        this.state[command] = Math.max(command === "size" ? 30 : 10, Math.min(100, number));
        break;
      }
      case "posterize":
        if (!Number.isInteger(value) || (value !== 0 && (value < 2 || value > 8))) throw new Error("Choose off or 2 to 8 posterize levels.");
        this.state.posterize = value; break;
      case "background":
        if (!["#000000", "#ffffff"].includes(value)) throw new Error("Invalid background.");
        this.state.background = value; break;
      case "grayscale": case "flip": case "grid": this.state[command] = !this.state[command]; break;
      case "reset": this.state = {...defaults, active: this.state.active, selected: this.state.selected}; break;
      default: throw new Error("Unknown art command.");
    }
    try {
      this.save();
    } catch (error) {
      this.state = previousState;
      this.links = previousLinks;
      if (uploadedFile) { try { fs.unlinkSync(uploadedFile); } catch (cleanupError) { console.error("[MMM-ArtReference] Could not remove failed upload:", cleanupError.code || cleanupError.message); } }
      throw error;
    }
    return {...this.snapshot(), pageAction: command};
  }
}
module.exports = {ArtStore};
