import SwiftUI
import WebKit

/// A local page from this build, not the production website or a live URL.
struct SharedWorkspaceView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var showsHealth = false
    @State private var error = false
    @State private var exportedFile: WorkspaceExport?
    @State private var reload = UUID()

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 10) {
                Button { dismiss() } label: {
                    Label("واجهة الآيفون", systemImage: "chevron.backward")
                        .frame(minHeight: 44)
                }
                .accessibilityIdentifier("returnToNativeFit")
                Spacer(minLength: 2)
                Button { showsHealth = true } label: {
                    Label("صحتي", systemImage: "heart.text.square")
                        .frame(minHeight: 44)
                }
                .accessibilityIdentifier("openNativeHealth")
            }
            .font(.subheadline.weight(.semibold))
            .padding(.horizontal, 16)
            .background(.regularMaterial)
            Divider()
            if error {
                Spacer()
                Text("تعذّر فتح واجهة فيت المشتركة.")
                Button("حاولي مرة ثانية") { error = false; reload = UUID() }.padding()
                Spacer()
            } else {
                FitBundledWebView(onError: { error = true }, onExport: { exportedFile = .init(url: $0) })
                    .id(reload)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .accessibilityIdentifier("fitSharedWeb")
            }
        }
        .background(Color(uiColor: .systemBackground))
        .sheet(isPresented: $showsHealth) {
            NavigationStack {
                HealthDataView().toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("تم") { showsHealth = false }
                    }
                }
            }
        }
        .sheet(item: $exportedFile) { file in
            NavigationStack {
                VStack(alignment: .leading, spacing: 16) {
                    Text(file.isCalendar
                         ? "ملف مواعيد تجريبية. تقدرين تحفظينه وتستوردينه في تقويم يدعم التنبيهات."
                         : "نسخة من سجلات الواجهة المشتركة فقط. ما تشمل بيانات صحتي ولا سجلات الواجهة الأصلية.")
                    ShareLink(item: file.url) {
                        Label(file.isCalendar ? "احفظي ملف المواعيد أو شاركيه" : "احفظي النسخة في الملفات أو شاركيها",
                              systemImage: "square.and.arrow.up")
                    }
                }.padding().navigationTitle(file.isCalendar ? "مواعيد التقويم" : "نسخة فيت")
                    .toolbar { ToolbarItem(placement: .cancellationAction) { Button("تم") { exportedFile = nil } } }
            }
            .onDisappear { try? FileManager.default.removeItem(at: file.url.deletingLastPathComponent()) }
        }
    }
}

private struct WorkspaceExport: Identifiable {
    let url: URL
    var id: URL { url }
    var isCalendar: Bool { url.pathExtension == "ics" }
}

private struct FitBundledWebView: UIViewRepresentable {
    let onError: () -> Void
    let onExport: (URL) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onError: onError, onExport: onExport) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = false
        let web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        guard let entry = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "WebApp") else {
            DispatchQueue.main.async { onError() }
            return web
        }
        context.coordinator.entry = entry.standardizedFileURL
        web.loadFileURL(entry, allowingReadAccessTo: entry.deletingLastPathComponent())
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
        var entry: URL?
        let onError: () -> Void
        let onExport: (URL) -> Void
        private var files: [ObjectIdentifier: URL] = [:]

        init(onError: @escaping () -> Void, onExport: @escaping (URL) -> Void) {
            self.onError = onError; self.onExport = onExport
        }

        private func isLocalPage(_ url: URL) -> Bool {
            url.isFileURL && url.standardizedFileURL.path == entry?.path
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
            if navigationAction.shouldPerformDownload, url.scheme == "blob", isTrusted(navigationAction.sourceFrame) {
                decisionHandler(.download)
            } else if isLocalPage(url) {
                decisionHandler(.allow)
            } else {
                decisionHandler(.cancel)
                if navigationAction.navigationType == .linkActivated && isTrusted(navigationAction.sourceFrame) &&
                    url.scheme?.lowercased() == "https" && url.host != nil {
                    UIApplication.shared.open(url)
                }
            }
        }

        private func isTrusted(_ frame: WKFrameInfo) -> Bool {
            frame.isMainFrame && (frame.request.url.map(isLocalPage) ?? false)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            let value = error as NSError
            if value.domain == NSURLErrorDomain && value.code == NSURLErrorCancelled { return }
            onError()
        }
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { onError() }
        func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
            download.delegate = self
        }

        func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                      completionHandler: @escaping (URL?) -> Void) {
            let filename: String
            if suggestedFilename.lowercased().hasSuffix(".json") {
                filename = "WEJDAN_FIT_backup.json"
            } else if suggestedFilename == "WEJDAN-FIT-demo-reminders.ics" {
                filename = suggestedFilename
            } else {
                completionHandler(nil)
                return
            }
            guard response.expectedContentLength <= 12_000_000 else { completionHandler(nil); return }
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                let file = folder.appendingPathComponent(filename)
                files[ObjectIdentifier(download)] = file
                completionHandler(file)
            } catch { completionHandler(nil) }
        }

        func downloadDidFinish(_ download: WKDownload) {
            if let file = files.removeValue(forKey: ObjectIdentifier(download)) { onExport(file) }
        }

        func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
            if let file = files.removeValue(forKey: ObjectIdentifier(download)) {
                try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
            }
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            guard isTrusted(frame), let presenter = presenter(from: webView) else { completionHandler(false); return }
            let alert = UIAlertController(title: "فيت وجدان", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "إلغاء", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "متابعة", style: .default) { _ in completionHandler(true) })
            presenter.present(alert, animated: true)
        }

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            guard isTrusted(frame), let presenter = presenter(from: webView) else { completionHandler(); return }
            let alert = UIAlertController(title: "فيت وجدان", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "تم", style: .default) { _ in completionHandler() })
            presenter.present(alert, animated: true)
        }

        private func presenter(from webView: WKWebView) -> UIViewController? {
            var active = webView.window?.rootViewController
            while let presented = active?.presentedViewController, !presented.isBeingDismissed { active = presented }
            return active?.viewIfLoaded?.window != nil ? active : nil
        }
    }
}
