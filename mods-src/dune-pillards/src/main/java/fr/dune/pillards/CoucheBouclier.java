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
import net.minecraft.world.entity.player.Player;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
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
    private static final float INFLATE_MOB = 2.3f;  // our people wear thicker reliefs

    private static final MethodHandle IRIS = iris();
    // look of the shell being drawn (render thread only): packs light it themselves, so it is deeper and denser there
    private static int lit = LightTexture.FULL_BRIGHT;
    private static float tint = 1, dense = 1;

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
        boolean shaders = shaders();
        lit = shaders ? light : LightTexture.FULL_BRIGHT;
        tint = shaders ? .45f : 1;
        dense = shaders ? 1.7f : 1;
        var vc = buf.getBuffer(shaders ? RenderType.entityTranslucent(TEXTURE)
            : RenderType.entityTranslucentEmissive(TEXTURE));
        float t = age / 20f, grow = e instanceof Player ? INFLATE : INFLATE_MOB;
        part(pose, vc, m.head, -4, -8, -4, 8, 8, 8, grow, t, hits, now);
        part(pose, vc, m.body, -4, 0, -2, 8, 12, 4, grow, t, hits, now);
        part(pose, vc, m.rightArm, -3, -2, -2, 4, 12, 4, grow - .05f, t, hits, now);
        part(pose, vc, m.leftArm, -1, -2, -2, 4, 12, 4, grow - .05f, t, hits, now);
        part(pose, vc, m.rightLeg, -2, 0, -2, 4, 12, 4, grow - .1f, t, hits, now);
        part(pose, vc, m.leftLeg, -2, 0, -2, 4, 12, 4, grow - .15f, t, hits, now);
    }

    /** Shader packs draw emissive layers as light sources, which bleaches the shell: Iris is optional, hence the lookup. */
    private static boolean shaders() {
        if (IRIS == null) return false;
        try {
            return (boolean) IRIS.invokeExact();
        } catch (Throwable e) {
            return false;
        }
    }

    private static MethodHandle iris() {
        try {
            var api = Class.forName("net.irisshaders.iris.api.v0.IrisApi");
            var instance = api.getMethod("getInstance").invoke(null);
            return MethodHandles.publicLookup().unreflect(api.getMethod("isShaderPackInUse")).bindTo(instance)
                .asType(MethodType.methodType(boolean.class));
        } catch (ReflectiveOperationException | LinkageError e) {
            return null;
        }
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
        float r = (.12f + .6f * rim * rim) * tint, g = (.42f + .45f * rim * rim) * tint, b = 1f;
        float a = (.25f + .27f * rim * rim + .05f * shimmer) * dense;
        if (hits != null)
            for (var h : hits) {
                float fade = 1 - (now - h.start()) / (float) h.duration();
                float dist = Mth.sqrt(at.distanceSquared(h.x(), h.y(), h.z()));
                float k = Mth.clamp((1 - dist / RADIUS) * 1.6f, 0, 1) * Mth.clamp(fade * 1.4f, 0, 1);
                if (k <= 0) continue;
                r = Mth.lerp(k, r, 1f);
                g = Mth.lerp(k, g, h.pierce() ? .05f : .2f);
                b = Mth.lerp(k, b, .08f);
                a = Mth.lerp(k, a, h.pierce() ? .85f : Math.max(a, .65f));
            }
        vc.addVertex(last.pose(), p.x / 16, p.y / 16, p.z / 16)
            .setColor(r, g, b, Mth.clamp(a, 0, 1))
            .setUv((at.x + at.z) / 32 + t * .07f, at.y / 32 - t * .21f)
            .setOverlay(OverlayTexture.NO_OVERLAY)
            .setLight(lit)
            .setNormal(last, normal.x, normal.y, normal.z);
    }
}
