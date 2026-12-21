package fr.dune.voix;

import org.junit.jupiter.api.*;
import org.vosk.Model;

import javax.sound.sampled.AudioInputStream;
import javax.sound.sampled.AudioSystem;
import java.io.File;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

/** WAV 16 kHz générés par Windows SAPI (voix fr-FR Hortense), suréchantillonnés en 48 kHz pour passer par le même chemin que les paquets SVC. */
class ReconnaisseurTest {
    static Model model;

    @BeforeAll static void charge() throws Exception { model = new Model(System.getProperty("dune.voix.model")); }
    @AfterAll static void libere() { if (model != null) model.close(); }

    static String reconnait(short[] pcm16) throws Exception {
        try (Reconnaisseur r = new Reconnaisseur(model)) {
            String o = null;
            for (int i = 0; i + 320 <= pcm16.length && o == null; i += 320) { // trames de 20 ms
                short[] f48 = new short[960];
                for (int j = 0; j < 960; j++) f48[j] = pcm16[i + j / 3];
                o = r.accepte48k(f48);
            }
            return o != null ? o : r.fin();
        }
    }

    static short[] lit(String nom) throws Exception {
        try (AudioInputStream in = AudioSystem.getAudioInputStream(new File(System.getProperty("dune.voix.wavdir"), nom + ".wav"))) {
            assertEquals(16000f, in.getFormat().getSampleRate());
            byte[] b = in.readAllBytes();
            short[] s = new short[b.length / 2];
            ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(s);
            short[] avecSilence = new short[s.length + 16000];
            System.arraycopy(s, 0, avecSilence, 0, s.length);
            return avecSilence;
        }
    }

    @Test void arrete() throws Exception { assertEquals("arrete", reconnait(lit("arrete"))); }
    @Test void viens() throws Exception { assertEquals("viens", reconnait(lit("viens"))); }
    @Test void recule() throws Exception { assertEquals("recule", reconnait(lit("recule"))); }
    @Test void dors() throws Exception { assertEquals("dors", reconnait(lit("dors"))); }
    @Test void lache() throws Exception { assertEquals("lache", reconnait(lit("lache"))); }

    @Test void silenceEtBruit() throws Exception {
        assertNull(reconnait(new short[32000]));
        Random rnd = new Random(1);
        short[] bruit = new short[32000];
        for (int i = 0; i < bruit.length; i++) bruit[i] = (short) (rnd.nextGaussian() * 300);
        assertNull(reconnait(bruit));
    }
}
