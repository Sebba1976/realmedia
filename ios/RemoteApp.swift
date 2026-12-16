import UIKit
import WebKit

// A native iPhone/iPad shell keeps host selection and Bonjour discovery available without the PC.

@main
final class RemoteApp: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        let picker = LauncherPicker()
        let navigation = UINavigationController(rootViewController: picker)
        navigation.setNavigationBarHidden(true, animated: false)
        window.rootViewController = navigation; window.overrideUserInterfaceStyle = .dark
        window.makeKeyAndVisible(); self.window = window
        return true
    }
}

final class LauncherPicker: UIViewController, NetServiceBrowserDelegate, NetServiceDelegate {
    private let address = UITextField()
    private let status = UILabel()
    private let results = UIStackView()
    private let browser = NetServiceBrowser()
    private var services: [NetService] = []
    private var seen: Set<String> = []
    private var attemptedSavedHost = false
    private var stopSearch: DispatchWorkItem?

    override func viewDidLoad() {
        super.viewDidLoad(); view.backgroundColor = UIColor(red: 0.043, green: 0.063, blue: 0.125, alpha: 1)
        browser.delegate = self
        let scroll = UIScrollView(); scroll.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(scroll)
        NSLayoutConstraint.activate([scroll.leadingAnchor.constraint(equalTo: view.leadingAnchor), scroll.trailingAnchor.constraint(equalTo: view.trailingAnchor), scroll.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor), scroll.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor)])
        let stack = UIStackView(); stack.axis = .vertical; stack.spacing = 16; stack.translatesAutoresizingMaskIntoConstraints = false; scroll.addSubview(stack)
        NSLayoutConstraint.activate([stack.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 22), stack.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -22), stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 22), stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -22), stack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -44)])
        let title = UILabel(); title.text = "Real Media Remote"; title.font = .boldSystemFont(ofSize: 28); stack.addArrangedSubview(title)
        let intro = label("Enter the launcher name or local address shown in Mobile remote control on your PC, then pair using its PIN."); stack.addArrangedSubview(intro)
        address.borderStyle = .roundedRect; address.placeholder = "Living Room or 192.168.1.20"; address.autocapitalizationType = .none; address.autocorrectionType = .no; address.keyboardType = .URL
        address.text = UserDefaults.standard.string(forKey: "launcherAddress"); stack.addArrangedSubview(address)
        stack.addArrangedSubview(button("Connect", action: UIAction { [weak self] _ in self?.connect() }))
        stack.addArrangedSubview(button("Find active launchers", action: UIAction { [weak self] _ in self?.findLaunchers() }))
        status.numberOfLines = 0; status.font = .systemFont(ofSize: 15); stack.addArrangedSubview(status)
        results.axis = .vertical; results.spacing = 12; stack.addArrangedSubview(results)
        stack.addArrangedSubview(label("Allow Local Network access when iOS asks. Keep both devices on the same network. The launcher’s HTTP address works without installing a TLS certificate."))
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if !attemptedSavedHost { attemptedSavedHost = true; if let value = address.text, !value.isEmpty { connect() } }
    }
    override func viewWillDisappear(_ animated: Bool) { super.viewWillDisappear(animated); stopDiscovery() }
    private func label(_ value: String) -> UILabel { let label = UILabel(); label.text = value; label.numberOfLines = 0; label.font = .systemFont(ofSize: 16); label.textColor = .secondaryLabel; return label }
    private func button(_ title: String, action: UIAction) -> UIButton {
        let button = UIButton(type: .system, primaryAction: action); button.setTitle(title, for: .normal)
        button.titleLabel?.numberOfLines = 0; button.titleLabel?.textAlignment = .center; button.titleLabel?.font = .systemFont(ofSize: 18)
        button.backgroundColor = UIColor(red: 0.11, green: 0.16, blue: 0.27, alpha: 1); button.layer.cornerRadius = 12
        button.contentEdgeInsets = UIEdgeInsets(top: 14, left: 12, bottom: 14, right: 12); return button
    }
    private func connect(_ value: String? = nil) {
        do {
            let url = try RemoteAddress.normalize(value ?? address.text ?? "")
            address.resignFirstResponder(); UserDefaults.standard.set(url.absoluteString, forKey: "launcherAddress")
            address.text = url.absoluteString; status.text = ""
            let remote = RemoteView(url: url); remote.onFailure = { [weak self] message in self?.status.text = message }
            navigationController?.pushViewController(remote, animated: true)
        } catch { status.text = error.localizedDescription }
    }

    // Bonjour uses the declared service type; it does not need a raw UDP/multicast signing entitlement.

    private func stopDiscovery() { stopSearch?.cancel(); browser.stop(); services.forEach { $0.stop() }; services.removeAll() }
    private func findLaunchers() {
        stopDiscovery(); seen.removeAll(); results.arrangedSubviews.forEach { $0.removeFromSuperview() }
        status.text = "Finding launchers… Allow Local Network access if asked."
        browser.searchForServices(ofType: "_realmedia._tcp.", inDomain: "local.")
        let finish = DispatchWorkItem { [weak self] in
            guard let self = self else { return }; self.browser.stop()
            self.status.text = self.seen.isEmpty ? "No launcher responded. Use its displayed address, or check Local Network access and PC version 0.16.6 or newer." : "Select a launcher below."
        }; stopSearch = finish; DispatchQueue.main.asyncAfter(deadline: .now() + 8, execute: finish)
    }
    func netServiceBrowser(_ browser: NetServiceBrowser, didFind service: NetService, moreComing: Bool) {
        services.append(service); service.delegate = self; service.resolve(withTimeout: 5)
    }
    func netServiceBrowser(_ browser: NetServiceBrowser, didNotSearch errorDict: [String: NSNumber]) { status.text = "Discovery unavailable. Enable Local Network access in iOS Settings, or enter the PC address." }
    func netServiceDidResolveAddress(_ sender: NetService) {
        guard let host = sender.hostName?.trimmingCharacters(in: CharacterSet(charactersIn: ".")), sender.port > 0, sender.port <= 65535, !seen.contains(sender.name) else { return }
        let txt = sender.txtRecordData().map { NetService.dictionary(fromTXTRecord: $0) } ?? [:]
        let scheme = txt["scheme"].flatMap { String(data: $0, encoding: .utf8) } ?? "http"
        guard ["http", "https"].contains(scheme), let url = try? RemoteAddress.normalize("\(scheme)://\(host):\(sender.port)") else { return }
        seen.insert(sender.name)
        let name = String((txt["name"].flatMap { String(data: $0, encoding: .utf8) } ?? "Launcher").prefix(80))
        results.addArrangedSubview(button(name + "\n" + url.absoluteString, action: UIAction { [weak self] _ in self?.connect(url.absoluteString) }))
        status.text = "Select a launcher below."
    }
}

// WebKit retains message handlers; a weak adapter avoids retaining old remote views after changing hosts.

final class RemoteBridge: NSObject, WKScriptMessageHandler {
    weak var owner: RemoteView?
    init(owner: RemoteView) { self.owner = owner }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) { owner?.userContentController(controller, didReceive: message) }
}

final class RemoteView: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private var activeURL: URL
    private var web: WKWebView!
    private var mirror = false
    private var top: NSLayoutConstraint!
    private var bottom: NSLayoutConstraint!
    var onFailure: ((String) -> Void)?
    init(url: URL) { activeURL = url; super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError("Use init(url:)") }
    override var prefersStatusBarHidden: Bool { mirror }
    override var prefersHomeIndicatorAutoHidden: Bool { mirror }

    override func viewDidLoad() {
        super.viewDidLoad(); view.backgroundColor = .black
        let config = WKWebViewConfiguration(); config.websiteDataStore = .default(); config.preferences.isElementFullscreenEnabled = true
        config.allowsInlineMediaPlayback = true; config.userContentController.add(RemoteBridge(owner: self), name: "remoteView")
        // This bridge only changes view chrome/host selection. It exposes no PC commands, credentials or files.

        let script = """
        (()=>{let previous;const send=()=>{const mirror=document.body.classList.contains('mirroring');if(mirror!==previous){previous=mirror;window.webkit.messageHandlers.remoteView.postMessage({mirror});}const menu=document.getElementById('remoteMenu');if(menu&&!document.getElementById('iosChooseLauncher')){const button=document.createElement('button');button.id='iosChooseLauncher';button.textContent='Choose launcher';button.onclick=()=>window.webkit.messageHandlers.remoteView.postMessage({chooseLauncher:true});menu.append(button);}};new MutationObserver(send).observe(document.body,{attributes:true,childList:true,subtree:true});send();})();
        """
        config.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: config); web.navigationDelegate = self; web.isOpaque = false; web.backgroundColor = .black
        web.scrollView.contentInsetAdjustmentBehavior = .never; web.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(web)
        top = web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor); bottom = web.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor)
        NSLayoutConstraint.activate([web.leadingAnchor.constraint(equalTo: view.leadingAnchor), web.trailingAnchor.constraint(equalTo: view.trailingAnchor), top, bottom])
        web.load(URLRequest(url: activeURL))
    }
    override func viewDidDisappear(_ animated: Bool) { super.viewDidDisappear(animated); if isMovingFromParent { web.stopLoading(); web.configuration.userContentController.removeScriptMessageHandler(forName: "remoteView") } }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        let port = origin.port == 0 ? (origin.protocol == "https" ? 443 : 80) : origin.port
        guard message.frameInfo.isMainFrame, origin.host.lowercased() == activeURL.host?.lowercased(), origin.protocol == activeURL.scheme, port == (activeURL.port ?? (activeURL.scheme == "https" ? 443 : 80)), let value = message.body as? [String: Any] else { return }
        if value["chooseLauncher"] as? Bool == true { navigationController?.popViewController(animated: true); return }
        if let value = value["mirror"] as? Bool, value != mirror {
            mirror = value; top.isActive = false; bottom.isActive = false
            top = web.topAnchor.constraint(equalTo: mirror ? view.topAnchor : view.safeAreaLayoutGuide.topAnchor)
            bottom = web.bottomAnchor.constraint(equalTo: mirror ? view.bottomAnchor : view.safeAreaLayoutGuide.bottomAnchor)
            NSLayoutConstraint.activate([top, bottom]); setNeedsStatusBarAppearanceUpdate(); setNeedsUpdateOfHomeIndicatorAutoHidden()
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard navigationAction.targetFrame?.isMainFrame != false else { decisionHandler(.cancel); return }
        guard let url = navigationAction.request.url, let root = try? RemoteAddress.normalize(url.absoluteString) else { decisionHandler(.cancel); return }
        activeURL = root; UserDefaults.standard.set(root.absoluteString, forKey: "launcherAddress"); decisionHandler(.allow)
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    private func failed(_ error: Error) {
        guard (error as NSError).code != NSURLErrorCancelled else { return }
        onFailure?("Could not open the remote. Check Local Network access and use the PC’s HTTP address for setup without a TLS certificate. " + error.localizedDescription)
        navigationController?.popToRootViewController(animated: true)
    }
    func webView(_ webView: WKWebView, didReceive challenge: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) { completionHandler(.performDefaultHandling, nil) }
}
