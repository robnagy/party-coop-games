import SwiftUI
import WebKit

/// The main screen, which is the same page that a laptop opens in its browser.
struct HostScreen: UIViewRepresentable {
    let url: URL

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let settings = WKWebViewConfiguration()
        settings.mediaTypesRequiringUserActionForPlayback = []
        settings.allowsInlineMediaPlayback = true
        let view = WKWebView(frame: .zero, configuration: settings)
        view.navigationDelegate = context.coordinator
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        view.isInspectable = true
        #endif
        view.load(URLRequest(url: url))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        // iOS can end the page's process to free memory, which leaves a blank view.
        func webViewWebContentProcessDidTerminate(_ view: WKWebView) { view.reload() }
    }
}
