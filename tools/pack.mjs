// Puts everything in sounds/ into one file for the game: node tools/pack.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = new URL("../sounds/", import.meta.url), list = readdirSync(dir).filter(f => /\.(flac|mp3|m4a|wav)$/.test(f)).sort(), parts = list.map(f => readFileSync(new URL(f, dir)));
const head = Buffer.from(JSON.stringify(list.map((f, i) => [f.replace(/\d*\.\w+$/, ""), parts[i].length]))), size = Buffer.alloc(4); size.writeUInt32LE(head.length);
writeFileSync(new URL("../sounds.pack", import.meta.url), Buffer.concat([size, head, ...parts])); console.log(list.length + " sounds, " + (parts.reduce((a, b) => a + b.length, 0) / 1e6).toFixed(2) + " MB");
