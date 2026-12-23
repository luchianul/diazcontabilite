package be.diazcomptabilite.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NasPlugin.class);   // network drive (Samba) access, see NasPlugin.java
        super.onCreate(savedInstanceState);
    }
}
