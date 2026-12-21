package fr.dune.pillards;

import com.google.gson.JsonObject;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.PlayerModel;
import net.minecraft.client.model.geom.builders.CubeDeformation;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.HumanoidMobRenderer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.item.BowItem;
import net.minecraft.world.item.ItemStack;
import net.neoforged.neoforge.client.event.RenderLivingEvent;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/** Renders as a soldier or civilian of a House the vanilla creatures named by our scripts (Fremen, merchants, Sardaukar). */
class PnjRenderer extends HumanoidMobRenderer<Mob, HumanoidModel<Mob>> {
    private static PnjRenderer moi;
    private static final Map<String, Optional<ResourceLocation>> TEXTURES = new HashMap<>();
    private static HumanoidModel.ArmPose poseAvant;

    PnjRenderer(EntityRendererProvider.Context c) {
        super(c, new HumanoidModel<>(LayerDefinition.create(PlayerModel.createMesh(CubeDeformation.NONE, false), 128, 64).bakeRoot()), .5f);
        model.hat.visible = false;
    }

    static void installer(EntityRendererProvider.Context c, JsonObject maisons) {
        TEXTURES.clear();
        moi = new PnjRenderer(c);
        DunePillards.habiller(moi, maisons);
    }

    /** Texture of an NPC, or null if it keeps its normal appearance. */
    private static ResourceLocation texture(LivingEntity e) {
        var t = e.getType();
        boolean husk = t == EntityType.HUSK;
        if (!husk && t != EntityType.VILLAGER && t != EntityType.WANDERING_TRADER || e.getCustomName() == null) return null;
        String nom = e.getCustomName().getString().toLowerCase(Locale.ROOT);
        int h = Math.floorMod(e.getUUID().hashCode() >> 3, 24);
        String cle;
        if (husk) {
            if (!nom.contains("sardaukar")) return null;
            cle = "dune_pillards:corrino/guardsardaukarmale1";
        } else {
            String m = nom.contains("fremen") ? "fremen" : nom.contains("atréide") ? "atreides"
                : nom.contains("harkonnen") ? "harkonnen" : nom.contains("contreband") ? "contrebande" : null;
            if (m == null) return null;
            boolean garde = m.equals("fremen") && t == EntityType.VILLAGER && h % 3 != 0;
            String metier = nom.contains("naib") || nom.contains("intendant") ? "noble" : garde ? "knight" : "citizen";
            cle = "minecolonies:" + m + "/" + metier + "male" + (garde ? 1 : 1 + h % 3) + "_" + "abdw".charAt(h / 6);
        }
        return TEXTURES.computeIfAbsent(cle, k -> {
            var id = ResourceLocation.parse(k.replace(":", ":textures/entity/citizen/") + ".png");
            if (Minecraft.getInstance().getResourceManager().getResource(id).isPresent()) return Optional.of(id);
            DunePillards.LOG.warn("Texture de PNJ absente : {}", id);
            return Optional.empty();
        }).orElse(null);
    }

    @Override
    public ResourceLocation getTextureLocation(Mob e) {
        var t = texture(e);
        return t == null ? DunePillards.id("textures/entity/citizen/corrino/guardsardaukarmale1.png") : t;
    }

    static void avant(RenderLivingEvent.Pre<?, ?> ev) {
        var e = ev.getEntity();
        if (moi != null && ev.getRenderer() != moi && e instanceof Mob mob && texture(e) != null) {
            ev.setCanceled(true);
            moi.render(mob, e.getYRot(), ev.getPartialTick(), ev.getPoseStack(), ev.getMultiBufferSource(), ev.getPackedLight());
            return;
        }
        // shooters: the server keeps the bow (the AI depends on it), the player sees a rifle
        if (tireur(e) && ev.getRenderer().getModel() instanceof HumanoidModel<?> m) {
            if (e.getMainHandItem().getItem() instanceof BowItem) {
                boolean harko = BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).getPath().contains("barbarian");
                var fusil = BuiltInRegistries.ITEM.get(ResourceLocation.fromNamespaceAndPath("dune", harko ? "fusil_maula" : "fusil_lasgun"));
                e.setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(fusil));
            }
            poseAvant = m.rightArmPose;
            m.rightArmPose = HumanoidModel.ArmPose.CROSSBOW_HOLD;
        }
    }

    static void apres(RenderLivingEvent.Post<?, ?> ev) {
        if (tireur(ev.getEntity()) && ev.getRenderer().getModel() instanceof HumanoidModel<?> m && poseAvant != null) {
            m.rightArmPose = poseAvant;
            poseAvant = null;
        }
    }

    private static boolean tireur(LivingEntity e) {
        var id = BuiltInRegistries.ENTITY_TYPE.getKey(e.getType());
        return id.getNamespace().equals("minecolonies") && id.getPath().contains("archer");
    }
}
