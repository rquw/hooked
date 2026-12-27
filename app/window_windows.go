package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

var (
	user32      = syscall.NewLazyDLL("user32.dll")
	getLong     = user32.NewProc("GetWindowLongPtrW")
	setLong     = user32.NewProc("SetWindowLongPtrW")
	setPos      = user32.NewProc("SetWindowPos")
	getRect     = user32.NewProc("GetWindowRect")
	fromWindow  = user32.NewProc("MonitorFromWindow")
	monitorInfo = user32.NewProc("GetMonitorInfoW")
	parameters  = user32.NewProc("SystemParametersInfoW")
	view        webview2.WebView
	full        bool
	oldStyle    uintptr
	oldRect     rect
)

type rect struct{ left, top, right, bottom int32 }
type monitor struct {
	size        uint32
	whole, work rect
	flags       uint32
}

func window(url, title string) {
	work := rect{0, 0, 1366, 728}
	parameters.Call(0x30, 0, uintptr(unsafe.Pointer(&work)), 0) // SPI_GETWORKAREA
	h := min(int(work.bottom-work.top)*88/100, 1080)
	w := min(int(work.right-work.left)*88/100, h*17/10)
	// the game goes on when another window lies on top of it, somebody may be recording this one or playing from somewhere else
	os.Setenv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows --disable-renderer-backgrounding")
	view = webview2.NewWithOptions(webview2.WebViewOptions{AutoFocus: true, DataPath: filepath.Join(os.Getenv("LOCALAPPDATA"), title), WindowOptions: webview2.WindowOptions{Title: title, Width: uint(w), Height: uint(h), IconId: 1, Center: true}})
	if view != nil {
		defer view.Destroy()
		view.Navigate(url)
		view.Run()
		return
	}
	// no WebView2 on this machine: Edge without its bars, or whatever browser there is
	for _, p := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles")} {
		if exe := filepath.Join(p, "Microsoft", "Edge", "Application", "msedge.exe"); exists(exe) {
			exec.Command(exe, "--app="+url, "--user-data-dir="+filepath.Join(os.TempDir(), title)).Run()
			return
		}
	}
	browse(url)
	select {}
}
func exists(p string) bool { _, err := os.Stat(p); return err == nil }
func browse(u string)      { exec.Command("rundll32", "url.dll,FileProtocolHandler", u).Start() }

func fullscreen() {
	if view == nil {
		return
	}
	view.Dispatch(func() {
		h := uintptr(view.Window())
		style := ^uintptr(15) // GWL_STYLE
		if !full {
			oldStyle, _, _ = getLong.Call(h, style)
			getRect.Call(h, uintptr(unsafe.Pointer(&oldRect)))
			m, _, _ := fromWindow.Call(h, 2)
			i := monitor{size: uint32(unsafe.Sizeof(monitor{}))}
			monitorInfo.Call(m, uintptr(unsafe.Pointer(&i)))
			setLong.Call(h, style, oldStyle&^0x00CF0000)
			setPos.Call(h, 0, uintptr(i.whole.left), uintptr(i.whole.top), uintptr(i.whole.right-i.whole.left), uintptr(i.whole.bottom-i.whole.top), 0x0020)
		} else {
			setLong.Call(h, style, oldStyle)
			setPos.Call(h, 0, uintptr(oldRect.left), uintptr(oldRect.top), uintptr(oldRect.right-oldRect.left), uintptr(oldRect.bottom-oldRect.top), 0x0020)
		}
		full = !full
	})
}
