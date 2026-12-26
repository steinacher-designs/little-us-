package at.littleus.app;

import android.app.Activity;
import android.os.Bundle;
import android.widget.ScrollView;
import android.widget.TextView;

/** Erklärung, die Android beim Erteilen des Zugriffs auf Schritte verlinkt */
public final class PrivacyActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); float d = getResources().getDisplayMetrics().density; TextView t = new TextView(this); int p = (int) (24 * d); t.setPadding(p, p * 2, p, p); t.setTextSize(16); t.setTextColor(0xFFF1EFE7); t.setLineSpacing(0, 1.25f);
        t.setText("little us. und deine Schritte\n\nlittle us. liest nur die Anzahl deiner Schritte je Tag. Damit wachsen die Tiere in deiner Welt. Andere Gesundheitsdaten liest die App nicht.\n\nDie Tageswerte werden in der Datenbank von little us. gespeichert. Sehen können sie nur du und die Personen, mit denen du eine Welt teilst. Es gibt keine Werbung und keine Weitergabe.\n\nDu kannst den Zugriff jederzeit in den Einstellungen von Android entziehen. Mit „Konto und Daten löschen“ im Profil werden alle deine Schritte gelöscht.");
        ScrollView s = new ScrollView(this); s.addView(t); setContentView(s);
    }
}
