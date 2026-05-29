import { DELAYS } from '../config.js';

export function randomDelay(minMs = DELAYS.MIN_MS, maxMs = DELAYS.MAX_MS) {
  const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function humanDelay() {
  return randomDelay(DELAYS.HUMAN_MIN_MS, DELAYS.HUMAN_MAX_MS);
}

export function captchaDelay() {
  return randomDelay(DELAYS.CAPTCHA_MIN_MS, DELAYS.CAPTCHA_MAX_MS);
}
