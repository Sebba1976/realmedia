import Foundation

// Keep native navigation on local launcher origins, including the existing readable .local aliases.

enum RemoteAddress {
    static func localHost(_ host: String) -> Bool {
        let host = host.lowercased()
        if host == "localhost" || host.range(of: "^[a-z0-9-]+\\.local$", options: .regularExpression) != nil { return true }
        let parts = host.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count == 4 else { return false }
        var values: [Int] = []
        for part in parts {
            guard part.range(of: "^[0-9]{1,3}$", options: .regularExpression) != nil, let n = Int(part), n <= 255 else { return false }
            values.append(n)
        }
        let a = values[0], b = values[1]
        return a == 10 || a == 127 || a == 192 && b == 168 || a == 172 && b >= 16 && b <= 31 || a == 169 && b == 254 || a == 100 && b >= 64 && b <= 127
    }

    static func normalize(_ input: String) throws -> URL {
        var value = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty, value.count <= 256, value.rangeOfCharacter(from: .controlCharacters) == nil else { throw invalid() }
        if !value.contains("://") {
            let host = "(?:[0-9.]+|[a-zA-Z0-9-]+\\.local|localhost)(?::[0-9]+)?"
            if value.range(of: "^" + host + "$", options: .regularExpression) == nil {
                guard !value.contains(":"), !value.contains("/"), !value.contains("@") else { throw invalid() }
                let slug = value.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "en_US_POSIX")).lowercased().replacingOccurrences(of: "[^a-z0-9]+", with: "-", options: .regularExpression).trimmingCharacters(in: CharacterSet(charactersIn: "-"))
                guard !slug.isEmpty, slug.count <= 48 else { throw invalid() }
                value = "rml-" + slug + ".local"
            }
            value = "http://" + value
            if URLComponents(string: value)?.port == nil { value += ":9291" }
        }
        guard var parts = URLComponents(string: value), let scheme = parts.scheme?.lowercased(), ["http", "https"].contains(scheme), let host = parts.host, localHost(host), parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil, ["", "/"].contains(parts.path), parts.port == nil || (1...65535).contains(parts.port!) else { throw invalid() }
        parts.scheme = scheme; parts.host = host.lowercased(); parts.path = ""
        guard let url = parts.url else { throw invalid() }
        return url
    }

    static func origin(_ url: URL) -> String {
        return "\(url.scheme?.lowercased() ?? "")://\(url.host?.lowercased() ?? ""):\(url.port ?? (url.scheme == "https" ? 443 : 80))"
    }
    private static func invalid() -> NSError { NSError(domain: "RealMediaRemote", code: 1, userInfo: [NSLocalizedDescriptionKey: "Enter the launcher name or local HTTP/HTTPS address shown on the PC."]) }
}
