package fr.dune.pillards;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import java.util.List;

/**
 * The shield as one more layer over the armour: a blue translucent shell following each limb, brighter at grazing
 * angles, red around the recent hits. The faces are cut in small quads so that a hit colours a local patch.
 */
final class CoucheBouclier<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final ResourceLocation TEXTURE = DunePillards.id("textures/entity/shield.png");
    private static final float CELL = 2f;          // pixels
    private static final float RADIUS = 7.5f;      // reach of a red patch, pixels
    private static final float INFLATE = 1.2f;     // the outer armour layer is at 1.0

    CoucheBouclier(RenderLayerParent<T, M> parent) {
        super(parent);
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        if (!BouclierClient.on(e) || e.isInvisible()) return;
        var m = getParentModel();
        if (m.young) return;
        var hits = BouclierClient.HITS.get(e);
        long now = System.currentTimeMillis();
        if (hits != null) hits.removeIf(h -> now - h.start() > h.duration());
        var vc = buf.getBuffer(RenderType.entityTranslucentEmissive(TEXTURE));
        float t = age / 20f;
        part(pose, vc, m.head, -4, -8, -4, 8, 8, 8, INFLATE, t, hits, now);
        part(pose, vc, m.body, -4, 0, -2, 8, 12, 4, INFLATE, t, hits, now);
        part(pose, vc, m.rightArm, -3, -2, -2, 4, 12, 4, INFLATE - .05f, t, hits, now);
        part(pose, vc, m.leftArm, -1, -2, -2, 4, 12, 4, INFLATE - .05f, t, hits, now);
        part(pose, vc, m.rightLeg, -2, 0, -2, 4, 12, 4, INFLATE - .1f, t, hits, now);
        part(pose, vc, m.leftLeg, -2, 0, -2, 4, 12, 4, INFLATE - .15f, t, hits, now);
    }

    private static void part(PoseStack pose, VertexConsumer vc, ModelPart part, float x, float y, float z,
                             float w, float h, float d, float grow, float t, List<BouclierClient.Hit> hits, long now) {
        // placement of the limb in model space, to measure the distance to the hits
        var local = new PoseStack();
        part.translateAndRotate(local);
        Matrix4f model = local.last().pose();
        pose.pushPose();
        part.translateAndRotate(pose);
        float x0 = x - grow, y0 = y - grow, z0 = z - grow;
        float sx = w + 2 * grow, sy = h + 2 * grow, sz = d + 2 * grow;
        var ox = new Vector3f(sx, 0, 0);
        var oy = new Vector3f(0, sy, 0);
        var oz = new Vector3f(0, 0, sz);
        face(pose, vc, model, new Vector3f(x0, y0, z0), ox, oy, new Vector3f(0, 0, -1), t, hits, now);
        face(pose, vc, model, new Vector3f(x0, y0, z0 + sz), ox, oy, new Vector3f(0, 0, 1), t, hits, now);
        face(pose, vc, model, new Vector3f(x0, y0, z0), oz, oy, new Vector3f(-1, 0, 0), t, hits, now);
        face(pose, vc, model, new Vector3f(x0 + sx, y0, z0), oz, oy, new Vector3f(1, 0, 0), t, hits, now);
        face(pose, vc, model, new Vector3f(x0, y0, z0), ox, oz, new Vector3f(0, -1, 0), t, hits, now);
        face(pose, vc, model, new Vector3f(x0, y0 + sy, z0), ox, oz, new Vector3f(0, 1, 0), t, hits, now);
        pose.popPose();
    }

    private static void face(PoseStack pose, VertexConsumer vc, Matrix4f model, Vector3f origin, Vector3f u, Vector3f v,
                             Vector3f normal, float t, List<BouclierClient.Hit> hits, long now) {
        int nu = Mth.ceil(u.length() / CELL), nv = Mth.ceil(v.length() / CELL);
        for (int i = 0; i < nu; i++)
            for (int j = 0; j < nv; j++) {
                vertex(pose, vc, model, origin, u, (float) i / nu, v, (float) j / nv, normal, t, hits, now);
                vertex(pose, vc, model, origin, u, (float) (i + 1) / nu, v, (float) j / nv, normal, t, hits, now);
                vertex(pose, vc, model, origin, u, (float) (i + 1) / nu, v, (float) (j + 1) / nv, normal, t, hits, now);
                vertex(pose, vc, model, origin, u, (float) i / nu, v, (float) (j + 1) / nv, normal, t, hits, now);
            }
    }

    private static void vertex(PoseStack pose, VertexConsumer vc, Matrix4f model, Vector3f origin, Vector3f u, float fu,
                               Vector3f v, float fv, Vector3f normal, float t, List<BouclierClient.Hit> hits, long now) {
        var p = new Vector3f(u).mul(fu).add(new Vector3f(v).mul(fv)).add(origin);   // pixels, in the limb
        var last = pose.last();
        var seen = last.pose().transformPosition(new Vector3f(p).div(16));          // relative to the camera
        var n = last.transformNormal(normal, new Vector3f());
        float rim = seen.lengthSquared() < 1e-6f ? 0 : 1 - Math.abs(n.dot(new Vector3f(seen).normalize()));
        var at = model.transformPosition(new Vector3f(p).div(16)).mul(16);          // pixels, in the body
        float shimmer = Mth.sin(at.y * .55f - t * 5f) * Mth.sin(at.x * .4f + at.z * .5f + t * 3f);
        float r = .25f + .6f * rim * rim, g = .55f + .38f * rim * rim, b = 1f;
        float a = .13f + .26f * rim * rim + .05f * shimmer;
        if (hits != null)
            for (var h : hits) {
                float fade = 1 - (now - h.start()) / (float) h.duration();
                float dist = Mth.sqrt(at.distanceSquared(h.x(), h.y(), h.z()));
                float k = Mth.clamp((1 - dist / RADIUS) * 1.6f, 0, 1) * Mth.clamp(fade * 1.4f, 0, 1);
                if (k <= 0) continue;
                r = Mth.lerp(k, r, 1f);
                g = Mth.lerp(k, g, h.pierce() ? .05f : .2f);
                b = Mth.lerp(k, b, .08f);
                a = Mth.lerp(k, a, h.pierce() ? .85f : .65f);
            }
        vc.addVertex(last.pose(), p.x / 16, p.y / 16, p.z / 16)
            .setColor(r, g, b, Mth.clamp(a, 0, 1))
            .setUv((at.x + at.z) / 32 + t * .07f, at.y / 32 - t * .21f)
            .setOverlay(OverlayTexture.NO_OVERLAY)
            .setLight(LightTexture.FULL_BRIGHT)
            .setNormal(last, normal.x, normal.y, normal.z);
    }
}
