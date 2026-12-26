import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;
import java.util.zip.*;

/** Legt classes.dex ins Paket, richtet unkomprimierte Einträge auf 4 Byte aus, signiert und prüft. */
public class Sign {
    public static void main(String[] a) throws Exception {
        File tmp = File.createTempFile("littleus", ".apk");
        try (ZipFile in = new ZipFile(a[0]); CountingOut raw = new CountingOut(new FileOutputStream(tmp)); ZipOutputStream out = new ZipOutputStream(raw)) {
            for (ZipEntry e : Collections.list(in.entries())) put(out, raw, e.getName(), in.getInputStream(e).readAllBytes(), e.getMethod() == ZipEntry.STORED);
            put(out, raw, "classes.dex", Files.readAllBytes(Path.of(a[1])), false);
        }
        char[] pw = Files.readString(Path.of(a[3])).trim().toCharArray(); KeyStore ks = KeyStore.getInstance("PKCS12"); try (InputStream i = new FileInputStream(a[2])) { ks.load(i, pw); }
        String al = ks.aliases().nextElement(); ApkSigner.SignerConfig c = new ApkSigner.SignerConfig.Builder("little-us", (PrivateKey) ks.getKey(al, pw), List.of((X509Certificate) ks.getCertificate(al))).build();
        new ApkSigner.Builder(List.of(c)).setInputApk(tmp).setOutputApk(new File(a[4])).setMinSdkVersion(26).setV2SigningEnabled(true).setV3SigningEnabled(true).build().sign(); tmp.delete();
        ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[4])).build().verify(); System.out.println("gültig signiert: " + r.isVerified() + ", v2 " + r.isVerifiedUsingV2Scheme() + ", v3 " + r.isVerifiedUsingV3Scheme() + " " + r.getErrors()); if (!r.isVerified()) System.exit(1);
    }
    static void put(ZipOutputStream out, CountingOut raw, String n, byte[] b, boolean stored) throws IOException {
        ZipEntry e = new ZipEntry(n); e.setTime(315532800000L);
        if (stored) { out.flush(); CRC32 c = new CRC32(); c.update(b); e.setMethod(ZipEntry.STORED); e.setSize(b.length); e.setCompressedSize(b.length); e.setCrc(c.getValue()); long at = raw.n + 30 + n.getBytes("UTF-8").length; int pad = (int) ((4 - at % 4) % 4); if (pad > 0) e.setExtra(new byte[pad]); }
        out.putNextEntry(e); out.write(b); out.closeEntry();
    }
    static class CountingOut extends FilterOutputStream { long n; CountingOut(OutputStream o) { super(o); } @Override public void write(int b) throws IOException { out.write(b); n++; } @Override public void write(byte[] b, int o, int l) throws IOException { out.write(b, o, l); n += l; } }
}
