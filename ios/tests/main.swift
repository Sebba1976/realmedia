import Foundation

// Compile the native parser on the Mac runner and verify aliases and hostile-origin rejection before packaging.

let valid = [
    "Living Room": "http://rml-living-room.local:9291",
    "Café TV": "http://rml-cafe-tv.local:9291",
    "192.168.1.20": "http://192.168.1.20:9291",
    "media-pc.local": "http://media-pc.local:9291",
    "https://media-pc.local:9292/": "https://media-pc.local:9292"
]
for (input, expected) in valid { let actual = try RemoteAddress.normalize(input).absoluteString; precondition(actual == expected, input) }
for value in ["", "!!!", "https://example.com", "https://192.168.1.1.evil.example", "https://user:secret@media-pc.local:9292", "http://192.168.1.1:9291/api/control", "file:///private", "javascript:alert(1)", "http://999.1.1.1:9291", "http://10.1.1.1:99999", "Living\nRoom"] {
    do { _ = try RemoteAddress.normalize(value); fatalError("Accepted unsafe address: " + value) } catch { }
}
print("PASS native Swift local-address and friendly-name validation")
