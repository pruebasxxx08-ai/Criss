package com.criss.voz;

import android.app.Activity;
import android.content.ContentValues;
import android.content.SharedPreferences;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** App personal: escribe texto -> lo dice con la voz Armando de ElevenLabs. */
public class MainActivity extends Activity {

    // Voz "Armando" de tu cuenta ElevenLabs.
    private static final String VOICE_ID = "XeB4AZhQvQjLpr8KEnlE";
    // Flash v2.5: el modelo mas barato (mitad de creditos por caracter).
    private static final String MODEL = "eleven_flash_v2_5";

    private SharedPreferences prefs;
    private EditText keyBox, textBox;
    private TextView status;
    private Button speakBtn;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private MediaPlayer player;

    // Ultimo audio generado: si repites el mismo texto no se gastan creditos.
    private String lastText;
    private byte[] lastAudio;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = getSharedPreferences("cfg", MODE_PRIVATE);

        int pad = dp(16);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText("Voz Armando");
        title.setTextSize(24);
        title.setGravity(Gravity.CENTER);
        col.addView(title);

        keyBox = new EditText(this);
        keyBox.setHint("API key de ElevenLabs (solo la primera vez)");
        keyBox.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        keyBox.setText(prefs.getString("key", ""));
        col.addView(keyBox);

        textBox = new EditText(this);
        textBox.setHint("Escribe lo que quieres que diga...");
        textBox.setMinLines(6);
        textBox.setGravity(Gravity.TOP);
        textBox.setText(prefs.getString("text", ""));
        col.addView(textBox);

        status = new TextView(this);
        status.setPadding(0, dp(8), 0, dp(8));
        col.addView(status);

        speakBtn = new Button(this);
        speakBtn.setText("Hablar");
        speakBtn.setOnClickListener(v -> speak());
        col.addView(speakBtn);

        Button replay = new Button(this);
        replay.setText("Repetir ultimo (gratis)");
        replay.setOnClickListener(v -> { if (lastAudio != null) play(lastAudio); });
        col.addView(replay);

        textBox.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int c, int d) {}
            public void onTextChanged(CharSequence s, int a, int c, int d) {}
            public void afterTextChanged(Editable e) { updateCount(); }
        });
        updateCount();

        ScrollView sv = new ScrollView(this);
        sv.addView(col);
        setContentView(sv);
    }

    private void updateCount() {
        int n = textBox.getText().toString().trim().length();
        status.setText(n + " caracteres (~" + (n + 1) / 2 + " creditos)");
    }

    private void speak() {
        String key = keyBox.getText().toString().trim();
        String text = textBox.getText().toString().trim();
        if (key.isEmpty()) { status.setText("Pon tu API key primero."); return; }
        if (text.isEmpty()) return;
        prefs.edit().putString("key", key).putString("text", text).apply();

        if (text.equals(lastText) && lastAudio != null) { play(lastAudio); return; }

        speakBtn.setEnabled(false);
        status.setText("Generando...");
        new Thread(() -> {
            try {
                byte[] audio = tts(key, text);
                String saved = save(audio);
                ui.post(() -> {
                    lastText = text;
                    lastAudio = audio;
                    status.setText("Listo. Guardado en Descargas/" + saved);
                    play(audio);
                });
            } catch (Exception e) {
                ui.post(() -> status.setText("Error: " + e.getMessage()));
            } finally {
                ui.post(() -> speakBtn.setEnabled(true));
            }
        }).start();
    }

    private byte[] tts(String key, String text) throws Exception {
        URL url = new URL("https://api.elevenlabs.io/v1/text-to-speech/" + VOICE_ID
                + "?output_format=mp3_44100_128");
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setRequestProperty("xi-api-key", key);
        c.setRequestProperty("Content-Type", "application/json");
        c.setRequestProperty("Accept", "audio/mpeg");
        String body = "{\"text\":" + json(text) + ",\"model_id\":\"" + MODEL + "\"}";
        try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
        int code = c.getResponseCode();
        if (code != 200) {
            InputStream es = c.getErrorStream();
            String msg = es == null ? "" : new String(readAll(es), StandardCharsets.UTF_8);
            throw new Exception("HTTP " + code + " " + msg);
        }
        try (InputStream in = c.getInputStream()) { return readAll(in); }
    }

    private String save(byte[] audio) throws Exception {
        String name = "armando_" + new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date()) + ".mp3";
        ContentValues v = new ContentValues();
        v.put(MediaStore.Downloads.DISPLAY_NAME, name);
        v.put(MediaStore.Downloads.MIME_TYPE, "audio/mpeg");
        v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/VozArmando");
        Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        try (OutputStream o = getContentResolver().openOutputStream(uri)) { o.write(audio); }
        return "VozArmando/" + name;
    }

    private void play(byte[] audio) {
        try {
            File f = new File(getCacheDir(), "last.mp3");
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(audio); }
            if (player != null) player.release();
            player = new MediaPlayer();
            player.setDataSource(f.getAbsolutePath());
            player.prepare();
            player.start();
        } catch (Exception e) {
            status.setText("No se pudo reproducir: " + e.getMessage());
        }
    }

    private static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        return out.toByteArray();
    }

    private static String json(String s) {
        StringBuilder sb = new StringBuilder("\"");
        for (char ch : s.toCharArray()) {
            switch (ch) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (ch < 0x20) sb.append(String.format("\\u%04x", (int) ch));
                    else sb.append(ch);
            }
        }
        return sb.append('"').toString();
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    @Override
    protected void onDestroy() {
        if (player != null) player.release();
        super.onDestroy();
    }
}
