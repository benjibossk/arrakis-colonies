package fr.dune.pillards;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeDeformation;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;

import java.util.ArrayList;
import java.util.List;

/** Pieces decrites en JSON, accrochees aux os du modele humanoide du pillard. */
class CoucheRelief<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final String[] OS = {"head", "body", "right_arm", "left_arm", "right_leg", "left_leg"};
    private record Tissu(ModelPart part, String anim, float force, float repos) {}

    private final ModelPart racine;
    private final List<Tissu> tissus = new ArrayList<>();
    private final List<ModelPart> plis = new ArrayList<>();      // bottom of a long cape, hanging from its hinge
    private final List<ModelPart> epaules = new ArrayList<>();   // pauldrons, hidden in first person
    private final ResourceLocation texture, lueur;

    CoucheRelief(RenderLayerParent<T, M> parent, JsonObject json, ResourceLocation texture, ResourceLocation lueur) {
        super(parent);
        this.texture = texture;
        this.lueur = lueur;
        JsonArray parts = json.getAsJsonArray("parts");
        racine = cuire(json);
        for (int i = 0; i < parts.size(); i++) {
            var p = parts.get(i).getAsJsonObject();
            var part = racine.getChild(p.get("bone").getAsString()).getChild("p" + i);
            if (p.get("bone").getAsString().endsWith("_arm") && !p.has("shell") && epauliere(p)) epaules.add(part);
            if (p.has("pli")) plis.add(part.getChild("bas"));
            if (!p.has("anim")) continue;
            tissus.add(new Tissu(part, p.get("anim").getAsString(), p.get("force").getAsFloat(), part.xRot));
        }
    }

    /** Sits on the shoulder and stops above the forearm. A piece that starts as high but runs down the arm is a sleeve. */
    private static boolean epauliere(JsonObject p) {
        var box = p.getAsJsonArray("boxes").get(0).getAsJsonObject();
        float haut = p.getAsJsonArray("pos").get(1).getAsFloat() + box.getAsJsonArray("from").get(1).getAsFloat();
        return haut < 1.5f && haut + box.getAsJsonArray("size").get(1).getAsFloat() < 7;
    }

    static ModelPart cuire(JsonObject json) {
        var mesh = new MeshDefinition();
        for (String os : OS) mesh.getRoot().addOrReplaceChild(os, CubeListBuilder.create(), PartPose.ZERO);
        JsonArray parts = json.getAsJsonArray("parts");
        for (int i = 0; i < parts.size(); i++) {
            var p = parts.get(i).getAsJsonObject();
            var cubes = CubeListBuilder.create();
            // "pli" [y, z]: the boxes hang from a hinge inside the part, turned by dessiner() against the bend of the body
            float[] pli = p.has("pli") ? f(p, "pli") : null;
            float py = pli == null ? 0f : pli[0], pz = pli == null ? 0f : pli[1];
            for (var b : p.getAsJsonArray("boxes")) {
                var o = b.getAsJsonObject();
                float[] uv = f(o, "uv"), f = f(o, "from"), s = f(o, "size"), g = f(o, "grow");
                cubes.texOffs((int) uv[0], (int) uv[1])
                    .addBox(f[0], f[1] - py, f[2] - pz, s[0], s[1], s[2], new CubeDeformation(g[0], g[1], g[2]));
            }
            float[] pos = f(p, "pos"), rot = f(p, "rot");
            var part = mesh.getRoot().getChild(p.get("bone").getAsString()).addOrReplaceChild("p" + i,
                pli == null ? cubes : CubeListBuilder.create(),
                PartPose.offsetAndRotation(pos[0], pos[1], pos[2],
                    rot[0] * Mth.DEG_TO_RAD, rot[1] * Mth.DEG_TO_RAD, rot[2] * Mth.DEG_TO_RAD));
            if (pli != null) part.addOrReplaceChild("bas", cubes, PartPose.offset(0f, py, pz));
        }
        float[] t = f(json, "texture");
        return LayerDefinition.create(mesh, (int) t[0], (int) t[1]).bakeRoot();
    }

    private static float[] f(JsonObject o, String cle) {
        var a = o.getAsJsonArray(cle);
        var r = new float[a.size()];
        for (int i = 0; i < r.length; i++) r[i] = a.get(i).getAsFloat();
        return r;
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        if (!e.isInvisible()) dessiner(getParentModel(), pose, buf, light, e, swing, amount, age, false);
    }

    /** Same drawing on any humanoid model: the outfits worn by players share their baked parts between renderers. */
    void dessiner(HumanoidModel<?> m, PoseStack pose, MultiBufferSource buf, int light, LivingEntity e,
                  float swing, float amount, float age, boolean enchante) {
        racine.getChild("head").copyFrom(m.head);
        racine.getChild("body").copyFrom(m.body);
        racine.getChild("right_arm").copyFrom(m.rightArm);
        racine.getChild("left_arm").copyFrom(m.leftArm);
        racine.getChild("right_leg").copyFrom(m.rightLeg);
        racine.getChild("left_leg").copyFrom(m.leftLeg);
        float a = Math.min(amount, 1f);
        for (var p : plis) p.xRot = -m.body.xRot;     // crouching: the chest bends, the cloth below the hinge keeps falling
        for (var t : tissus) {
            float brise = Mth.sin(age * .07f + e.getId()) * .025f;
            t.part.xRot = t.repos + t.force * (t.anim.equals("cape")
                ? a * .9f + brise + .02f
                : Math.abs(Mth.cos(swing * .6662f)) * 1.1f * a + brise);
        }
        dessiner(pose, buf.getBuffer(RenderType.entityCutoutNoCull(texture)), light,
            LivingEntityRenderer.getOverlayCoords(e, 0f), m.young);
        if (lueur != null)
            dessiner(pose, buf.getBuffer(RenderType.eyes(lueur)), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, m.young);
        if (enchante)
            dessiner(pose, buf.getBuffer(RenderType.entityGlintDirect()), light, OverlayTexture.NO_OVERLAY, m.young);
    }

    /** First person: one arm alone, at the pose of the vanilla hand, without what sits above the shoulder. */
    void bras(PoseStack pose, MultiBufferSource buf, int light, boolean droit, boolean enchante) {
        var os = racine.getChild(droit ? "right_arm" : "left_arm");
        os.setPos(droit ? -5f : 5f, 2f, 0f);
        os.setRotation(0f, 0f, droit ? .1f : -.1f);
        for (var p : epaules) p.visible = false;
        os.render(pose, buf.getBuffer(RenderType.entityCutoutNoCull(texture)), light, OverlayTexture.NO_OVERLAY);
        if (enchante) os.render(pose, buf.getBuffer(RenderType.entityGlintDirect()), light, OverlayTexture.NO_OVERLAY);
        for (var p : epaules) p.visible = true;
    }

    /** Enfant : memes proportions que AgeableListModel (tete x0.75, corps x0.5), sinon le relief flotte autour du corps. */
    private void dessiner(PoseStack pose, VertexConsumer vc, int light, int overlay, boolean enfant) {
        if (!enfant) {
            racine.render(pose, vc, light, overlay);
            return;
        }
        pose.pushPose();
        pose.scale(.75f, .75f, .75f);
        pose.translate(0f, 1f, 0f);
        racine.getChild("head").render(pose, vc, light, overlay);
        pose.popPose();
        pose.pushPose();
        pose.scale(.5f, .5f, .5f);
        pose.translate(0f, 1.5f, 0f);
        for (String os : OS) if (!os.equals("head")) racine.getChild(os).render(pose, vc, light, overlay);
        pose.popPose();
    }
}
