package fr.dune.worms.entity.IK.worm;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.advancements.AdvancementTriggerRegistry;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import software.bernie.geckolib.animatable.GeoEntity;

public class WormHeadSegment extends WormSegment implements GeoEntity {
    public WormHeadSegment(EntityType<?> pEntityType, Level pLevel) {
        super(pEntityType, pLevel);
    }

    @Override
    protected double getDamage() { return super.getDamage()* ServerConfigs.HEAD_MULTIPLIER.get(); }
    @Override
    protected Vec3 getKB() { return new Vec3(5,2,5).scale(Math.sqrt(getSizeFactor())); }

    public void hitSandwormHead(Entity sourcePlayer, int dmg) {
        WormChainEntity wormChain = this.getOwner();
        if (wormChain != null) wormChain.blastHit(dmg);
        if(sourcePlayer == null) {
            Vec3 explosionPos = this.position();
            sourcePlayer = this.level().getNearestPlayer(explosionPos.x, explosionPos.y, explosionPos.z, 100.0, true);
        }
        if(sourcePlayer instanceof ServerPlayer) {
            AdvancementTriggerRegistry.FIRST_BLAST.get().trigger((ServerPlayer) sourcePlayer);
            if (wormChain != null && wormChain.dmgTaken >= wormChain.totalHealth()) AdvancementTriggerRegistry.SANDWORM_FLEE.get().trigger((ServerPlayer) sourcePlayer);
        }
    }
}
