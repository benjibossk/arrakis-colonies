package fr.dune.worms.helper;

import fr.dune.worms.water.WaterGrid;
import com.mojang.logging.LogUtils;
import fr.dune.worms.advancements.AdvancementTriggerRegistry;
import fr.dune.worms.capabilities.wormsign.ModAttachments;
import fr.dune.worms.capabilities.wormsign.WormSign;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.entity.IK.worm.WormChainEntity;
import fr.dune.worms.entity.ModEntities;
import fr.dune.worms.network.ShakePayload;
import fr.dune.worms.sound.ModSounds;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.player.Player;
import fr.dune.worms.wake.WormWakes;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.slf4j.Logger;

import java.util.List;
import java.util.Random;

import static fr.dune.worms.helper.BiomeHelper.isDesertBiome;

public class WarningSpawnHelper {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final int WARNING_TICKS = 410;

    public static void warningScreenshake(Player player, double strength, SoundEvent sound, int stage, int wormsign, Component message) {
        player.level().playSeededSound(null, player.getX(), player.getY(), player.getZ(), sound, SoundSource.MASTER, 12.5f,1,0);

        // the tremor is felt by everybody within 200 blocks; only the player who made the noise is hunted
        for (ServerPlayer p : nearbyPlayers(player.level(), player.position())) {
            ShakePayload.send(p, WARNING_TICKS, (float) strength, true);
            if (message != null) p.sendSystemMessage(message, false);
        }
        WormSign ws = player.getData(ModAttachments.WORM_SIGN);
        ws.setStage(stage);
        ws.setWS(wormsign);
        ws.setSignTimer();
    }

    private static List<ServerPlayer> nearbyPlayers(Level level, Vec3 pos) {
        if (!(level instanceof ServerLevel serverLevel)) return List.of();
        AABB box = AABB.ofSize(pos, 400, 1000, 400);
        return serverLevel.getPlayers(p -> !p.isSpectator() && box.contains(p.position()));
    }

    public static void thumperWarning(Level level, Vec3 pos) {
        level.playSeededSound(null, pos.x, pos.y, pos.z, ModSounds.WORM_WARNING_2.get(), SoundSource.MASTER, 12.5f,1,0);
        for (ServerPlayer p : nearbyPlayers(level, pos)) ShakePayload.send(p, WARNING_TICKS, 0.6f, true);
    }



    private static Vec3 spawnPosOffset() {
        Random random = new Random();
        float xOffset = random.nextInt(100) + 100;
        if (random.nextBoolean()) xOffset *= -1;
        float zOffset = random.nextInt(100) + 100;
        if (random.nextBoolean()) zOffset *= -1;
        float yOffset = -5;
        return new Vec3(xOffset,yOffset,zOffset);
    }

    // WORM SPAWNING

    public static void spawnWorm(Player player) {
        if(player.level().isClientSide()) return;
        if (player instanceof ServerPlayer caller && WormWakes.handled(caller)) return;
        WormChainEntity sandWorm = new WormChainEntity(ModEntities.WORM_CHAIN.get(), player.level());
        Vec3 sandWormSpawnPos = player.position().add(spawnPosOffset());
        int spawnChecks = 0;
        while(!isDesertBiome(player.getServer().getLevel(player.level().dimension()).getLevel(), new BlockPos((int)sandWormSpawnPos.x, (int)sandWormSpawnPos.y, (int)sandWormSpawnPos.z))
                || WaterGrid.closed(player.level().dimension().location().toString(), sandWormSpawnPos.x, sandWormSpawnPos.z)) {
            sandWormSpawnPos = player.position().add(spawnPosOffset());
            spawnChecks++;
            if(spawnChecks > 100) break;
        }
        sandWorm.moveTo(sandWormSpawnPos);
        sandWorm.setAggroTargetEntity(player);
        player.level().addFreshEntity(sandWorm);
        sandWorm.playSpawnSound();

        LOGGER.info("Sandworm triggered by {}!", player.getDisplayName().getString());

        // Send spawn warning to all nearby players if enabled
        if (ServerConfigs.ENABLE_WARNING_MESSAGES.get()) {
            Component spawnMessage = Component.translatable("msg.dune_worms.spawn");
            for (ServerPlayer p : nearbyPlayers(player.level(), player.position())) p.sendSystemMessage(spawnMessage, false);
        }

        if (player instanceof ServerPlayer serverPlayer) AdvancementTriggerRegistry.SHAI_HULUD.get().trigger(serverPlayer);
    }

    public static WormChainEntity spawnWormThumper(Level level, BlockPos bPos) {
        if(level.isClientSide()) return null;
        Vec3 pos = bPos.getCenter();
        WormChainEntity sandWorm = new WormChainEntity(ModEntities.WORM_CHAIN.get(), level);
        Vec3 sandWormSpawnPos = pos.add(spawnPosOffset());
        int spawnChecks = 0;
        while(!isDesertBiome(level.getServer().getLevel(level.dimension()), new BlockPos((int)sandWormSpawnPos.x, (int)sandWormSpawnPos.y, (int)sandWormSpawnPos.z))
                || WaterGrid.closed(level.dimension().location().toString(), sandWormSpawnPos.x, sandWormSpawnPos.z)) {
            sandWormSpawnPos = pos.add(spawnPosOffset());
            spawnChecks++;
            if(spawnChecks > 100) break;
        }
        sandWorm.moveTo(sandWormSpawnPos);
        sandWorm.thumperTarget = pos;
        level.addFreshEntity(sandWorm);
        sandWorm.playSpawnSound();
        return sandWorm;
    }

}
