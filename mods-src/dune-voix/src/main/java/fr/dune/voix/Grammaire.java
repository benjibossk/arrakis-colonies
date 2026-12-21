package fr.dune.voix;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Grammaire fermée des ordres de la Voix (doit rester alignée sur kubejs/server_scripts/dune_voix.js). */
public final class Grammaire {
    private Grammaire() {}

    /** Mots soumis à Vosk. Pas de doublon accentué/non accentué : les deux formes existent dans le vocabulaire et se partageraient la confiance (0,5 chacune). */
    public static final List<String> MOTS = List.of(
            "arrête", "stop", "immobile", "halte",
            "lâche", "jette", "pose",
            "viens", "approche", "ici",
            "recule", "fuis", "arrière",
            "dors", "sommeil", "tombe");

    /** Mots ASCII reconnus par /dune_voix_ordre (après normalisation). */
    public static final Set<String> ORDRES = Set.of(
            "arrete", "stop", "immobile", "halte", "lache", "jette", "pose", "viens", "approche", "ici",
            "recule", "fuis", "arriere", "dors", "sommeil", "tombe");

    public static String json() {
        StringBuilder sb = new StringBuilder("[");
        for (String m : MOTS) sb.append('"').append(m).append("\",");
        return versNatif(sb.append("\"[unk]\"]").toString());
    }

    /** JNA encode les String avec le charset natif (cp1252 sous Windows) alors que Vosk attend de l'UTF-8 : on pré-encode. */
    public static String versNatif(String s) {
        try {
            java.nio.charset.Charset nat = java.nio.charset.Charset.forName(com.sun.jna.Native.getDefaultStringEncoding());
            if (nat.equals(java.nio.charset.StandardCharsets.UTF_8)) return s;
            return new String(s.getBytes(java.nio.charset.StandardCharsets.UTF_8), nat);
        } catch (RuntimeException e) { return s; }
    }

    /** Vosk renvoie de l'UTF-8 que JNA décode avec le charset natif : on corrige. */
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
