#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#import <objc/message.h>

@interface Shell : NSObject <NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate>
@property NSWindow *window;
@property WKWebView *web;
@property NSString *home;
@property id busy;
@end

@implementation Shell
- (void)applicationDidFinishLaunching:(NSNotification *)n {
    WKWebViewConfiguration *c = [WKWebViewConfiguration new];
    c.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
    self.web = [[WKWebView alloc] initWithFrame:NSMakeRect(0, 0, 1280, 720) configuration:c];
    // the game goes on when another window lies on top of it, somebody may be recording this one or playing from somewhere else
    self.busy = [NSProcessInfo.processInfo beginActivityWithOptions:NSActivityUserInitiatedAllowingIdleSystemSleep reason:@"game"];
    SEL covered = NSSelectorFromString(@"_setWindowOcclusionDetectionEnabled:"); if ([self.web respondsToSelector:covered]) ((void (*)(id, SEL, BOOL))objc_msgSend)(self.web, covered, NO);
    self.web.navigationDelegate = self; self.web.UIDelegate = self;
    self.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 1280, 720) styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable backing:NSBackingStoreBuffered defer:NO];
    self.window.title = NSProcessInfo.processInfo.processName; self.window.contentMinSize = NSMakeSize(640, 360); self.window.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary; self.window.contentView = self.web; self.window.releasedWhenClosed = NO;
    [self.window center]; [self.window makeKeyAndOrderFront:nil]; [self.window makeFirstResponder:self.web]; [NSApp activateIgnoringOtherApps:YES];
    [self.web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:self.home]]];
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)a { return YES; }
// links that leave the game open in the normal browser
- (void)webView:(WKWebView *)w decidePolicyForNavigationAction:(WKNavigationAction *)a decisionHandler:(void (^)(WKNavigationActionPolicy))answer {
    NSURL *u = a.request.URL; if ([u.host isEqualToString:@"127.0.0.1"] || [u.scheme isEqualToString:@"about"]) { answer(WKNavigationActionPolicyAllow); return; }
    if ([u.scheme isEqualToString:@"https"]) [NSWorkspace.sharedWorkspace openURL:u]; answer(WKNavigationActionPolicyCancel);
}
- (WKWebView *)webView:(WKWebView *)w createWebViewWithConfiguration:(WKWebViewConfiguration *)c forNavigationAction:(WKNavigationAction *)a windowFeatures:(WKWindowFeatures *)f { if ([a.request.URL.scheme isEqualToString:@"https"]) [NSWorkspace.sharedWorkspace openURL:a.request.URL]; return nil; }
@end

static Shell *shell;
void toggleFull(void) { dispatch_async(dispatch_get_main_queue(), ^{ [shell.window toggleFullScreen:nil]; }); }
void openWindow(const char *url, const char *title) {
    @autoreleasepool {
        NSString *name = @(title); NSApplication *app = NSApplication.sharedApplication; [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        NSMenu *bar = [NSMenu new], *first = [NSMenu new], *edit = [[NSMenu alloc] initWithTitle:@"Edit"], *view = [[NSMenu alloc] initWithTitle:@"View"]; NSMenuItem *a = [NSMenuItem new], *b = [NSMenuItem new], *c = [NSMenuItem new]; [bar addItem:a]; [bar addItem:b]; [bar addItem:c]; a.submenu = first; b.submenu = edit; c.submenu = view;
        [first addItemWithTitle:[@"Hide " stringByAppendingString:name] action:@selector(hide:) keyEquivalent:@"h"]; [first addItem:NSMenuItem.separatorItem]; [first addItemWithTitle:[@"Quit " stringByAppendingString:name] action:@selector(terminate:) keyEquivalent:@"q"];
        [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"]; [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"]; [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"]; [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
        NSMenuItem *f = [view addItemWithTitle:@"Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"]; f.keyEquivalentModifierMask = NSEventModifierFlagCommand; app.mainMenu = bar;
        shell = [Shell new]; shell.home = @(url); app.delegate = shell; [app run];
    }
}
