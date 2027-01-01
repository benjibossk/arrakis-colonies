package fr.dune.pillards;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.PlayerModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.HumanoidArmorLayer;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.resources.PlayerSkin;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import net.neoforged.neoforge.client.event.RenderArmEvent;
import net.neoforged.neoforge.client.event.RenderPlayerEvent;
import net.neoforged.neoforge.client.extensions.common.IClientItemExtensions;
import net.neoforged.neoforge.client.extensions.common.RegisterClientExtensionsEvent;

import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * The armour dune:&lt;faction&gt;_&lt;piece&gt; (and dunemm:stillsuit_&lt;piece&gt;) worn by anyone (players, armour stands, zombies...) is the outfit of the NPC of
 * that faction: relief/tenue_&lt;faction&gt;.json, cut by slot by tools/tenues_joueur.py. The flat vanilla armour is
 * replaced by an empty model, so neither its texture nor its glint is drawn.
 */
final class TenueJoueur<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final Pattern PIECE = Pattern.compile(
        "(?:dune:(?!stillsuit)|dunemm:(?=stillsuit))"
            + "((?:atreides|harkonnen|corrino|fremen|smugglers|bene_gesserit)_(?:recruit|trooper|elite|champion)|atreides|harkonnen|corrino|kaitain|salusa|fremen_war|fremen|smugglers|bene_gesserit|stillsuit"
            + "|fishspeaker|fishcommander|facedancer|tleilaxu|matre|matretrooper|rakispriest|tegveteran|nursery|signaller|skywatcher|weigher|suk_doctor|chz_luthier|chz_envoy|emperor|swordmaster_hk|swordmaster)_(helmet|chestplate|leggings|boots)");
    private static final EquipmentSlot[] SLOTS = {EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET, EquipmentSlot.HEAD};

    /** One armour piece, baked once per resource load for each arm width, and again without its drape if it has one. */
    private record Piece(EquipmentSlot slot, boolean fermee, CoucheRelief<?, ?> large, CoucheRelief<?, ?> mince,
                         CoucheRelief<?, ?> largeNu, CoucheRelief<?, ?> minceNu) {}

    private static final Map<Item, Piece> PIECES = new IdentityHashMap<>();
    private static HumanoidModel<LivingEntity> vide;

    private final boolean mince;

    private TenueJoueur(RenderLayerParent<T, M> parent, boolean mince) {
        super(parent);
        this.mince = mince;
    }

    /** The piece worn in this slot, null if it is not one of ours. */
    private static Piece portee(LivingEntity e, EquipmentSlot slot) {
        ItemStack s = e.getItemBySlot(slot);
        if (s.isEmpty()) return null;
        Piece p = PIECES.get(s.getItem());
        return p != null && p.slot == slot ? p : null;
    }

    // ------------------------------------------------------------------ registration

    static void objets(RegisterClientExtensionsEvent e) {
        var ext = new IClientItemExtensions() {
            @Override
            public HumanoidModel<?> getHumanoidArmorModel(LivingEntity who, ItemStack stack, EquipmentSlot slot, HumanoidModel<?> original) {
                return PIECES.containsKey(stack.getItem()) ? vide() : original;   // relief unreadable: flat armour rather than nothing
            }
        };
        for (var o : BuiltInRegistries.ITEM.entrySet()) {
            var cle = o.getKey().location();
            if (PIECE.matcher(cle.toString()).matches()) e.registerItem(ext, o.getValue());
        }
    }

    private static HumanoidModel<LivingEntity> vide() {
        if (vide == null) {
            var mesh = new MeshDefinition();
            for (String os : new String[]{"head", "hat", "body", "right_arm", "left_arm", "right_leg", "left_leg"})
                mesh.getRoot().addOrReplaceChild(os, CubeListBuilder.create(), PartPose.ZERO);
            vide = new HumanoidModel<>(LayerDefinition.create(mesh, 16, 16).bakeRoot());
        }
        return vide;
    }

    /** The parts of one slot; on slim arms the generator gives another place and width to what surrounds the arm. */
    private static JsonObject extraire(JsonObject tenue, String slot, boolean mince, boolean drape) {
        var parts = new JsonArray();
        for (var el : tenue.getAsJsonArray("parts")) {
            var p = el.getAsJsonObject();
            if (!p.get("slot").getAsString().equals(slot) || !drape && p.has("drape")) continue;
            if (mince && p.has("slim")) {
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
        r.add("texture", tenue.get("texture"));
        r.add("parts", parts);
        return r;
    }

    private static void cuire() {
        PIECES.clear();
        var lues = new java.util.HashMap<String, JsonObject>();
        for (var o : BuiltInRegistries.ITEM.entrySet()) {
            var cle = o.getKey().location();
            var m = PIECE.matcher(cle.toString());
            if (!m.matches()) continue;
            String nom = "tenue_" + m.group(1), slot = m.group(2);
            try {
                var tenue = lues.get(nom);
                if (tenue == null) lues.put(nom, tenue = DunePillards.lire(nom));
                var texture = DunePillards.id("textures/relief/" + nom + ".png");
                var lueur = DunePillards.id("textures/relief/" + nom + "_lueur.png");
                if (Minecraft.getInstance().getResourceManager().getResource(lueur).isEmpty()) lueur = null;
                var ou = switch (slot) {
                    case "helmet" -> EquipmentSlot.HEAD;
                    case "chestplate" -> EquipmentSlot.CHEST;
                    case "leggings" -> EquipmentSlot.LEGS;
                    default -> EquipmentSlot.FEET;
                };
                CoucheRelief<?, ?> large = new CoucheRelief<>(null, extraire(tenue, slot, false, true), texture, lueur);
                CoucheRelief<?, ?> mince = ou == EquipmentSlot.CHEST ? new CoucheRelief<>(null, extraire(tenue, slot, true, true), texture, lueur) : large;
                CoucheRelief<?, ?> largeNu = large, minceNu = mince;
                if (ou == EquipmentSlot.CHEST && tenue.getAsJsonArray("parts").asList().stream().anyMatch(q -> q.getAsJsonObject().has("drape"))) {
                    largeNu = new CoucheRelief<>(null, extraire(tenue, slot, false, false), texture, lueur);
                    minceNu = new CoucheRelief<>(null, extraire(tenue, slot, true, false), texture, lueur);
                }
                PIECES.put(o.getValue(), new Piece(ou, tenue.get("closed").getAsBoolean(), large, mince, largeNu, minceNu));
            } catch (Exception ex) {
                DunePillards.LOG.warn("Outfit {} unreadable, flat armour kept: {}", cle, ex.toString());
            }
        }
    }

    /** After the vanilla armour layer of every renderer that has one. */
    @SuppressWarnings({"unchecked", "rawtypes"})
    static void couches(EntityRenderersEvent.AddLayers e) {
        cuire();
        var vus = Collections.newSetFromMap(new IdentityHashMap<Object, Boolean>());
        int n = 0;
        for (var skin : e.getSkins())
            if (e.getSkin(skin) instanceof LivingEntityRenderer lr && vus.add(lr)) n += poser(lr, skin == PlayerSkin.Model.SLIM);
        for (var type : BuiltInRegistries.ENTITY_TYPE)
            if (e.getRenderer((EntityType) type) instanceof LivingEntityRenderer lr && vus.add(lr)) n += poser(lr, false);
        DunePillards.LOG.info("{} House armour pieces in relief, on {} renderers", PIECES.size(), n);
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static int poser(LivingEntityRenderer lr, boolean mince) {
        if (!(lr.getModel() instanceof HumanoidModel)) return 0;
        try {
            var f = LivingEntityRenderer.class.getDeclaredField("layers");
            f.setAccessible(true);
            List couches = (List) f.get(lr);
            for (int i = 0; i < couches.size(); i++)
                if (couches.get(i) instanceof HumanoidArmorLayer) { couches.add(i + 1, new TenueJoueur(lr, mince)); return 1; }
        } catch (ReflectiveOperationException ex) {
            DunePillards.LOG.warn("House armour not drawn on {}: {}", lr.getClass().getName(), ex.toString());
        }
        return 0;
    }

    // ------------------------------------------------------------------ drawing

    /** Like vanilla armour, still visible on an invisible wearer. */
    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        // a jubba covers the scarf and the drape of the stillsuit (tools/drape_fremen.py)
        boolean nu = e instanceof net.minecraft.world.entity.player.Player j && Manteau.look(j) != 0;
        if (getParentModel() instanceof PlayerModel<?> m && !e.isInvisible()) doublure(m, pose, buf, light, e);
        for (var slot : SLOTS) {
            var p = portee(e, slot);
            if (p != null) (nu ? mince ? p.minceNu : p.largeNu : mince ? p.mince : p.large).dessiner(getParentModel(), pose, buf, light, e, swing, amount, age,
                e.getItemBySlot(slot).hasFoil());
        }
    }

    private static final ResourceLocation BLANC = ResourceLocation.withDefaultNamespace("textures/misc/white.png");
    private static final int TISSU = 0xFF1E1B19;

    /** A dark lining over the skin, or its colours show between the plates (neck, hips, hands). */
    private static void doublure(PlayerModel<?> m, PoseStack pose, MultiBufferSource buf, int light, LivingEntity e) {
        var tete = portee(e, EquipmentSlot.HEAD);
        if (tete != null && tete.fermee) doubler(m.head, 0.08F, pose, buf, light);
        if (portee(e, EquipmentSlot.CHEST) != null) {
            doubler(m.body, -0.12F, pose, buf, light);
            doubler(m.leftArm, -0.12F, pose, buf, light);
            doubler(m.rightArm, -0.12F, pose, buf, light);
        }
        if (portee(e, EquipmentSlot.LEGS) != null) {
            doubler(m.leftLeg, -0.12F, pose, buf, light);
            doubler(m.rightLeg, -0.12F, pose, buf, light);
        }
    }

    /** dy, in pixels: a part grows from its joint, so its end there would stay in the plane of the skin and flicker. */
    private static void doubler(ModelPart os, float dy, PoseStack pose, MultiBufferSource buf, int light) {
        float x = os.xScale, y = os.yScale, z = os.zScale, h = os.y;
        os.xScale = x * 1.02F; os.yScale = y * 1.02F; os.zScale = z * 1.03F; os.y = h + dy;
        os.render(pose, buf.getBuffer(RenderType.entityCutoutNoCull(BLANC)), light, OverlayTexture.NO_OVERLAY, TISSU);
        os.xScale = x; os.yScale = y; os.zScale = z; os.y = h;
    }

    private static java.lang.reflect.Field cape;
    private static boolean sansCape;

    /** PlayerModel.cloak is private. */
    static ModelPart cape(PlayerModel<?> m) {
        if (sansCape) return null;
        try {
            if (cape == null) {
                cape = PlayerModel.class.getDeclaredField("cloak");
                cape.setAccessible(true);
            }
            return (ModelPart) cape.get(m);
        } catch (ReflectiveOperationException ex) {
            sansCape = true;
            DunePillards.LOG.warn("Player cape not hidden under House armour: {}", ex.toString());
            return null;
        }
    }

    /** What the outfit replaces on the skin; PlayerRenderer sets these flags again before every player. */
    static void avant(RenderPlayerEvent.Pre ev) {
        var e = ev.getEntity();
        PlayerModel<?> m = ev.getRenderer().getModel();
        var tete = portee(e, EquipmentSlot.HEAD);
        if (tete != null && tete.fermee) m.hat.visible = false;
        if (portee(e, EquipmentSlot.CHEST) != null) {
            m.jacket.visible = m.leftSleeve.visible = m.rightSleeve.visible = false;
            var cape = cape(m);
            if (cape != null) cape.visible = false;   // the outfit has its own cape or backpack
        }
        if (portee(e, EquipmentSlot.LEGS) != null && portee(e, EquipmentSlot.FEET) != null)
            m.leftPants.visible = m.rightPants.visible = false;
    }

    /** First person: the sleeve and the gauntlet over the bare hand, which vanilla still draws. */
    static void main(RenderArmEvent ev) {
        var e = ev.getPlayer();
        var p = portee(e, EquipmentSlot.CHEST);
        if (p == null || ev.isCanceled()) return;
        boolean fin = e.getSkin().model() == PlayerSkin.Model.SLIM;
        (fin ? p.mince : p.large).bras(ev.getPoseStack(), ev.getMultiBufferSource(), ev.getPackedLight(),
            ev.getArm() == HumanoidArm.RIGHT, e.getItemBySlot(EquipmentSlot.CHEST).hasFoil());
    }
}
