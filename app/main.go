// The downloadable version: the same pages as on the web, plus a small server for the wifi.
// Phones in the same network open the address on the screen, nothing leaves the house.
package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"math/rand/v2"
	"mime"
	"net"
	"net/http"
	"os"
	"strings"
	"time"
)

//go:embed all:web
var files embed.FS

const firstPort = 4747

func main() {
	log.SetFlags(0)
	// some Windows machines have odd ideas about these
	for e, t := range map[string]string{".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4"} {
		mime.AddExtensionType(e, t)
	}
	var l net.Listener
	var err error
	port := firstPort
	for ; port < firstPort+20; port++ {
		if l, err = net.Listen("tcp4", fmt.Sprintf(":%d", port)); err == nil {
			break
		}
	}
	if err != nil {
		log.Fatal(err)
	}
	web, _ := fs.Sub(files, "web")
	room := newRoom(fmt.Sprintf("%05d", 10000+rand.IntN(90000)))
	pages := http.FileServer(http.FS(web))
	mux := http.NewServeMux()
	mux.HandleFunc("/lan", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("content-type", "application/json")
		w.Header().Set("cache-control", "no-store")
		json.NewEncoder(w).Encode(map[string]any{"app": true, "ip": address(), "port": port, "code": room.code})
	})
	mux.HandleFunc("/full", func(w http.ResponseWriter, r *http.Request) {
		if local(r) && r.Method == "POST" {
			fullscreen()
		}
	})
	mux.HandleFunc("/open", func(w http.ResponseWriter, r *http.Request) {
		if u := r.URL.Query().Get("u"); local(r) && r.Method == "POST" && strings.HasPrefix(u, "https://") {
			browse(u)
		}
	})
	mux.HandleFunc("/host", room.host)
	mux.HandleFunc("/join/", room.join)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("cache-control", "no-cache")
		pages.ServeHTTP(w, r)
	})
	s := &http.Server{Handler: mux, ReadHeaderTimeout: 10 * time.Second}
	go func() { log.Fatal(s.Serve(l)) }()
	url := fmt.Sprintf("http://127.0.0.1:%d/", port)
	if len(os.Args) > 1 && os.Args[1] == "--server" { // no window, for tests
		fmt.Println(url)
		select {}
	}
	if len(os.Args) > 1 && os.Args[1] == "--host" { // straight to the big screen
		url += "#host"
	}
	window(url, title)
}

func local(r *http.Request) bool {
	h, _, _ := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(h)
	o := r.Header.Get("origin")
	return ip != nil && ip.IsLoopback() && (o == "" || o == "http://"+r.Host)
}

// address in the wifi: the one the machine would use to reach the outside, nothing is sent
func address() string {
	if c, err := net.Dial("udp4", "192.0.2.1:9"); err == nil {
		defer c.Close()
		if a, ok := c.LocalAddr().(*net.UDPAddr); ok && a.IP.IsPrivate() {
			return a.IP.String()
		}
	}
	list, _ := net.InterfaceAddrs()
	for _, a := range list {
		if n, ok := a.(*net.IPNet); ok && n.IP.To4() != nil && n.IP.IsPrivate() {
			return n.IP.String()
		}
	}
	return ""
}
