import com.realapps.mediaremote.RemoteAddress;

// Run the same address validation used by the APK against real Java URI parsing before every build.

public final class RemoteAddressTest {
    private static void equal(String input,String expected) throws Exception {if(!RemoteAddress.normalize(input).equals(expected))throw new AssertionError(input);}
    public static void main(String[] args) throws Exception {
        equal("Living Room","http://rml-living-room.local:9291");
        equal("Café TV","http://rml-cafe-tv.local:9291");
        equal("192.168.1.20","http://192.168.1.20:9291");
        equal("media-pc.local","http://media-pc.local:9291");
        equal("https://media-pc.local:9292/","https://media-pc.local:9292");
        for(String value:new String[]{"", "!!!", "https://example.com", "https://192.168.1.1.evil.example", "https://user:secret@media-pc.local:9292", "http://192.168.1.1:9291/api/control", "file:///private", "javascript:alert(1)", "http://999.1.1.1:9291", "http://10.1.1.1:99999", "Living\nRoom"}) {
            boolean rejected=false;try{RemoteAddress.normalize(value);}catch(Exception error){rejected=true;}if(!rejected)throw new AssertionError("Accepted unsafe address: "+value);
        }
        System.out.println("PASS native Android address validation and friendly-name mapping");
    }
}
