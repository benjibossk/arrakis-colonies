package fr.dune.creatures.client;

import com.mojang.blaze3d.vertex.PoseStack;
import fr.dune.creatures.DuneCreatures;
import fr.dune.creatures.Soldier;
import fr.dune.creatures.Species;
import fr.dune.creatures.Troop;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.geom.ModelLayers;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.HumanoidMobRenderer;
import net.minecraft.client.renderer.entity.MobRenderer;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;

@EventBusSubscriber(modid = DuneCreatures.MODID, bus = EventBusSubscriber.Bus.MOD, value = Dist.CLIENT)
final class ClientSetup {
    private ClientSetup() {
    }

    @SubscribeEvent
    @SuppressWarnings("unchecked")
    static void renderers(EntityRenderersEvent.RegisterRenderers event) {
        for (Troop troop : Troop.values()) {
            event.registerEntityRenderer(DuneCreatures.type(troop), PlainSoldier::new);
        }
        for (Species species : Species.values()) {
            EntityType<? extends Mob> type = species == Species.PANTHER_FISH
                    ? DuneCreatures.pantherFish() : DuneCreatures.type(species);
            event.registerEntityRenderer((EntityType<Mob>) type, context -> new CreatureRenderer(context, species));
        }
    }

    private static final class CreatureRenderer extends MobRenderer<Mob, CreatureModel> {
        private final ResourceLocation texture;

        CreatureRenderer(EntityRendererProvider.Context context, Species species) {
            super(context, CreatureModel.load(context.getResourceManager(), species.id), shadow(species));
            texture = DuneCreatures.id("textures/entity/" + species.id + ".png");
        }

        private static float shadow(Species species) {
            return species.nature == Species.Nature.FLYING ? .2F : switch (species) {
                case MUADDIB, FOUNDRY_RAT -> .15F;
                case CALADAN_BULL -> .8F;
                case IMPERIAL_LION, LAZA_TIGER, D_WOLF, SCORPION -> .6F;
                default -> .4F;
            };
        }

        @Override
        protected void scale(Mob mob, PoseStack pose, float partial) {
            pose.scale(model.scale, model.scale, model.scale);
        }

        @Override
        public ResourceLocation getTextureLocation(Mob mob) {
            return texture;
        }
    }

    /** Only seen without the dune_pillards mod, which draws the soldiers in the outfits of the Houses. */
    private static final class PlainSoldier extends HumanoidMobRenderer<Soldier, HumanoidModel<Soldier>> {
        private static final ResourceLocation TEXTURE =
                ResourceLocation.withDefaultNamespace("textures/entity/player/wide/steve.png");

        PlainSoldier(EntityRendererProvider.Context context) {
            super(context, new HumanoidModel<>(context.bakeLayer(ModelLayers.PLAYER)), .5F);
        }

        @Override
        public ResourceLocation getTextureLocation(Soldier soldier) {
            return TEXTURE;
        }
    }
}
