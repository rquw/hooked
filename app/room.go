package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

// One room. It speaks the same language as the server on the internet, see server/src/index.js.
type room struct {
	sync.Mutex
	code, key string
	boss      *peer
	players   map[int]*peer
	next      int
	locked    bool
}
type packet struct {
	kind int
	data []byte
}
type peer struct {
	n     int
	id    string
	quiet bool
	conn  *websocket.Conn
	out   chan packet
	once  sync.Once
}

// seated reaches everybody the host did not call quiet
const maxPlayers, seated = 60, 65535

var upgrade = websocket.Upgrader{ReadBufferSize: 4096, WriteBufferSize: 16384, CheckOrigin: func(r *http.Request) bool {
	o := r.Header.Get("origin")
	if o == "" {
		return true
	}
	u, err := url.Parse(o)
	return err == nil && u.Host == r.Host
}}

func newRoom(code string) *room {
	return &room{code: code, key: strconv.FormatInt(time.Now().UnixNano(), 36), players: map[int]*peer{}}
}
func newPeer(c *websocket.Conn, n int, id string) *peer {
	p := &peer{n: n, id: id, conn: c, out: make(chan packet, 256)}
	go func() {
		for m := range p.out {
			c.SetWriteDeadline(time.Now().Add(5 * time.Second))
			if c.WriteMessage(m.kind, m.data) != nil {
				break
			}
		}
		c.Close()
	}()
	return p
}

// a slow phone misses pictures of the game, but never a word
func (p *peer) send(kind int, b []byte) {
	defer func() { recover() }()
	if kind == websocket.BinaryMessage && len(p.out) > 32 {
		return
	}
	select {
	case p.out <- packet{kind, b}:
	default:
		p.conn.Close()
	}
}
func (p *peer) text(s string) { p.send(websocket.TextMessage, []byte(s)) }
func (p *peer) end(code int, why string) {
	p.once.Do(func() {
		p.conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(code, why), time.Now().Add(time.Second))
		time.AfterFunc(300*time.Millisecond, func() { p.conn.Close() })
	})
}
func refuse(w http.ResponseWriter, r *http.Request, code int, why string) {
	if c, err := upgrade.Upgrade(w, r, nil); err == nil {
		c.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(code, why), time.Now().Add(time.Second))
		time.AfterFunc(300*time.Millisecond, func() { c.Close() })
	}
}

func (o *room) host(w http.ResponseWriter, r *http.Request) {
	h, _, _ := net.SplitHostPort(r.RemoteAddr)
	if ip := net.ParseIP(h); ip == nil || !ip.IsLoopback() {
		http.Error(w, "no", 403)
		return
	}
	c, err := upgrade.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	p := newPeer(c, 0, "")
	o.Lock()
	if o.boss != nil {
		o.boss.end(4009, "moved")
	}
	o.boss, o.locked = p, false
	p.text("room|" + o.code + "|" + o.key)
	for _, q := range o.players {
		p.text(fmt.Sprintf("+|%d|%s", q.n, q.id))
	}
	o.Unlock()
	c.SetReadLimit(1 << 20)
	for {
		kind, m, err := c.ReadMessage()
		if err != nil {
			break
		}
		o.fromHost(kind, m)
	}
	o.Lock()
	if o.boss == p {
		o.boss = nil
		for _, q := range o.players {
			q.text("away")
		}
	}
	o.Unlock()
	close(p.out)
}
func (o *room) fromHost(kind int, m []byte) {
	o.Lock()
	defer o.Unlock()
	var n int
	var body []byte
	if kind == websocket.TextMessage {
		i := bytes.IndexByte(m, '|')
		if i < 1 {
			return
		}
		if m[0] == '!' {
			switch string(m[1:i]) {
			case "kick":
				k, _ := strconv.Atoi(string(m[i+1:]))
				if q := o.players[k]; q != nil {
					q.end(4002, "kicked")
				}
			case "quiet", "loud":
				k, _ := strconv.Atoi(string(m[i+1:]))
				if q := o.players[k]; q != nil {
					q.quiet = string(m[1:i]) == "quiet"
				}
			case "lock":
				o.locked = string(m[i+1:]) == "1"
			}
			return
		}
		n, _ = strconv.Atoi(string(m[:i]))
		body = m[i+1:]
	} else {
		if len(m) < 2 {
			return
		}
		n, body = int(binary.BigEndian.Uint16(m)), m[2:]
	}
	if n > 0 && n != seated {
		if q := o.players[n]; q != nil {
			q.send(kind, body)
		}
		return
	}
	for _, q := range o.players {
		if n != seated || !q.quiet {
			q.send(kind, body)
		}
	}
}

func (o *room) join(w http.ResponseWriter, r *http.Request) {
	id := strings.Map(func(c rune) rune {
		if c >= '0' && c <= '9' || c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' {
			return c
		}
		return -1
	}, r.URL.Query().Get("id"))
	if len(id) > 24 {
		id = id[:24]
	}
	o.Lock()
	full := o.locked || len(o.players) >= maxPlayers
	o.Unlock()
	if full {
		refuse(w, r, 4003, "full")
		return
	}
	c, err := upgrade.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	o.Lock()
	o.next++
	p := newPeer(c, o.next, id)
	o.players[p.n] = p
	p.text(fmt.Sprintf("in|%d", p.n))
	if o.boss != nil {
		o.boss.text(fmt.Sprintf("+|%d|%s", p.n, id))
	} else {
		p.text("away")
	}
	o.Unlock()
	c.SetReadLimit(4096)
	head, first, count := []byte(strconv.Itoa(p.n)+"|"), time.Now(), 0
	for {
		c.SetReadDeadline(time.Now().Add(40 * time.Second))
		kind, m, err := c.ReadMessage()
		if err != nil {
			break
		}
		if now := time.Now(); now.Sub(first) > time.Second {
			first, count = now, 0
		}
		if count++; count > 90 {
			continue
		}
		b := append(append([]byte{}, head...), m...)
		if kind == websocket.BinaryMessage {
			b = append([]byte{byte(p.n >> 8), byte(p.n)}, m...)
		}
		o.Lock()
		if o.boss != nil {
			o.boss.send(kind, b)
		}
		o.Unlock()
	}
	o.Lock()
	delete(o.players, p.n)
	if o.boss != nil {
		o.boss.text(fmt.Sprintf("-|%d", p.n))
	}
	o.Unlock()
	close(p.out)
}
