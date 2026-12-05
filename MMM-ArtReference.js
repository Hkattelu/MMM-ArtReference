/* global Module */
Module.register("MMM-ArtReference", {
  defaults: {},
  getStyles() { return ["MMM-ArtReference.css"]; },
  start() { this.state = null; this.ready = false; this.imageRequest = 0; },
  getDom() {
    const stage = document.createElement("div");
    stage.className = "art-stage";
    stage.hidden = true;
    this.stage = stage;
    this.picture = document.createElement("div");
    this.picture.className = "art-picture";
    this.img = document.createElement("img");
    this.img.alt = "Drawing reference";
    this.img.referrerPolicy = "no-referrer";
    this.grid = document.createElement("div");
    this.grid.className = "art-grid";
    this.picture.append(this.img, this.grid);
    this.message = document.createElement("p");
    this.message.className = "art-message";
    this.message.textContent = "Open /MMM-ArtReference/ on your phone to add a drawing reference.";
    stage.append(this.picture, this.message);
    return stage;
  },
  notificationReceived(name, payload) {
    if (name === "DOM_OBJECTS_CREATED") {
      this.ready = true;
      this.sendSocketNotification("ART_GET");
      window.addEventListener("resize", () => this.layout());
    }
  },
  socketNotificationReceived(name, state) {
    if (name === "ART_ERROR") {
      this.sendNotification("SHOW_ALERT", {type: "notification", message: state, timer: 6000});
      return;
    }
    if (name !== "ART_STATE" || !this.ready) return;
    this.state = state;
    if (this.stage) this.stage.hidden = !state.active;
    this.renderState();
  },
  renderState() {
    const s = this.state;
    if (!s || !this.stage) return;
    this.stage.hidden = !s.active;
    this.stage.style.background = s.background;
    this.stage.style.filter = `brightness(${s.brightness / 100})`;
    this.img.style.filter = s.grayscale ? "grayscale(1)" : "none";
    this.img.style.transform = s.flip ? "scaleX(-1)" : "none";
    this.grid.hidden = !s.grid;
    const request = ++this.imageRequest;
    if (s.src && s.src === this.loadedSource) {
      this.picture.hidden = false;
      this.message.hidden = true;
      this.layout();
      return;
    }
    if (!s.src) {
      this.img.removeAttribute("src");
      this.loadedSource = null;
      this.picture.hidden = true;
      this.message.hidden = false;
      this.message.textContent = "Open /MMM-ArtReference/ on your phone to add a drawing reference.";
      return;
    }
    const candidate = new Image();
    candidate.referrerPolicy = "no-referrer";
    candidate.onload = () => {
      if (request !== this.imageRequest) return;
      this.loadedSource = s.src;
      this.img.src = s.src;
      this.ratio = candidate.naturalWidth / candidate.naturalHeight;
      this.picture.hidden = false;
      this.message.hidden = true;
      this.layout();
    };
    candidate.onerror = () => {
      if (request !== this.imageRequest) return;
      this.message.hidden = false;
      this.message.textContent = "This image could not load. Upload the image or use a direct image link in the art controls.";
    };
    candidate.src = s.src;
  },
  layout() {
    if (!this.ratio || !this.stage || !this.state) return;
    const width = window.innerWidth * this.state.size / 100;
    const height = window.innerHeight * this.state.size / 100;
    const w = Math.min(width, height * this.ratio);
    this.picture.style.width = `${w}px`;
    this.picture.style.height = `${w / this.ratio}px`;
  }
});
