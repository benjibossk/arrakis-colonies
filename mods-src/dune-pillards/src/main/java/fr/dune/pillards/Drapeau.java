package fr.dune.pillards;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelLayers;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/** Drapeaux des Maisons : la banniere du jeu (meme pied, meme forme, meme ondulation) avec la toile de la Maison.
 *  Repere : y vers le haut, bas du pied a l'origine, toile face a +z. */
final class Drapeau {
    static final Set<String> MAISONS = Set.of("harkonnen", "atreides", "fremen", "corrino", "contrebande", "bene_gesserit", "synoche", "guild");
    private static final ResourceLocation PIED = ResourceLocation.withDefaultNamespace("textures/entity/banner_base.png");
    /** Hauteur d'une banniere du jeu, en blocs. */
    private static final float HAUT = 1.84f;
    private static final Map<String, ResourceLocation> TOILES = new HashMap<>();
    private static ModelPart modele;

    private Drapeau() {}

    /** Les modeles sont recuits a chaque rechargement des ressources. */
    static void vider() { modele = null; }

    private static float echelle(String type) {
        return switch (type) { case "mat" -> 3f; case "fanion" -> .6f; case "porte" -> .8f; default -> 1f; };
    }

    /** Hauteur du pied ajoutee sous la banniere. */
    private static float rallonge(String type) {
        return switch (type) { case "mat" -> 2f; case "porte" -> 1.72f; default -> 0; };
    }

    static float hauteur(String type) { return rallonge(type) + HAUT * echelle(type); }

    static void dessiner(PoseStack pose, MultiBufferSource buf, int light, int overlay, String type, String maison, float graine) {
        if (!MAISONS.contains(maison)) return;
        if (modele == null) modele = Minecraft.getInstance().getEntityModels().bakeLayer(ModelLayers.BANNER);
        ModelPart pied = modele.getChild("pole"), barre = modele.getChild("bar"), toile = modele.getChild("flag");
        float s = echelle(type), r = rallonge(type), k = s * 2 / 3;
        var bois = buf.getBuffer(RenderType.entitySolid(PIED));
        if (r > 0) {                                             // le meme pied, etire jusqu'au sol
            float y = r / (42 / 16f);
            pose.pushPose();
            pose.translate(0, r * 12 / 42, 0);
            pose.scale(k, -y, -k);
            pied.render(pose, bois, light, overlay);
            pose.popPose();
        }
        pose.pushPose();
        pose.translate(0, r + s / 2, 0);
        pose.scale(k, -k, -k);
        pied.render(pose, bois, light, overlay);
        barre.render(pose, bois, light, overlay);
        float phase = ((Util.getMillis() / 50f + graine * 13) % 100) / 100;
        toile.xRot = (-.0125f + .01f * Mth.cos(Mth.TWO_PI * phase)) * Mth.PI;
        toile.y = -32;
        var tex = TOILES.computeIfAbsent(maison, m -> m.equals("synoche")                 ? ResourceLocation.fromNamespaceAndPath("dune", "textures/entity/banner/maison_synoche_toile.png")                 : DunePillards.id("textures/drapeau/toile_" + m + ".png"));
        toile.render(pose, buf.getBuffer(RenderType.entitySolid(tex)), light, overlay);
        pose.popPose();
    }
}
