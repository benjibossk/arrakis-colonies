package fr.dune.voix;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Closed grammar of the Voice commands (must stay aligned with kubejs/server_scripts/dune_voix.js). */
public final class Grammaire {
    private Grammaire() {}

    /** Words submitted to Vosk. No accented/unaccented duplicates: both forms exist in the vocabulary and would split the confidence (0.5 each). */
    public static final List<String> MOTS = List.of(
            "arrête", "stop", "immobile", "halte",
            "lâche", "jette", "pose",
            "viens", "approche", "ici",
            "recule", "fuis", "arrière",
            "dors", "sommeil", "tombe");

    /** ASCII words recognised by /dune_voix_ordre (after normalisation). */
    public static final Set<String> ORDRES = Set.of(
            "arrete", "stop", "immobile", "halte", "lache", "jette", "pose", "viens", "approche", "ici",
            "recule", "fuis", "arriere", "dors", "sommeil", "tombe");

    public static String json() {
        StringBuilder sb = new StringBuilder("[");
        for (String m : MOTS) sb.append('"').append(m).append("\",");
        return versNatif(sb.append("\"[unk]\"]").toString());
    }

    /** JNA encodes Strings with the native charset (cp1252 on Windows) while Vosk expects UTF-8: we pre-encode. */
    public static String versNatif(String s) {
        try {
            java.nio.charset.Charset nat = java.nio.charset.Charset.forName(com.sun.jna.Native.getDefaultStringEncoding());
            if (nat.equals(java.nio.charset.StandardCharsets.UTF_8)) return s;
            return new String(s.getBytes(java.nio.charset.StandardCharsets.UTF_8), nat);
        } catch (RuntimeException e) { return s; }
    }

    /** Vosk returns UTF-8 that JNA decodes with the native charset: we correct it. */
    public static String depuisNatif(String s) {
        try {
            java.nio.charset.Charset nat = java.nio.charset.Charset.forName(com.sun.jna.Native.getDefaultStringEncoding());
            if (nat.equals(java.nio.charset.StandardCharsets.UTF_8)) return s;
            return new String(s.getBytes(nat), java.nio.charset.StandardCharsets.UTF_8);
        } catch (RuntimeException e) { return s; }
    }

    public static String normalise(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).trim();
    }
}
