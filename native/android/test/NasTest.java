import be.diazcomptabilite.app.NasCore;

// Checks NasCore against a real Samba server: java NasTest host share user pass
public class NasTest {
    static void check(boolean ok, String what) { if (!ok) throw new AssertionError(what); System.out.println("ok   " + what); }
    public static void main(String[] a) throws Exception {
        String h = a[0], s = a[1], u = a[2], p = a[3];
        check(NasCore.read(h, s, "DiazComptabilite/diazcomptabilite-data.json", u, p, "") == null, "missing file reads as null");
        NasCore.write(h, s, "DiazComptabilite/diazcomptabilite-data.json", u, p, "", "{\"v\":1,\"text\":\"ăîșț €\"}", false);
        check("{\"v\":1,\"text\":\"ăîșț €\"}".equals(NasCore.read(h, s, "DiazComptabilite/diazcomptabilite-data.json", u, p, "")), "write creates folder and file (UTF-8)");
        NasCore.write(h, s, "DiazComptabilite/diazcomptabilite-data.json", u, p, "", "{\"v\":2}", false);
        check("{\"v\":2}".equals(NasCore.read(h, s, "DiazComptabilite/diazcomptabilite-data.json", u, p, "")), "overwrite replaces the file");
        NasCore.write(h, s, "DiazComptabilite/backups/b.json", u, p, "", "first", true);
        NasCore.write(h, s, "DiazComptabilite/backups/b.json", u, p, "", "second", true);
        check("first".equals(NasCore.read(h, s, "DiazComptabilite/backups/b.json", u, p, "")), "onlyIfAbsent keeps the first backup");
        try { NasCore.read(h, s, "DiazComptabilite/diazcomptabilite-data.json", u, "wrong", ""); check(false, "wrong password must fail"); }
        catch (AssertionError e) { throw e; } catch (Exception e) { check(true, "wrong password is refused"); }
    }
}
