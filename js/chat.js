// Reads a Twitch chat. No login, nobody has to allow anything.
export class Chat {
  constructor(channel, hear, state = () => {}) { this.channel = channel.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?twitch\.tv\//, "").replace(/[^a-z0-9_]/g, ""); this.hear = hear; this.state = state; this.tries = 0; this.open(); }
  open() {
    const w = this.w = new WebSocket("wss://irc-ws.chat.twitch.tv:443"); w.onopen = () => { w.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000))); w.send("JOIN #" + this.channel); };
    w.onmessage = e => { for (const l of String(e.data).split("\r\n")) { if (l.startsWith("PING")) w.send("PONG" + l.slice(4)); else if (l.includes(" 366 ")) { this.tries = 0; this.state("on"); } else { const m = /^(?:@\S+ )?:([^!\s]+)!\S+ PRIVMSG #\S+ :(.*)$/.exec(l); if (m) this.hear(m[1], m[2].trim()); } } };
    w.onclose = () => { if (this.over) return; this.state("off"); setTimeout(() => this.over || this.open(), Math.min(15000, 1000 * 2 ** this.tries++)); };
  }
  close() { this.over = true; this.w.close(); }
}
