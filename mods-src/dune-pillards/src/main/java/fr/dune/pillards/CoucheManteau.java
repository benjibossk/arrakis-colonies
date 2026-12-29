package fr.dune.pillards;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ElytraItem;

/** The jubba over whatever the player wears: relief/tenue_jubba.json (tools/tenue_jubba.py), the boxes of the Fremen NPC. */
final class CoucheManteau<T extends Player, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    /** [look - 1][slim][elytra]: look as in Manteau, the long back is left out over elytra. */
    private static final CoucheRelief<?, ?>[][][] CLOAKS = new CoucheRelief<?, ?>[Manteau.CLOTHS.length * 2][2][2];
    private static boolean ready;

    private final boolean slim;

    CoucheManteau(RenderLayerParent<T, M> parent, boolean slim) {
        super(parent);
        this.slim = slim;
    }

    static boolean ready() {
        return ready;
    }

    static boolean hood(int look) {
        return look % 2 == 0;
    }

    static void bake() {
        ready = false;
        try {
            var relief = DunePillards.lire("tenue_jubba");
            for (int look = 1; look <= CLOAKS.length; look++) {
                var cloth = Manteau.CLOTHS[(look - 1) / 2];
                var texture = DunePillards.id("textures/relief/tenue_" + cloth + ".png");
                for (int s = 0; s < 2; s++)
                    for (int w = 0; w < 2; w++)
                        CLOAKS[look - 1][s][w] = new CoucheRelief<>(null, parts(relief, hood(look), s == 1, w == 1), texture, null);
            }
            ready = true;
        } catch (Exception ex) {
            DunePillards.LOG.warn("Jubba unreadable, not drawn: {}", ex.toString());
        }
    }

    private static JsonObject parts(JsonObject relief, boolean hood, boolean slim, boolean elytra) {
        var parts = new JsonArray();
        for (var el : relief.getAsJsonArray("parts")) {
            var p = el.getAsJsonObject();
            var slot = p.get("slot").getAsString();
            if (!slot.equals("cloak") && !slot.equals(hood ? "hood_up" : "hood_down")) continue;
            if (elytra && p.has("anim") && p.get("anim").getAsString().equals("cape")) continue;
            if (slim && p.has("slim")) {
                p = p.deepCopy();
                var s = p.getAsJsonObject("slim");
                var b = p.getAsJsonArray("boxes").get(0).getAsJsonObject();
                p.add("pos", s.get("pos"));
                b.add("from", s.get("from"));
                b.add("grow", s.get("grow"));
            }
            parts.add(p);
        }
        var r = new JsonObject();
        r.add("texture", relief.get("texture"));
        r.add("parts", parts);
        return r;
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        int look = Manteau.look(e);
        if (!ready || look < 1 || look > CLOAKS.length || e.isInvisible()) return;
        boolean elytra = e.getItemBySlot(EquipmentSlot.CHEST).getItem() instanceof ElytraItem;
        CLOAKS[look - 1][slim ? 1 : 0][elytra ? 1 : 0].dessiner(getParentModel(), pose, buf, light, e, swing, amount, age, false);
    }

    /** First person: the lower sleeve, over the bare hand or the sleeve of the stillsuit. */
    static void sleeve(int look, boolean slim, PoseStack pose, MultiBufferSource buf, int light, boolean right) {
        if (ready && look >= 1 && look <= CLOAKS.length) CLOAKS[look - 1][slim ? 1 : 0][0].bras(pose, buf, light, right, false);
    }
}
