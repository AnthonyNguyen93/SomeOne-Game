"use strict";

const path = require("node:path");
const { chromium } = require("playwright");

const gameUrl = process.env.GAME_TEST_URL || "http://127.0.0.1:4175/";
const bundleUrl = process.env.GAME_BUNDLE_URL || new URL("dist/index.html", gameUrl).href;

function outputDir(name) {
  return process.env.GAME_TEST_OUTPUT || path.join(__dirname, "../../.test-output", name);
}

function launchBrowser() {
  return chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
}

module.exports = { gameUrl, bundleUrl, outputDir, launchBrowser };
