package fr.dune.voix;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.vosk.Model;
import org.vosk.Recognizer;

import java.io.IOException;

/** A recognition session (one player). Not thread-safe: use from a single thread only. */
public final class Reconnaisseur implements AutoCloseable {
    public static final float CONFIANCE_MIN = 0.6f;
    private final Recognizer rec;
    private final short[] buf16 = new short[4096];

    public Reconnaisseur(Model model) throws IOException {
        rec = new Recognizer(model, 16000f, Grammaire.json());
        rec.setWords(true);
    }

    /** PCM 48 kHz mono -> 16 kHz (average of 3 samples = crude low-pass filter). Returns a command if Vosk detects the end of an utterance. */
    public String accepte48k(short[] pcm48) {
        int n = pcm48.length / 3;
        short[] out = n <= buf16.length ? buf16 : new short[n];
        for (int i = 0; i < n; i++) out[i] = (short) ((pcm48[3 * i] + pcm48[3 * i + 1] + pcm48[3 * i + 2]) / 3);
        return accepte16k(out, n);
    }

    public String accepte16k(short[] pcm16, int len) {
        return rec.acceptWaveForm(pcm16, len) ? ordre(rec.getResult()) : null;
    }

    /** End of utterance (silence): forces the result and resets. */
    public String fin() {
        String o = ordre(rec.getFinalResult());
        rec.reset();
        return o;
    }

    /** Extracts the first sufficiently confident command word from a Vosk JSON result. */
    static String ordre(String json) {
        try {
            String j = Grammaire.depuisNatif(json);
            if (Boolean.getBoolean("dune.voix.debug")) System.out.println("[dune_voix] " + j.replaceAll("\\s+", " "));
            JsonObject o = JsonParser.parseString(j).getAsJsonObject();
            JsonArray res = o.has("result") ? o.getAsJsonArray("result") : null;
            if (res == null) return null;
            for (JsonElement e : res) {
                JsonObject w = e.getAsJsonObject();
                String mot = Grammaire.normalise(w.get("word").getAsString());
                float conf = w.has("conf") ? w.get("conf").getAsFloat() : 1f;
                if (Grammaire.ORDRES.contains(mot) && conf >= CONFIANCE_MIN) return mot;
            }
        } catch (RuntimeException ignored) { }
        return null;
    }

    @Override public void close() { rec.close(); }
}
