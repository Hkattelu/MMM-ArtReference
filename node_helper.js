"use strict";
const NodeHelper = require("node_helper");
const path = require("node:path");
const os = require("node:os");
const express = require("express");
const {ArtStore} = require("./store");
module.exports = NodeHelper.create({
  start() {
    this.store = new ArtStore(path.join(os.homedir(), ".local", "share", "mirror-art"));
    this.expressApp.get("/art-reference/gallery", (req, res) => {
      res.set("Cache-Control", "no-store");
      res.json({...this.store.gallery(), state: this.store.snapshot()});
    });
    this.expressApp.get("/art-reference/image/:name", (req, res) => {
      const name = req.params.name;
      if (!this.store.entries().some(e => e.id === name && e.src.startsWith("/art-reference/image/"))) return res.sendStatus(404);
      res.set("X-Content-Type-Options", "nosniff");
      res.sendFile(name, {root: this.store.images, dotfiles: "deny"});
    });
    this.expressApp.post("/art-reference/command", (req, res, next) => {
      const origin = req.get("origin");
      const host = req.get("host");
      if (!origin || origin !== req.protocol + "://" + host || req.get("x-art-reference") !== "1") return res.sendStatus(403);
      next();
    }, express.json({limit: "820kb"}), (req, res) => {
      try {
        const state = this.store.command(req.body);
        this.sendSocketNotification("ART_STATE", state);
        res.set("Cache-Control", "no-store");
        res.json(state);
      } catch (error) {
        console.error("[MMM-ArtReference]", error.code || error.message);
        res.status(400).json({error: error.code ? "Could not save the reference. Check the mirror's storage." : error.message});
      }
    });
  },
  socketNotificationReceived(name, payload) {
    try {
      if (name === "ART_GET") this.sendSocketNotification("ART_STATE", this.store.snapshot());
    } catch (error) {
      console.error("[MMM-ArtReference]", error.code || error.message);
      this.sendSocketNotification("ART_ERROR", error.code ? "The reference could not be saved. Check the mirror's available disk space." : error.message);
    }
  }
});
