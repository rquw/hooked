package main

/*
#cgo CFLAGS: -x objective-c -fobjc-arc -mmacosx-version-min=13.0
#cgo LDFLAGS: -framework Cocoa -framework WebKit -mmacosx-version-min=13.0
#include <stdlib.h>
void openWindow(const char *url, const char *title);
void toggleFull(void);
*/
import "C"
import (
	"os/exec"
	"runtime"
)

func init() { runtime.LockOSThread() }

func window(url, title string) { C.openWindow(C.CString(url), C.CString(title)) }
func fullscreen()              { C.toggleFull() }
func browse(u string)          { exec.Command("open", u).Start() }
