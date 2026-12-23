package fr.dune.pillards;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.BlockEntityWithoutLevelRenderer;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.world.item.ItemDisplayContext;
import net.minecraft.world.item.ItemStack;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/** Objets dessines par le mod : drapeaux (mat_, etendard_, fanion_) et armes en couches (relief/arme_<nom>.json). */
class RenduObjets extends BlockEntityWithoutLevelRenderer {
    private record Arme(ModelPart modele, ResourceLocation texture, ResourceLocation lueur, float longueur, float bas, boolean fusil) {}
    private final Map<String, Optional<Arme>> armes = new HashMap<>();

    RenduObjets() {
        super(Minecraft.getInstance().getBlockEntityRenderDispatcher(), Minecraft.getInstance().getEntityModels());
    }

    void vider() { armes.clear(); }

    @Override
    public void onResourceManagerReload(ResourceManager rm) { vider(); }

    private static Optional<Arme> charger(String nom) {
        try {
            var j = DunePillards.lire("arme_" + nom);
            var lueur = DunePillards.id("textures/relief/arme_" + nom + "_lueur.png");
            boolean brille = Minecraft.getInstance().getResourceManager().getResource(lueur).isPresent();
            return Optional.of(new Arme(CoucheRelief.cuire(j), DunePillards.id("textures/relief/arme_" + nom + ".png"),
                brille ? lueur : null, j.get("longueur").getAsFloat(),
                j.has("bas") ? j.get("bas").getAsFloat() : 4, j.get("fusil").getAsBoolean()));
        } catch (Exception ex) {
            DunePillards.LOG.warn("Arme illisible {} : {}", nom, ex.toString());
            return Optional.empty();
        }
    }

    @Override
    public void renderByItem(ItemStack pile, ItemDisplayContext ctx, PoseStack pose, MultiBufferSource buf, int light, int overlay) {
        String nom = BuiltInRegistries.ITEM.getKey(pile.getItem()).getPath();
        if (nom.equals("crossbow")) nom = "fusil_harkonnen";
        pose.pushPose();
        pose.translate(.5f, .5f, .5f);
        int i = nom.indexOf('_');
        String type = i < 0 ? "" : nom.substring(0, i);
        if (type.equals("mat") || type.equals("etendard") || type.equals("fanion")) {
            float h = Drapeau.hauteur(type);
            switch (ctx) {
                case NONE, HEAD -> {}
                case GUI, FIXED, GROUND -> {
                    float s = .95f / h;
                    pose.translate(0, -.48f, 0);
                    pose.scale(s, s, s);
                }
                case FIRST_PERSON_LEFT_HAND, FIRST_PERSON_RIGHT_HAND -> {
                    float s = 1.5f / h;
                    pose.translate(0, -.45f, -.1f);
                    pose.scale(s, s, s);
                }
                default -> {                                      // en main, a la troisieme personne : hampe verticale
                    pose.mulPose(Axis.XP.rotationDegrees(90 - 6));
                    pose.translate(0, -.72f, 0);
                    type = "porte";
                }
            }
            Drapeau.dessiner(pose, buf, light, overlay, type, nom.substring(i + 1), 0);
        } else armes.computeIfAbsent(nom, RenduObjets::charger).ifPresent(a -> arme(a, ctx, pose, buf, light, overlay));
        pose.popPose();
    }

    private static void arme(Arme a, ItemDisplayContext ctx, PoseStack pose, MultiBufferSource buf, int light, int overlay) {
        switch (ctx) {
            case GUI, FIXED, GROUND -> {
                float s = 1.25f * 16 / a.longueur;
                if (ctx == ItemDisplayContext.GROUND) s *= .6f;
                pose.mulPose(Axis.ZP.rotationDegrees(-45));
                pose.mulPose(Axis.YP.rotationDegrees(a.fusil ? 90 : 25));
                pose.scale(s, s, s);
                pose.translate(0, -(a.longueur / 2 - a.bas) / 16, 0);
            }
            case FIRST_PERSON_LEFT_HAND, FIRST_PERSON_RIGHT_HAND -> {
                pose.translate(0, .12f, 0);
                pose.mulPose(Axis.XP.rotationDegrees(a.fusil ? -85 : -28));
                float t = a.fusil ? .65f : .52f; pose.scale(t, t, t);
            }
            // canon dans l'axe du bras (epaule en joue = vers l'avant)
            default -> {
                if (a.fusil) pose.mulPose(Axis.XP.rotationDegrees(-90));
                // models are drawn oversized; scale around the grip to fit a 1.8 block body
                float t = a.fusil ? .55f : .62f; pose.scale(t, t, t);
            }
        }
        pose.scale(1, -1, -1);                                    // les reliefs ont y vers le bas
        a.modele.render(pose, buf.getBuffer(RenderType.entityCutoutNoCull(a.texture)), light, overlay);
        if (a.lueur != null)
            a.modele.render(pose, buf.getBuffer(RenderType.eyes(a.lueur)), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY);
    }
}
