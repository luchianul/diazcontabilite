package be.diazcomptabilite.app;

// Network drive (NAS) access for the phone: reads and writes one file on a Samba (SMB) share,
// so the phone can sync with the NAS directly, also when the PC is off.
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Nas")
public class NasPlugin extends Plugin {

    private void fail(PluginCall call, Exception e) {
        String m = e.getMessage();
        if (e.getCause() != null && e.getCause().getMessage() != null) m = m + " (" + e.getCause().getMessage() + ")";
        call.reject(m == null ? e.toString() : m);
    }

    @PluginMethod
    public void read(PluginCall call) {
        try {
            String text = NasCore.read(call.getString("host", ""), call.getString("share", ""), call.getString("path", ""),
                call.getString("user", ""), call.getString("pass", ""), call.getString("domain", ""));
            JSObject r = new JSObject();
            r.put("exists", text != null);
            if (text != null) r.put("data", text);
            call.resolve(r);
        } catch (Exception e) { fail(call, e); }
    }

    @PluginMethod
    public void write(PluginCall call) {
        try {
            NasCore.write(call.getString("host", ""), call.getString("share", ""), call.getString("path", ""),
                call.getString("user", ""), call.getString("pass", ""), call.getString("domain", ""),
                call.getString("data", ""), Boolean.TRUE.equals(call.getBoolean("onlyIfAbsent", false)));
            call.resolve();
        } catch (Exception e) { fail(call, e); }
    }
}
