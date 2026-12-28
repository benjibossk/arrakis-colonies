package fr.dune.worms.block;

import com.mojang.logging.LogUtils;
import fr.dune.worms.advancements.AdvancementTriggerRegistry;
import fr.dune.worms.block.thumper.ThumperChorus;
import fr.dune.worms.entity.IK.worm.WormSize;
import fr.dune.worms.entity.ModEntities;
import fr.dune.worms.network.ShakePayload;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import java.util.ArrayList;
import java.util.List;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.entity.IK.worm.WormChainEntity;
import fr.dune.worms.sound.ModSounds;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import java.util.HashMap;
import java.util.Map;
import net.minecraft.world.phys.Vec3;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.ai.targeting.TargetingConditions;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import org.slf4j.Logger;
import software.bernie.geckolib.animatable.GeoBlockEntity;
import software.bernie.geckolib.animatable.GeoAnimatable;
import software.bernie.geckolib.animatable.instance.AnimatableInstanceCache;
import software.bernie.geckolib.animatable.instance.SingletonAnimatableInstanceCache;
import software.bernie.geckolib.animation.*;
import software.bernie.geckolib.animation.PlayState;

import static fr.dune.worms.helper.BiomeHelper.isDesertBiome;
import static fr.dune.worms.helper.WarningSpawnHelper.*;

public class ThumperBlockEntity extends BlockEntity implements GeoBlockEntity {
    private final static Logger LOGGER = LogUtils.getLogger();

    private AnimatableInstanceCache cache = new SingletonAnimatableInstanceCache(this);
    private boolean thumping = false;
    private int wormSign = 0;
    private int pauseTicks = 0;
    private int soundTimer = 50;
    private boolean startAnimation = false;

    /** How far a thumper draws a worm that already hunts, in blocks. */
    private static final double LURE_RANGE = 250;
    /** The thumpers that beat right now, with the game time of their last tick. */
    private static final Map<GlobalPos, Long> RUNNING = new HashMap<>();

    /** Does a thumper beat between min and max blocks (horizontally) of x, z? Asked by the harvest patrols. */
    public static boolean runningBetween(Level level, double x, double z, double min, double max) {
        long now = level.getGameTime();
        RUNNING.values().removeIf(last -> last > now || now - last > 40);
        for (GlobalPos thumper : RUNNING.keySet()) {
            if (thumper.dimension() != level.dimension()) continue;
            double dx = thumper.pos().getX() - x, dz = thumper.pos().getZ() - z;
            double distance = dx * dx + dz * dz;
            if (distance >= min * min && distance <= max * max) return true;
        }
        return false;
    }

    private static boolean chorus(ServerLevel level, BlockPos pos, int around) {
        if (ServerConfigs.THUMPER_WORMS.get() < 2) return false;
        List<double[]> beating = new ArrayList<>(), targets = new ArrayList<>();
        long now = level.getGameTime();
        RUNNING.forEach((thumper, last) -> {
            if (thumper.dimension() == level.dimension() && last <= now && now - last <= 40) {
                beating.add(new double[]{thumper.pos().getX() + 0.5, thumper.pos().getZ() + 0.5});
            }
        });
        var worms = level.getEntities(ModEntities.WORM_CHAIN.get(), worm -> true);
        for (WormChainEntity worm : worms) {
            if (worm.thumperTarget != null) targets.add(new double[]{worm.thumperTarget.x, worm.thumperTarget.z});
        }
        double x = pos.getX() + 0.5, z = pos.getZ() + 0.5;
        return ThumperChorus.mayCall(around, ThumperChorus.sites(x, z, beating), worms.size(),
                ThumperChorus.served(x, z, targets), ServerConfigs.THUMPER_WORMS.get(), ServerConfigs.THUMPER_WORMS_LEVEL.get());
    }

    /** A further worm is a bigger one, and everybody near is told. */
    private static void answer(ServerLevel level, BlockPos pos, WormChainEntity worm, int around) {
        WormSize floor = WormSize.values()[ThumperChorus.sizeFloor(around)];
        if (worm.getWormSize().ordinal() < floor.ordinal() && ServerConfigs.SIZE_WEIGHTS.get(floor).get() > 0) {
            worm.setWormSize(floor);
        }
        for (ServerPlayer player : level.players()) {
            if (player.position().distanceToSqr(pos.getCenter()) > 200 * 200) continue;
            player.sendSystemMessage(Component.translatable("dune.wkr.chorus", around + 1).withStyle(ChatFormatting.GOLD));
            ShakePayload.send(player, 200, 0.6f + 0.2f * around, true);
        }
    }

    public ThumperBlockEntity(BlockPos pPos, BlockState pBlockState) {
        super(ModBlockEntities.THUMPER_ENTITY.get(), pPos, pBlockState);
    }

    @Override
    public void registerControllers(AnimatableManager.ControllerRegistrar controllerRegistrar) {
        controllerRegistrar.add(new AnimationController<>(this, "controller", 0, this::predicate));
    }

    private <T extends GeoAnimatable> PlayState predicate(AnimationState<T> tAnimationState) {
//        if(thumping) tAnimationState.getController().setAnimation(RawAnimation.begin().thenLoop("thump"));
//        else tAnimationState.getController().setAnimation(RawAnimation.begin().thenWait(2));
        if(startAnimation) tAnimationState.getController().setAnimation(RawAnimation.begin().thenPlay("thump"));
        else tAnimationState.getController().setAnimation(RawAnimation.begin().thenWait(2));
        return PlayState.CONTINUE;
    }

    @Override
    public AnimatableInstanceCache getAnimatableInstanceCache() {
        return this.cache;
    }


    public static void tick(Level level, BlockPos blockPos, BlockState blockState, ThumperBlockEntity e) {
        e.thumping = blockState.getValue(ThumperBlock.THUMPING);

        // thumping sounds
        if(e.thumping) {
            if(e.soundTimer == 40) {
                e.startAnimation = false;
            }
            else if(e.soundTimer == 52) {
                level.playSound(null, blockPos, ModSounds.THUMPER.get(), SoundSource.BLOCKS, 7.0f, 1);
            }
            if(e.soundTimer >= 55) {
                e.startAnimation = true;
                e.soundTimer = 0;
            }
            else e.soundTimer++;
        }
        else e.soundTimer = 39;

        // below all serverside
        if(level.isClientSide()) return;
        if(!level.getBlockState(blockPos.below()).isSolid()) level.destroyBlock(blockPos, true);

        // once a second a beating thumper draws the worms that hunt around it
        if(e.thumping && level.getGameTime() % 20 == 0 && isDesertBiome((ServerLevel)level, blockPos)) {
            RUNNING.put(GlobalPos.of(level.dimension(), blockPos), level.getGameTime());
            Vec3 beat = blockPos.getCenter();
            for (WormChainEntity worm : level.getEntitiesOfClass(WormChainEntity.class,
                    new AABB(blockPos).inflate(LURE_RANGE, 200, LURE_RANGE))) worm.lure(beat);
        }

        // if warning is playing
        if(e.pauseTicks > 0) {
            e.pauseTicks--;
            return;
        }

        // worms present: another one only for another place beating far enough (ThumperChorus)
        int around = level.getEntitiesOfClass(WormChainEntity.class,
                new AABB(blockPos.getCenter().add(600, 200, 600), blockPos.getCenter().subtract(600, 200, 600))).size();
        if (around > 0 && !chorus((ServerLevel)level, blockPos, around)) {
            e.wormSign = 0;
            return;
        }

        // wormsign incrementation & warning/spawn handling
        if(e.thumping && isDesertBiome((ServerLevel)level, blockPos)) e.wormSign++;
        else {
            if(e.wormSign > 0) e.wormSign--;
            return;
        }

        if(e.thumping && e.wormSign == ServerConfigs.SPAWNWORM_WORMSIGN.get()/20) {
            // send warning & put on cooldown
            LOGGER.info("thumper stage 1");
            e.pauseTicks = 500;
            e.wormSign++;
            thumperWarning(level, blockPos.getCenter());
        }
        else if(e.wormSign >= ServerConfigs.SPAWNWORM_WORMSIGN.get()/10) {
            LOGGER.info("Sandworm triggered by thumper");
            e.wormSign = 0;
            e.pauseTicks = 500;
            WormChainEntity worm = spawnWormThumper(level, blockPos);
            if (worm != null && around > 0) answer((ServerLevel)level, blockPos, worm, around);
            level.getNearbyPlayers(TargetingConditions.forNonCombat(), null,
                    new AABB(blockPos).inflate(50, 200, 50)).forEach(player -> {
                AdvancementTriggerRegistry.THUMPER.get().trigger((ServerPlayer)player);
            });
        }
    }
}
