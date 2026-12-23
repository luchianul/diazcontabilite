package be.diazcomptabilite.app;

// Plain Samba (SMB) file access used by NasPlugin; no Android code, so it can be tested on its own.
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Properties;

import jcifs.CIFSContext;
import jcifs.config.PropertyConfiguration;
import jcifs.context.BaseContext;
import jcifs.smb.NtlmPasswordAuthenticator;
import jcifs.smb.SmbFile;

public final class NasCore {
    private NasCore() {}

    static CIFSContext context(String user, String pass, String domain) throws Exception {
        Properties p = new Properties();
        p.setProperty("jcifs.smb.client.minVersion", "SMB1");
        p.setProperty("jcifs.smb.client.maxVersion", "SMB311");
        p.setProperty("jcifs.smb.client.connTimeout", "8000");
        p.setProperty("jcifs.smb.client.responseTimeout", "20000");
        p.setProperty("jcifs.smb.client.soTimeout", "25000");
        p.setProperty("jcifs.resolveOrder", "DNS,BCAST");
        p.setProperty("jcifs.smb.useRawNTLM", "true");
        p.setProperty("jcifs.smb.client.useRawNTLM", "true");   // plain NTLM: works with home NAS Samba servers
        CIFSContext base = new BaseContext(new PropertyConfiguration(p));
        if (user == null || user.isEmpty()) return base.withGuestCrendentials();
        return base.withCredentials(new NtlmPasswordAuthenticator(domain == null ? "" : domain, user, pass == null ? "" : pass));
    }

    static String url(String host, String share, String path) {
        String s = share.replaceAll("^/+|/+$", "");
        String p = path.replace('\\', '/').replaceAll("^/+", "");
        return "smb://" + host + "/" + s + "/" + p;
    }

    /** Returns the file's text, or null if it does not exist. */
    public static String read(String host, String share, String path, String user, String pass, String domain) throws Exception {
        try (SmbFile f = new SmbFile(url(host, share, path), context(user, pass, domain))) {
            if (!f.exists()) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = f.getInputStream()) {
                byte[] buf = new byte[65536]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** Writes the text through a temporary file, so readers never see a half-written file. */
    public static void write(String host, String share, String path, String user, String pass, String domain, String data, boolean onlyIfAbsent) throws Exception {
        CIFSContext ctx = context(user, pass, domain);
        String p = path.replace('\\', '/');
        int slash = p.lastIndexOf('/');
        if (slash > 0) {
            try (SmbFile dir = new SmbFile(url(host, share, p.substring(0, slash + 1)), ctx)) { if (!dir.exists()) dir.mkdirs(); }
        }
        try (SmbFile target = new SmbFile(url(host, share, p), ctx)) {
            if (onlyIfAbsent && target.exists()) return;
            try (SmbFile tmp = new SmbFile(url(host, share, p + ".tmp"), ctx)) {
                try (OutputStream o = tmp.getOutputStream()) { o.write(data.getBytes(StandardCharsets.UTF_8)); }
                if (target.exists()) target.delete();
                tmp.renameTo(target);
            }
        }
    }
}
