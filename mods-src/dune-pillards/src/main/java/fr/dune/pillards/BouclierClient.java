package fr.dune.pillards;

import net.minecraft.ChatFormatting;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import net.neoforged.neoforge.client.event.ModelEvent;
import net.neoforged.neoforge.client.event.RegisterGuiLayersEvent;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.client.gui.VanillaGuiLayers;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.ItemTooltipEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import org.lwjgl.glfw.GLFW;

import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.WeakHashMap;

/** Holtzman shield on screen: the shell over every humanoid, the red patches, the hum and the switching sounds. */
@Mod(value = "dune_pillards", dist = Dist.CLIENT)
public class BouclierClient {
    /** A recent hit: point in the humanoid model space (pixels, y down, neck at 0). */
    record Hit(float x, float y, float z, long start, boolean pierce) {
        long duration() { return pierce ? 1300 : 800; }
    }
    static final Map<Entity, List<Hit>> HITS = new WeakHashMap<>();
    private static final Map<Entity, Boolean> SEEN = new WeakHashMap<>();
    private static final Map<Entity, Hum> HUMS = new WeakHashMap<>();
    private static final int MAX_HUMS = 6;
    private static final double HUM_RANGE = 16;

    private static final SoundEvent SOUND_ON = sound("shield_on"), SOUND_LOOP = sound("shield_loop"),
        SOUND_HIT = sound("shield_hit"), SOUND_PIERCE = sound("shield_pierce"), SOUND_OFF = sound("shield_off");

    private static SoundEvent sound(String name) {
        return SoundEvent.createVariableRangeEvent(DunePillards.id(name));
    }

    public BouclierClient(IEventBus bus) {
        bus.addListener(EventPriority.LOWEST, BouclierClient::layers);   // after the relief outfits: drawn over them
        bus.addListener((ModelEvent.RegisterAdditional e) -> e.register(CoucheCeinture.MODEL));
        bus.addListener((RegisterKeyMappingsEvent e) -> e.register(KEY));
        bus.addListener((RegisterGuiLayersEvent e) -> e.registerAbove(VanillaGuiLayers.HOTBAR, DunePillards.id("shield"), BouclierClient::gauge));
        NeoForge.EVENT_BUS.addListener(BouclierClient::tick);
        NeoForge.EVENT_BUS.addListener(BouclierClient::tooltip);
    }

    private static final KeyMapping KEY = new KeyMapping("key.dune_pillards.shield", GLFW.GLFW_KEY_X, "key.categories.dune_pillards");

    private static void tooltip(ItemTooltipEvent ev) {
        if (!ev.getItemStack().is(Bouclier.item()) || ev.getItemStack().isEmpty()) return;
        ev.getToolTip().add(Component.translatable("dune.shield.tip_key", KEY.getTranslatedKeyMessage()).withStyle(ChatFormatting.GRAY));
        ev.getToolTip().add(Component.translatable("dune.shield.tip_wear").withStyle(ChatFormatting.GRAY));
    }

    /** Right of the hotbar, only while a shield is worn: the belt and what is left of it. Blue on, grey off, red when low. */
    private static void gauge(GuiGraphics g, DeltaTracker delta) {
        var mc = Minecraft.getInstance();
        var p = mc.player;
        if (p == null || mc.options.hideGui || p.isSpectator()) return;
        var stack = Bouclier.worn(p);
        if (stack.isEmpty()) return;
        float left = stack.isDamageableItem() ? 1 - (float) stack.getDamageValue() / stack.getMaxDamage() : 1;
        boolean on = on(p);
        int x = g.guiWidth() / 2 + 122, y = g.guiHeight() - 20, width = 40;
        int color = left <= .2f ? 0xFFE0402A : on ? 0xFF4FB4FF : 0xFF8A8F96;
        g.renderFakeItem(stack, x, y);
        int bx = x + 19, by = y + 9;
        g.fill(bx - 1, by - 1, bx + width + 1, by + 4, 0xC0101418);
        g.fill(bx, by, bx + Math.round(width * left), by + 3, color);
        var state = Component.translatable(left <= 0 ? "dune.shield.hud_spent" : on ? "dune.shield.hud_on" : "dune.shield.hud_off");
        g.pose().pushPose();
        g.pose().translate(bx, by - 7, 0);
        g.pose().scale(.65f, .65f, 1);
        g.drawString(mc.font, state, 0, 0, color, true);
        g.pose().popPose();
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static void layers(EntityRenderersEvent.AddLayers e) {
        var done = Collections.newSetFromMap(new IdentityHashMap<Object, Boolean>());
        for (var skin : e.getSkins())
            if (e.getSkin(skin) instanceof LivingEntityRenderer lr && done.add(lr)) add(lr);
        for (var type : BuiltInRegistries.ENTITY_TYPE) {
            if (e.getRenderer((EntityType) type) instanceof LivingEntityRenderer lr && done.add(lr)) add(lr);
        }
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    static void add(LivingEntityRenderer lr) {
        if (lr.getModel() instanceof HumanoidModel) {
            lr.addLayer(new CoucheCeinture(lr));
            lr.addLayer(new CoucheBouclier(lr));
        }
    }

    static boolean on(Entity e) {
        return e instanceof LivingEntity v && v.isAlive() && !v.isRemoved()
            && v.hasData(Bouclier.ON.get()) && v.getData(Bouclier.ON.get());
    }

    static boolean belt(Entity e) {
        return e instanceof LivingEntity && e.hasData(Bouclier.BELT.get()) && e.getData(Bouclier.BELT.get());
    }

    static void impact(Bouclier.Impact p) {
        var level = Minecraft.getInstance().level;
        if (level == null || !(level.getEntity(p.entity()) instanceof LivingEntity e)) return;
        var me = Minecraft.getInstance().player;
        if (me != null && e.distanceToSqr(me) < 24 * 24) Musique.combat();
        double yaw = e.yBodyRot * Mth.DEG_TO_RAD;
        double forward = p.x() * -Math.sin(yaw) + p.z() * Math.cos(yaw);
        double right = p.x() * -Math.cos(yaw) + p.z() * -Math.sin(yaw);
        float px = 32f / Math.max(.5f, e.getBbHeight());   // model pixels per block
        var list = HITS.computeIfAbsent(e, k -> new ArrayList<>());
        if (list.size() >= 4) list.remove(0);
        list.add(new Hit(Mth.clamp((float) -right * px, -7, 7), Mth.clamp(24 - p.y() * px, -7, 23),
            Mth.clamp((float) -forward * px, -3.5f, 3.5f), System.currentTimeMillis(), p.pierce()));
        play(p.pierce() ? SOUND_PIERCE : SOUND_HIT, e, .8f);
    }

    private static SoundSource source(Entity e) {
        return e instanceof Player ? SoundSource.PLAYERS : SoundSource.HOSTILE;
    }

    private static void play(SoundEvent sound, Entity e, float volume) {
        var random = e.level().getRandom();
        Minecraft.getInstance().getSoundManager().play(new SimpleSoundInstance(sound, source(e), volume,
            .95f + random.nextFloat() * .1f, RandomSource.create(), e.getX(), e.getY() + 1, e.getZ()));
    }

    /** Switching sounds on changes of the synced state, one quiet loop per wearer close by (the nearest first). */
    private static void tick(ClientTickEvent.Post ev) {
        var mc = Minecraft.getInstance();
        if (mc.level == null || mc.player == null) {
            SEEN.clear();
            HUMS.clear();
            HITS.clear();
            return;
        }
        if (mc.isPaused()) return;
        while (KEY.consumeClick())
            if (mc.getConnection() != null && mc.getConnection().hasChannel(Bouclier.Switch.TYPE))
                PacketDistributor.sendToServer(new Bouclier.Switch());
        HUMS.values().removeIf(h -> h.isStopped() || System.currentTimeMillis() - h.born > 2000 && !mc.getSoundManager().isActive(h));
        List<LivingEntity> close = new ArrayList<>();
        for (var e : mc.level.entitiesForRendering()) {
            if (!(e instanceof LivingEntity v)) continue;
            boolean now = on(v);
            var before = SEEN.put(v, now);
            if (before != null && before != now && v.distanceToSqr(mc.player) < HUM_RANGE * HUM_RANGE * 4)
                play(now ? SOUND_ON : SOUND_OFF, v, .6f);
            if (now && !HUMS.containsKey(v) && v.distanceToSqr(mc.player) < HUM_RANGE * HUM_RANGE) close.add(v);
        }
        close.sort(java.util.Comparator.comparingDouble(v -> v.distanceToSqr(mc.player)));
        for (var v : close) {
            if (HUMS.size() >= MAX_HUMS) break;
            var hum = new Hum(v);
            HUMS.put(v, hum);
            mc.getSoundManager().play(hum);
        }
    }

    private static final class Hum extends AbstractTickableSoundInstance {
        private final java.lang.ref.WeakReference<LivingEntity> wearer;
        final long born = System.currentTimeMillis();

        Hum(LivingEntity e) {
            super(SOUND_LOOP, source(e), SoundInstance.createUnseededRandom());
            wearer = new java.lang.ref.WeakReference<>(e);
            looping = true;
            delay = 0;
            volume = e == Minecraft.getInstance().player ? .12f : .25f;
            x = e.getX();
            y = e.getY() + 1;
            z = e.getZ();
        }

        @Override
        public void tick() {
            var e = wearer.get();
            var player = Minecraft.getInstance().player;
            if (e == null || player == null || !on(e) || e.level() != player.level()
                || e.distanceToSqr(player) > HUM_RANGE * HUM_RANGE * 2) {
                stop();
                return;
            }
            x = e.getX();
            y = e.getY() + 1;
            z = e.getZ();
        }
    }
}
