package fr.dune.pillards;

import com.mojang.logging.LogUtils;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.levelgen.Heightmap;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.entity.living.LivingDropsEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.entity.player.PlayerInteractEvent;
import net.neoforged.neoforge.event.level.BlockEvent;
import net.neoforged.neoforge.event.level.ExplosionEvent;
import net.neoforged.neoforge.items.IItemHandlerModifiable;
import org.slf4j.Logger;

/**
 * The grave of a player. MineColonies digs one for its citizens; here the same block takes what a player drops at death.
 * It is not written in the list of any colony, so nothing makes it decay and no undertaker comes for it.
 * Its owner or somebody of the same FTB team empties it with one click, inside a colony too.
 * When no grave can be placed, the things fall on the ground as before.
 */
@EventBusSubscriber(modid = "dune_pillards")
public final class Tombes {
    private static final Logger LOG = LogUtils.getLogger();
    private static final ResourceLocation BLOC = ResourceLocation.fromNamespaceAndPath("minecolonies", "blockminecoloniesgrave");
    private static final String CLE = "dune_grave";
    private static final int RAYON = 4;

    private Tombes() {}

    // ---------- at death ----------
    /** Last of all: Curios and the scripts have added what they drop. */
    @SubscribeEvent(priority = EventPriority.LOWEST)
    public static void mort(LivingDropsEvent e) {
        if (!(e.getEntity() instanceof ServerPlayer p) || e.getDrops().isEmpty()) return;
        List<ItemStack> objets = new ArrayList<>();
        for (ItemEntity it : e.getDrops()) if (!it.getItem().isEmpty()) objets.add(it.getItem().copy());
        if (objets.isEmpty()) return;
        try {
            BlockPos ou = creuser(p, objets);
            if (ou == null) return;
            e.setCanceled(true);
            CompoundTag t = new CompoundTag();
            t.putLong("pos", ou.asLong());
            t.putString("dim", p.serverLevel().dimension().location().toString());
            gardes(p).put(CLE, t);
            p.sendSystemMessage(Component.translatable("dune.grave.here", ou.getX(), ou.getY(), ou.getZ()).withStyle(net.minecraft.ChatFormatting.GOLD));
            LOG.info("grave of {} at {} {}: {} stacks", p.getGameProfile().getName(), t.getString("dim"), ou.toShortString(), objets.size());
        } catch (Exception ex) {
            LOG.error("no grave for {}, the things fall on the ground", p.getGameProfile().getName(), ex);
        }
    }

    /** Places the grave and fills it. Null, with the world as it was, when that cannot be done. */
    private static BlockPos creuser(ServerPlayer p, List<ItemStack> objets) throws Exception {
        var bloc = BuiltInRegistries.BLOCK.get(BLOC);
        ServerLevel n = p.serverLevel();
        BlockPos ou = bloc == Blocks.AIR ? null : place(n, p.blockPosition());
        if (ou == null) return null;
        var avant = n.getBlockState(ou);
        n.setBlock(ou, bloc.defaultBlockState(), 3);
        BlockEntity be = n.getBlockEntity(ou);
        try {
            if (be == null) throw new IllegalStateException("the grave has no inventory");
            var agrandir = be.getClass().getMethod("upgradeRackSize");
            for (int i = 0; i < 40 && coffre(be).getSlots() < objets.size(); i++) agrandir.invoke(be);
            var c = coffre(be);
            if (c.getSlots() < objets.size()) throw new IllegalStateException(c.getSlots() + " slots for " + objets.size() + " stacks");
            for (int i = 0; i < objets.size(); i++) c.setStackInSlot(i, objets.get(i).copy());
        } catch (Exception ex) {
            if (be != null) vider(be);   // or the block would drop a second copy
            n.setBlock(ou, avant, 3);
            throw ex;
        }
        CompoundTag t = new CompoundTag();
        t.putUUID("owner", p.getUUID());
        t.putString("name", p.getGameProfile().getName());
        be.getPersistentData().put(CLE, t);
        be.setChanged();
        return ou;
    }

    /** The nearest free block, on solid ground if there is any. Under the world: the surface above. */
    private static BlockPos place(ServerLevel n, BlockPos mort) {
        BlockPos base = mort;
        if (mort.getY() <= n.getMinBuildHeight()) base = n.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, mort);
        BlockPos pres = null, pose = null;
        double dPres = 1e9, dPose = 1e9;
        for (BlockPos q : BlockPos.betweenClosed(base.offset(-RAYON, -RAYON, -RAYON), base.offset(RAYON, RAYON, RAYON))) {
            if (q.getY() <= n.getMinBuildHeight() || q.getY() >= n.getMaxBuildHeight() - 1) continue;
            var s = n.getBlockState(q);
            if (!s.canBeReplaced() || s.hasBlockEntity()) continue;
            double d = q.distSqr(base);
            if (d < dPres) { dPres = d; pres = q.immutable(); }
            if (d < dPose && n.getBlockState(q.below()).isFaceSturdy(n, q.below(), net.minecraft.core.Direction.UP)) { dPose = d; pose = q.immutable(); }
        }
        return pose != null ? pose : pres;
    }

    // ---------- at the grave ----------
    private static CompoundTag marque(Level n, BlockPos pos) {
        if (!BuiltInRegistries.BLOCK.getKey(n.getBlockState(pos).getBlock()).equals(BLOC)) return null;
        BlockEntity be = n.getBlockEntity(pos);
        return be != null && be.getPersistentData().contains(CLE) ? be.getPersistentData().getCompound(CLE) : null;
    }

    /** First of all: MineColonies would refuse the click in a colony that is not ours. */
    @SubscribeEvent(priority = EventPriority.HIGHEST, receiveCanceled = true)
    public static void clic(PlayerInteractEvent.RightClickBlock e) {
        if (!(e.getEntity() instanceof ServerPlayer p)) return;
        CompoundTag t = marque(e.getLevel(), e.getPos());
        if (t == null) return;
        e.setCanceled(true);
        e.setCancellationResult(InteractionResult.SUCCESS);
        if (e.getHand() == InteractionHand.MAIN_HAND) reprendre(p, e.getPos(), t);
    }

    /** To break it is to take the things back; nobody else breaks it. */
    @SubscribeEvent(priority = EventPriority.HIGHEST, receiveCanceled = true)
    public static void casse(BlockEvent.BreakEvent e) {
        if (!(e.getPlayer() instanceof ServerPlayer p)) return;
        CompoundTag t = marque(p.serverLevel(), e.getPos());
        if (t == null) return;
        e.setCanceled(true);
        reprendre(p, e.getPos(), t);
    }

    @SubscribeEvent
    public static void explosion(ExplosionEvent.Detonate e) {
        e.getAffectedBlocks().removeIf(q -> marque(e.getLevel(), q) != null);
    }

    private static void reprendre(ServerPlayer p, BlockPos pos, CompoundTag t) {
        UUID a = t.getUUID("owner");
        String nom = t.getString("name");
        boolean sien = a.equals(p.getUUID());
        if (p.isSpectator()) return;
        if (!sien && !memeEquipe(a, p.getUUID())) {
            p.displayClientMessage(Component.translatable("dune.grave.other", nom), true);
            return;
        }
        ServerLevel n = p.serverLevel();
        BlockEntity be = n.getBlockEntity(pos);
        int reste = 0;
        try {
            var c = coffre(be);
            for (int i = 0; i < c.getSlots(); i++) {
                ItemStack s = c.getStackInSlot(i).copy();
                if (s.isEmpty()) continue;
                c.setStackInSlot(i, ItemStack.EMPTY);   // out of the grave first: never two copies
                if (!sien || !habiller(p, s)) p.getInventory().add(s);
                if (!s.isEmpty()) { c.setStackInSlot(i, s); reste++; }
            }
        } catch (Exception ex) {
            LOG.error("the grave at {} does not open", pos.toShortString(), ex);
            return;
        }
        p.inventoryMenu.broadcastChanges();
        if (reste > 0) {
            be.setChanged();
            p.sendSystemMessage(Component.translatable("dune.grave.full"));
            return;
        }
        n.removeBlock(pos, false);
        ServerPlayer lui = sien ? p : n.getServer().getPlayerList().getPlayer(a);
        if (lui != null) {
            CompoundTag g = gardes(lui);
            if (g.getCompound(CLE).getLong("pos") == pos.asLong()) g.remove(CLE);
        }
        p.sendSystemMessage(sien ? Component.translatable("dune.grave.back") : Component.translatable("dune.grave.carried", nom));
        if (!sien && lui != null) lui.sendSystemMessage(Component.translatable("dune.grave.friend", p.getGameProfile().getName()));
        LOG.info("grave of {} at {} emptied by {}", nom, pos.toShortString(), p.getGameProfile().getName());
    }

    /** What was worn is worn again, if the place is free. */
    private static boolean habiller(Player p, ItemStack s) {
        var ou = p.getEquipmentSlotForItem(s);
        if (!ou.isArmor() || !p.getItemBySlot(ou).isEmpty()) return false;
        p.setItemSlot(ou, s.copyAndClear());
        return true;
    }

    @SubscribeEvent
    public static void retour(PlayerEvent.PlayerRespawnEvent e) {
        if (e.isEndConquered() || !(e.getEntity() instanceof ServerPlayer p)) return;
        CompoundTag t = gardes(p).getCompound(CLE);
        if (!t.contains("pos")) return;
        BlockPos q = BlockPos.of(t.getLong("pos"));
        boolean ici = p.serverLevel().dimension().location().toString().equals(t.getString("dim"));
        if (!ici) p.sendSystemMessage(Component.translatable("dune.grave.far", q.getX(), q.getY(), q.getZ()).withStyle(net.minecraft.ChatFormatting.GOLD));
        else p.sendSystemMessage(Component.translatable("dune.grave.walk", q.getX(), q.getY(), q.getZ(),
            (int) Math.sqrt(p.blockPosition().distSqr(q))).withStyle(net.minecraft.ChatFormatting.GOLD));
    }

    // ---------- tools ----------
    /** Kept by NeoForge through death. */
    private static CompoundTag gardes(Player p) {
        CompoundTag d = p.getPersistentData();
        if (!d.contains(Player.PERSISTED_NBT_TAG)) d.put(Player.PERSISTED_NBT_TAG, new CompoundTag());
        return d.getCompound(Player.PERSISTED_NBT_TAG);
    }

    private static IItemHandlerModifiable coffre(BlockEntity be) throws Exception {
        return (IItemHandlerModifiable) be.getClass().getMethod("getInventory").invoke(be);
    }

    private static void vider(BlockEntity be) {
        try {
            var c = coffre(be);
            for (int i = 0; i < c.getSlots(); i++) c.setStackInSlot(i, ItemStack.EMPTY);
        } catch (Exception ex) { LOG.error("grave not emptied", ex); }
    }

    private static boolean memeEquipe(UUID a, UUID b) {
        try {
            Object m = Class.forName("dev.ftb.mods.ftbteams.api.FTBTeamsAPI").getMethod("api").invoke(null);
            m = Class.forName("dev.ftb.mods.ftbteams.api.FTBTeamsAPI$API").getMethod("getManager").invoke(m);
            return (boolean) Class.forName("dev.ftb.mods.ftbteams.api.TeamManager").getMethod("arePlayersInSameTeam", UUID.class, UUID.class).invoke(m, a, b);
        } catch (Exception ex) {
            LOG.warn("FTB Teams not read: {}", ex.toString());
            return false;
        }
    }
}
