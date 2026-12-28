package fr.dune.pillards;

import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.entity.projectile.Projectile;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;
import net.neoforged.neoforge.attachment.AttachmentType;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.ProjectileImpactEvent;
import net.neoforged.neoforge.event.entity.living.LivingDeathEvent;
import net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent;
import net.neoforged.neoforge.event.tick.EntityTickEvent;
import net.neoforged.neoforge.event.tick.PlayerTickEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;
import net.neoforged.neoforge.registries.DeferredRegister;
import net.neoforged.neoforge.registries.NeoForgeRegistries;
import top.theillusivec4.curios.api.CuriosApi;
import top.theillusivec4.curios.api.SlotContext;
import top.theillusivec4.curios.api.type.capability.ICurioItem;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

/**
 * Holtzman shield, both sides: who has it on (synced to every client that sees the wearer), hit effects, and no arrow
 * left in the body after one of our shots. The combat rules stay in kubejs (server_scripts/dune_shield.js), which gives
 * its rule here and calls isOn, stop and pierce. Drawing and sounds are in BouclierClient.
 */
@Mod("dune_pillards")
public class Bouclier {
    /** Curios slot (data/dune_pillards/curios). */
    public static final String SLOT = "holtzman";
    /** Mobs with this entity tag have a shield up (dune_boss.js adds and removes it on the Warden). */
    public static final String TAG = "dune_shield";
    private static final org.slf4j.Logger LOG = com.mojang.logging.LogUtils.getLogger();
    private static final String MIGRATED = "dune_shield_worn_once";
    private static final String CUT = "dune_shield_cut_until";

    private static final DeferredRegister<AttachmentType<?>> ATTACHMENTS =
        DeferredRegister.create(NeoForgeRegistries.ATTACHMENT_TYPES, "dune_pillards");
    static final Supplier<AttachmentType<Boolean>> ON = ATTACHMENTS.register("shield_on",
        () -> AttachmentType.builder(() -> false).sync(ByteBufCodecs.BOOL.cast()).build());

    /** The belt is on the body: a player wearing it, or a mob that has had its shield up (it keeps the belt when it falls). */
    static final Supplier<AttachmentType<Boolean>> BELT = ATTACHMENTS.register("shield_belt",
        () -> AttachmentType.builder(() -> false).sync(ByteBufCodecs.BOOL.cast()).build());

    /** A player switched the shield off. Kept with the player, also after death. */
    private static final Supplier<AttachmentType<Boolean>> OFF = ATTACHMENTS.register("shield_off",
        () -> AttachmentType.builder(() -> false).serialize(com.mojang.serialization.Codec.BOOL, b -> b).copyOnDeath().build());

    /** The switch key was pressed. */
    public record Switch() implements CustomPacketPayload {
        static final Type<Switch> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath("dune_pillards", "shield_switch"));
        static final StreamCodec<io.netty.buffer.ByteBuf, Switch> CODEC = StreamCodec.unit(new Switch());

        @Override
        public Type<Switch> type() {
            return TYPE;
        }
    }

    /** A hit on a shield: point relative to the wearer's feet, world axes. */
    public record Impact(int entity, float x, float y, float z, boolean pierce) implements CustomPacketPayload {
        static final Type<Impact> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath("dune_pillards", "shield_impact"));
        static final StreamCodec<io.netty.buffer.ByteBuf, Impact> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, Impact::entity, ByteBufCodecs.FLOAT, Impact::x, ByteBufCodecs.FLOAT, Impact::y,
            ByteBufCodecs.FLOAT, Impact::z, ByteBufCodecs.BOOL, Impact::pierce, Impact::new);

        @Override
        public Type<Impact> type() {
            return TYPE;
        }
    }

    private record Shot(AbstractArrow arrow, LivingEntity target, int arrowsBefore) {}
    private static final List<Shot> SHOTS = new ArrayList<>();

    public Bouclier(IEventBus bus) {
        ATTACHMENTS.register(bus);
        bus.addListener((RegisterPayloadHandlersEvent e) -> e.registrar("1").optional()
            .playToClient(Impact.TYPE, Impact.CODEC, (p, ctx) -> BouclierClient.impact(p))
            .playToServer(Switch.TYPE, Switch.CODEC, (p, ctx) -> { if (ctx.player() instanceof ServerPlayer sp) toggle(sp); }));
        bus.addListener((FMLCommonSetupEvent e) -> e.enqueueWork(Bouclier::equipFromUse));
        var game = NeoForge.EVENT_BUS;
        game.addListener(Bouclier::sync);
        game.addListener(Bouclier::strapOn);
        game.addListener(EventPriority.LOWEST, Bouclier::death);
        game.addListener(EventPriority.LOWEST, Bouclier::shotHits);
        game.addListener(Bouclier::cleanShots);
        game.addListener(Bouclier::incoming);
        game.addListener(Durete::incoming);
        game.addListener(Bouclier::repair);
    }

    /** Right click puts the shield in its slot. */
    private static void equipFromUse() {
        if (item() == Items.AIR) return;
        CuriosApi.registerCurio(item(), new ICurioItem() {
            @Override
            public boolean canEquipFromUse(SlotContext ctx, ItemStack stack) {
                return true;
            }
        });
    }

    static Item item() {
        return BuiltInRegistries.ITEM.get(ResourceLocation.fromNamespaceAndPath("dune", "holtzman_shield"));
    }

    /** The shield in the player's slot, or an empty stack. Both sides. */
    static ItemStack worn(Player p) {
        var item = item();
        if (item == Items.AIR) return ItemStack.EMPTY;
        return CuriosApi.getCuriosInventory(p).flatMap(h -> h.findFirstCurio(item)).map(r -> r.stack()).orElse(ItemStack.EMPTY);
    }

    /** Worn out: it stays on the belt but gives no shield until it is repaired. */
    static boolean spent(ItemStack stack) {
        return stack.isDamageableItem() && stack.getDamageValue() >= stack.getMaxDamage();
    }

    /** Worn in its slot, switched on and not worn out (players), or carried by a mob / given by the entity tag. */
    public static boolean isOn(LivingEntity e) {
        var item = item();
        if (!e.isAlive() || item == Items.AIR) return false;
        if (e.getPersistentData().getLong(CUT) > e.level().getGameTime()) return false;
        if (e instanceof Player p)
            return !p.isSpectator() && !p.getData(OFF.get()) && up(worn(p));
        return e.getTags().contains(TAG) || e.getMainHandItem().is(item) || e.getOffhandItem().is(item);
    }

    /** A shield breaker (dune_breakers.js): no shield on this wearer for that many ticks. */
    public static void cut(LivingEntity e, int ticks) {
        e.getPersistentData().putLong(CUT, e.level().getGameTime() + ticks);
        e.setData(ON.get(), false);
    }

    private static boolean up(ItemStack stack) {
        return !stack.isEmpty() && !spent(stack);
    }

    // ---- switch and wear ----

    private static void say(Player p, String key, net.minecraft.ChatFormatting color) {
        p.displayClientMessage(Component.translatable("dune.shield." + key, Component.keybind("key.dune_pillards.shield"))
            .withStyle(color), true);
    }

    private static void toggle(ServerPlayer p) {
        if (!p.isAlive() || p.isSpectator() || p.getCooldowns().isOnCooldown(item())) return;
        var stack = worn(p);
        if (stack.isEmpty()) {
            say(p, "not_worn", net.minecraft.ChatFormatting.RED);
            return;
        }
        if (spent(stack)) {
            say(p, "spent", net.minecraft.ChatFormatting.RED);
            return;
        }
        p.getCooldowns().addCooldown(item(), 10);
        boolean off = !p.getData(OFF.get());
        p.setData(OFF.get(), off);
        p.setData(ON.get(), !off);
        say(p, off ? "off" : "on", off ? net.minecraft.ChatFormatting.GRAY : net.minecraft.ChatFormatting.AQUA);
    }

    /** Called by dune_shield.js when a shot reaches a player whose shield is down: says why, if one is worn. */
    public static boolean warnDown(LivingEntity e) {
        if (!(e instanceof ServerPlayer p)) return false;
        var stack = worn(p);
        if (stack.isEmpty()) return false;
        say(p, spent(stack) ? "spent" : "is_off", net.minecraft.ChatFormatting.RED);
        return true;
    }

    /** What the shield stops wears it, by the strength of the hit. At the end it falls, but the belt is not lost. */
    public static void wear(LivingEntity e, float amount) {
        if (!(e instanceof ServerPlayer p) || p.hasInfiniteMaterials()) return;
        var stack = worn(p);
        if (!stack.isDamageableItem() || spent(stack)) return;
        int max = stack.getMaxDamage(), before = stack.getDamageValue();
        int after = Math.min(max, before + Math.clamp(Math.round(amount), 1, 20));
        stack.setDamageValue(after);
        if (after >= max) {
            p.setData(ON.get(), false);
            say(p, "spent", net.minecraft.ChatFormatting.RED);
        } else if (before < max * .8 && after >= max * .8) {
            say(p, "low", net.minecraft.ChatFormatting.GOLD);
        }
    }

    /** Anvil: each plasteel sheet gives back a quarter of the shield. */
    private static void repair(net.neoforged.neoforge.event.AnvilUpdateEvent ev) {
        var shield = ev.getLeft();
        var sheets = ev.getRight();
        if (!shield.is(item()) || !shield.isDamaged()
            || !sheets.is(BuiltInRegistries.ITEM.get(ResourceLocation.fromNamespaceAndPath("dune", "plasteel_sheet")))) return;
        int each = Math.max(1, (shield.getMaxDamage() + 3) / 4);
        int used = Math.min(sheets.getCount(), (shield.getDamageValue() + each - 1) / each);
        var out = shield.copy();
        out.setDamageValue(Math.max(0, shield.getDamageValue() - used * each));
        ev.setOutput(out);
        ev.setMaterialCost(used);
        ev.setCost(used);
    }

    private static boolean synced(LivingEntity e) {
        return e.hasData(ON.get()) && e.getData(ON.get());
    }

    /** Sent only when the state changes; NeoForge also sends it to whoever starts seeing the wearer. */
    private static void sync(EntityTickEvent.Post ev) {
        if (!(ev.getEntity() instanceof LivingEntity e) || e.level().isClientSide() || (e.tickCount + e.getId()) % 5 != 0) return;
        boolean on = isOn(e);
        if (on != synced(e)) e.setData(ON.get(), on);
        boolean had = e.hasData(BELT.get()) && e.getData(BELT.get());
        boolean belt = e instanceof Player p ? !p.isSpectator() && !worn(p).isEmpty() : on || had;
        if (belt != had) e.setData(BELT.get(), belt);
    }

    private static void death(LivingDeathEvent ev) {
        var e = ev.getEntity();
        if (!e.level().isClientSide() && synced(e)) e.setData(ON.get(), false);
    }

    /** The first shield a player ever holds goes into its slot by itself, so that shields owned before keep working. */
    private static void strapOn(PlayerTickEvent.Post ev) {
        if (!(ev.getEntity() instanceof ServerPlayer p) || p.tickCount % 20 != 0 || p.isSpectator() || !p.isAlive()) return;
        var kept = p.getPersistentData().getCompound(Player.PERSISTED_NBT_TAG);
        var item = item();
        if (kept.getBoolean(MIGRATED) || item == Items.AIR) return;
        var curios = CuriosApi.getCuriosInventory(p).orElse(null);
        if (curios == null) return;
        var slot = curios.getStacksHandler(SLOT).orElse(null);
        if (slot == null || slot.getSlots() < 1) return;
        boolean worn = curios.findFirstCurio(item).isPresent();
        if (!worn) {
            var inventory = p.getInventory();
            ItemStack found = null;
            for (int i = 0; i < inventory.getContainerSize() && found == null; i++)
                if (inventory.getItem(i).is(item)) found = inventory.getItem(i);
            if (found == null || !slot.getStacks().getStackInSlot(0).isEmpty()) return;
            curios.setEquippedCurio(SLOT, 0, found.copy());
            found.setCount(0);
            p.displayClientMessage(Component.translatable("dune.shield.worn_auto",
                Component.keybind("key.dune_pillards.shield")), false);
        }
        kept.putBoolean(MIGRATED, true);
        p.getPersistentData().put(Player.PERSISTED_NBT_TAG, kept);
    }

    // ---- hits ----

    /** Says if the shield stops this hit completely. */
    @FunctionalInterface
    public interface Rule {
        boolean stops(LivingEntity victim, DamageSource source);
    }

    private static Rule rule;

    /** Called by dune_shield.js each time the scripts load. */
    public static void rule(Rule r) {
        rule = r;
    }

    /**
     * A stopped hit is cancelled before anything happens: no red flash, no knockback, no armour wear. The kubejs event
     * (beforeHurt) comes too late for that, it can only bring the damage down to 0.
     */
    private static void incoming(LivingIncomingDamageEvent ev) {
        var victim = ev.getEntity();
        if (rule == null || victim.level().isClientSide() || !isOn(victim)) return;
        var source = ev.getSource();
        try {
            if (!rule.stops(victim, source)) return;
        } catch (RuntimeException ex) {
            LOG.error("Shield rule failed", ex);
            return;
        }
        ev.setCanceled(true);
        wear(victim, ev.getAmount());
        // a cancelled hit angers nobody by itself: the wearer still knows who attacked
        if (!(victim instanceof Player) && source.getEntity() instanceof LivingEntity foe && foe != victim)
            victim.setLastHurtByMob(foe);
    }

    /** A shot or a fast blow is stopped: red patch where it lands. */
    public static void stop(LivingEntity victim, Entity cause) {
        send(victim, cause, false);
    }

    /** A slow blade goes through. */
    public static void pierce(LivingEntity victim, Entity cause) {
        send(victim, cause, true);
    }

    private static void send(LivingEntity victim, Entity cause, boolean pierce) {
        if (victim.level().isClientSide()) return;
        var at = point(victim, cause).subtract(victim.position());
        PacketDistributor.sendToPlayersTrackingEntityAndSelf(victim,
            new Impact(victim.getId(), (float) at.x, (float) at.y, (float) at.z, pierce));
    }

    private static Vec3 point(LivingEntity victim, Entity cause) {
        AABB box = victim.getBoundingBox();
        if (cause == null) return victim.position().add(0, victim.getBbHeight() * .65, 0);
        Vec3 from, to;
        if (cause instanceof Projectile) {
            var motion = cause.getDeltaMovement();
            from = cause.position().subtract(motion);
            to = cause.position().add(motion.scale(2));
        } else if (cause instanceof LivingEntity attacker) {
            from = attacker.getEyePosition();
            to = from.add(attacker.getLookAngle().scale(6));
        } else {
            from = to = cause.position();
        }
        var origin = from;
        return box.inflate(.1).clip(from, to).orElseGet(() -> new Vec3(Math.clamp(origin.x, box.minX, box.maxX),
            Math.clamp(origin.y, box.minY, box.maxY), Math.clamp(origin.z, box.minZ, box.maxZ)));
    }

    // ---- no arrow left in the body after one of our shots ----

    /** Same test as the client (Tirs): the shots it draws as a dart or a beam. A real arrow still sticks. */
    private static boolean ours(AbstractArrow arrow) {
        if (arrow.getTags().contains("dune_tir")) return true;
        if (!(arrow.getOwner() instanceof LivingEntity shooter)) return false;
        var weapon = BuiltInRegistries.ITEM.getKey(shooter.getMainHandItem().getItem());
        if (weapon.getNamespace().equals("dune") && weapon.getPath().startsWith("fusil_")) return true;
        if (shooter.getMainHandItem().is(Items.CROSSBOW)) return true;
        var type = BuiltInRegistries.ENTITY_TYPE.getKey(shooter.getType());
        return type.getNamespace().equals("minecolonies")
            && (type.getPath().contains("barbarian") || type.getPath().contains("norsemen"));
    }

    private static void shotHits(ProjectileImpactEvent ev) {
        if (ev.getProjectile() instanceof AbstractArrow arrow && !arrow.level().isClientSide()
            && ev.getRayTraceResult() instanceof EntityHitResult hit && hit.getEntity() instanceof LivingEntity target
            && ours(arrow))
            SHOTS.add(new Shot(arrow, target, target.getArrowCount()));
    }

    /** After the hit is resolved: the arrow count goes back, and a shot that bounced off disappears. */
    private static void cleanShots(ServerTickEvent.Post ev) {
        for (var s : SHOTS) {
            if (s.target.getArrowCount() > s.arrowsBefore) s.target.setArrowCount(s.arrowsBefore);
            if (s.arrow.isAlive()) s.arrow.discard();
        }
        SHOTS.clear();
    }
}
