package fr.dune.pillards;

import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.world.entity.LivingEntity;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * Head of one person: face, hair, House cloth or helmet wear, drawn over the outfit.
 * relief/_tetes.json (written by tools/tetes_dune.py) gives, for an outfit, a set of heads, and for each set and sex NB_TETES lists of
 * layers. The variant comes from the entity UUID: the same for every player and after a restart.
 */
final class CouchesTete<T extends LivingEntity, M extends HumanoidModel<T>> {
    /** one set of heads for one sex; the layers are read on first use */
    static final class Jeu<R> {
        private final List<List<String>> noms;
        private final List<List<R>> lus;

        private Jeu(List<List<String>> noms) {
            this.noms = noms;
            this.lus = new ArrayList<>(java.util.Collections.nCopies(noms.size(), null));
        }
    }

    private final JsonObject manifeste;                                    // null: outfits without head variants
    private final Function<String, CoucheRelief<T, M>> chargeur;
    private final Map<String, CoucheRelief<T, M>> parNom = new HashMap<>();   // a layer shared by several heads is loaded once

    CouchesTete(JsonObject manifeste, Function<String, CoucheRelief<T, M>> chargeur) {
        this.manifeste = manifeste;
        this.chargeur = chargeur;
    }

    /** set of heads for an outfit, or null when it has none (its own relief then holds the whole head) */
    Jeu<CoucheRelief<T, M>> jeu(String tenue, char sexe) {
        if (manifeste == null) return null;
        var nom = manifeste.getAsJsonObject("jeux").get(tenue);
        if (nom == null) return null;
        var noms = new ArrayList<List<String>>();
        for (var v : manifeste.getAsJsonObject("tetes").getAsJsonObject(nom.getAsString()).getAsJsonArray(String.valueOf(sexe))) {
            var l = new ArrayList<String>();
            for (var f : v.getAsJsonArray()) l.add(f.getAsString());
            noms.add(l);
        }
        return noms.isEmpty() ? null : new Jeu<>(noms);
    }

    void dessiner(Jeu<CoucheRelief<T, M>> j, PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                  float partial, float age, float yaw, float pitch) {
        // bits shifted so that the head does not follow the 0.95-1.05 body scale
        int v = Math.floorMod(e.getUUID().hashCode() >>> 11, DunePillards.NB_TETES) % j.noms.size();
        var couches = j.lus.get(v);
        if (couches == null) {
            couches = new ArrayList<>();
            for (String n : j.noms.get(v)) {
                if (!parNom.containsKey(n)) parNom.put(n, chargeur.apply(n));
                if (parNom.get(n) != null) couches.add(parNom.get(n));
            }
            j.lus.set(v, couches);
        }
        for (var c : couches) c.render(pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
    }

    /** heads of an entity type that always wears the same outfit (MineColonies raiders) */
    static final class Fixe<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
        private final CouchesTete<T, M> tetes;
        private final Jeu<CoucheRelief<T, M>> jeu;

        Fixe(RenderLayerParent<T, M> parent, CouchesTete<T, M> tetes, Jeu<CoucheRelief<T, M>> jeu) {
            super(parent);
            this.tetes = tetes;
            this.jeu = jeu;
        }

        @Override
        public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                           float partial, float age, float yaw, float pitch) {
            tetes.dessiner(jeu, pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
        }
    }
}
