package com.realapps.mediaremote;

import java.net.URI;
import java.text.Normalizer;
import java.util.Locale;

// Accept only local HTTP(S) remote addresses; readable names become the existing mDNS alias.

public final class RemoteAddress {
    public static boolean localHost(String host) {
        if (host == null) return false;
        host = host.toLowerCase(Locale.ROOT);
        if (host.equals("localhost") || host.matches("[a-z0-9-]+\\.local")) return true;
        String[] parts = host.split("\\.");
        if (parts.length != 4) return false;
        int[] octets = new int[4];
        try { for (int i=0;i<4;i++) { if (!parts[i].matches("[0-9]{1,3}")) return false; octets[i]=Integer.parseInt(parts[i]); if(octets[i]>255)return false; } } catch(NumberFormatException error) { return false; }
        return octets[0]==10 || octets[0]==127 || octets[0]==192&&octets[1]==168 || octets[0]==172&&octets[1]>=16&&octets[1]<=31 || octets[0]==169&&octets[1]==254 || octets[0]==100&&octets[1]>=64&&octets[1]<=127;
    }

    public static String normalize(String value) throws Exception {
        value=value.trim();
        if(value.isEmpty() || value.length()>256 || value.matches("(?s).*\\p{Cntrl}.*")) throw new IllegalArgumentException("Enter the launcher name or local address shown on the PC.");
        if(!value.contains("://")) {
            if(value.contains(":")&&!value.matches("(?:[0-9.]+|[a-zA-Z0-9-]+\\.local|localhost):[0-9]+"))throw new IllegalArgumentException("Use a local launcher address.");
            if(!value.matches("[0-9.]+(?::[0-9]+)?") && !value.matches("[a-zA-Z0-9-]+\\.local(?::[0-9]+)?") && !value.matches("localhost(?::[0-9]+)?")) {
                String slug=Normalizer.normalize(value,Normalizer.Form.NFKD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+","-").replaceAll("^-+|-+$","");
                if(slug.isEmpty() || slug.length()>48) throw new IllegalArgumentException("Use the name or address displayed on the PC.");
                value="rml-"+slug+".local";
            }
            value="http://"+value;
            if(new URI(value).getPort()==-1) value+=":9291";
        }
        URI uri=new URI(value);
        if(!("http".equals(uri.getScheme())||"https".equals(uri.getScheme())) || !localHost(uri.getHost()) || uri.getUserInfo()!=null || uri.getQuery()!=null || uri.getFragment()!=null || uri.getPort()==0 || uri.getPort()>65535 || !(uri.getPath().isEmpty()||uri.getPath().equals("/"))) throw new IllegalArgumentException("Use a local HTTP or HTTPS launcher address, without a path or login details.");
        return uri.getScheme()+"://"+uri.getHost().toLowerCase(Locale.ROOT)+(uri.getPort()==-1?"":":"+uri.getPort());
    }
}
