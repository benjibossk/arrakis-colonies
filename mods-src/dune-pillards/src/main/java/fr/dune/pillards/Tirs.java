package fr.dune.pillards;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.ArrowRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import net.neoforged.neoforge.client.event.RenderLevelStageEvent;
import net.neoforged.neoforge.client.event.sound.PlaySoundEvent;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.WeakHashMap;

/** Tirs des armes de Dune : le serveur envoie une fleche, le joueur voit une flechette ou le rayon d'un lasgun. */
class Tirs {
    enum Genre { FLECHE, FLECHETTE, RAYON }

    private record Rayon(Vec3 de, Vec3 a, long debut) {}
    private static final long DUREE = 320;                        // millisecondes
    private static final Map<Entity, Genre> GENRES = new WeakHashMap<>();
    private static final List<Rayon> RAYONS = new ArrayList<>();
    private record Depart(AbstractArrow f, Vec3 ou, long quand) {}
    private static final List<Depart> DEPARTS = new ArrayList<>();
    private static final SoundEvent SON_FLECHETTE = SoundEvent.createVariableRangeEvent(DunePillards.id("tir_flechette"));
    private static final SoundEvent SON_RAYON = SoundEvent.createVariableRangeEvent(DunePillards.id("tir_rayon"));

    /** Selon l'arme tenue, sinon selon la troupe : Harkonnen a flechettes, Sardaukar au lasgun. */
    private static Genre genreTireur(Entity tireur) {
        if (!(tireur instanceof LivingEntity v)) return Genre.FLECHE;
        var arme = BuiltInRegistries.ITEM.getKey(v.getMainHandItem().getItem());
        if (arme.getNamespace().equals("dune") && arme.getPath().startsWith("fusil_"))
            return arme.getPath().equals("fusil_lasgun") ? Genre.RAYON : Genre.FLECHETTE;
        // l'arbalete a l'apparence du fusil Harkonnen (kubejs/assets/minecraft/models/item/crossbow.json)
        if (!PnjRenderer.tireur(v)) return v.getMainHandItem().is(net.minecraft.world.item.Items.CROSSBOW) ? Genre.FLECHETTE : Genre.FLECHE;
        String p = BuiltInRegistries.ENTITY_TYPE.getKey(v.getType()).getPath();
        return p.contains("barbarian") || p.equals("pillager") ? Genre.FLECHETTE : p.contains("norsemen") ? Genre.RAYON : Genre.FLECHE;
    }

    static Genre genre(AbstractArrow f) {
        return GENRES.computeIfAbsent(f, k -> genreTireur(f.getOwner()));
    }

    /** Bout du canon, a peu pres : devant l'epaule droite. */
    private static Vec3 canon(Entity t, Vec3 dir) {
        var droite = dir.cross(new Vec3(0, 1, 0)).normalize();
        boolean moi = t == Minecraft.getInstance().player && Minecraft.getInstance().options.getCameraType().isFirstPerson();
        return t.getEyePosition().add(dir.scale(moi ? .9 : 1.3)).add(droite.scale(moi ? .3 : .25)).add(0, moi ? -.22 : -.3, 0);
    }

    static void apparition(EntityJoinLevelEvent ev) {
        if (!ev.getLevel().isClientSide() || !(ev.getEntity() instanceof AbstractArrow f) || f.tickCount > 0) return;
        DEPARTS.add(new Depart(f, f.position(), System.currentTimeMillis()));
    }

    /** La vitesse du projectile arrive juste apres son apparition : le tir est traite a l'image suivante. */
    private static void departs() {
        if (DEPARTS.isEmpty()) return;
        long t = System.currentTimeMillis();
        for (var d : List.copyOf(DEPARTS)) {
            boolean vole = d.f.getDeltaMovement().lengthSqr() >= 1;
            if (!vole && t - d.quand < 200) continue;
            DEPARTS.remove(d);
            if (vole) depart(d.f, d.ou);
        }
    }

    private static void depart(AbstractArrow f, Vec3 debut) {
        var monde = f.level();
        var tireur = f.getOwner();
        var g = genre(f);
        // une fleche deja en vol qui rentre dans la zone affichee n'est pas un nouveau tir
        if (g == Genre.FLECHE || tireur == null || debut.distanceToSqr(tireur.getEyePosition()) > 64) return;
        var v = f.getDeltaMovement();
        var dir = v.normalize();
        var de = canon(tireur, dir);
        if (g == Genre.RAYON) {
            var fin = debut.add(dir.scale(48));
            var mur = monde.clip(new ClipContext(debut, fin, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, f));
            if (mur.getType() != HitResult.Type.MISS) fin = mur.getLocation();
            var touche = ProjectileUtil.getEntityHitResult(monde, f, debut, fin, new AABB(debut, fin).inflate(1),
                e -> e != tireur && e instanceof LivingEntity && e.isAlive() && !e.isSpectator(), .3f);
            if (touche != null) fin = debut.add(dir.scale(debut.distanceTo(touche.getEntity().getBoundingBox().getCenter())));
            RAYONS.add(new Rayon(de, fin, System.currentTimeMillis()));
        }
        var son = g == Genre.RAYON ? SON_RAYON : SON_FLECHETTE;
        var hasard = monde.getRandom();
        Minecraft.getInstance().getSoundManager().play(new SimpleSoundInstance(son,
            tireur instanceof net.minecraft.world.entity.player.Player ? SoundSource.PLAYERS : SoundSource.HOSTILE,
            1f, .94f + hasard.nextFloat() * .12f, net.minecraft.util.RandomSource.create(), de.x, de.y, de.z));
    }

    /** MineColonies joue le son d'un arc : muet quand le tireur a une de nos armes, notre son part avec le projectile. */
    static void son(PlaySoundEvent ev) {
        var s = ev.getSound();
        if (s == null || !ev.getName().equals("entity.skeleton.shoot") && !ev.getName().equals("item.crossbow.shoot")) return;
        var monde = Minecraft.getInstance().level;
        if (monde == null) return;
        var zone = AABB.ofSize(new Vec3(s.getX(), s.getY(), s.getZ()), 3, 5, 3);
        if (!monde.getEntitiesOfClass(LivingEntity.class, zone, e -> genreTireur(e) != Genre.FLECHE).isEmpty()) ev.setSound(null);
    }

    static void rayons(RenderLevelStageEvent ev) {
        if (ev.getStage() != RenderLevelStageEvent.Stage.AFTER_PARTICLES) return;
        departs();
        if (RAYONS.isEmpty()) return;
        long t = System.currentTimeMillis();
        RAYONS.removeIf(r -> t - r.debut > DUREE);
        var cam = ev.getCamera().getPosition();
        var buf = Minecraft.getInstance().renderBuffers().bufferSource();
        var vc = buf.getBuffer(RenderType.lightning());
        for (var r : RAYONS) {
            float k = 1 - (t - r.debut) / (float) DUREE;
            var a = r.de.subtract(cam);
            var b = r.a.subtract(cam);
            tube(ev.getPoseStack(), vc, a, b, .042f * (.5f + k / 2), 1f, .04f, .02f, .30f * k);
            tube(ev.getPoseStack(), vc, a, b, .021f * (.5f + k / 2), 1f, .12f, .06f, .65f * k);
            tube(ev.getPoseStack(), vc, a, b, .008f, 1f, .75f, .65f, k);
        }
        buf.endBatch(RenderType.lightning());
    }

    /** Barre carree entre deux points, visible des deux cotes. */
    private static void tube(PoseStack pose, VertexConsumer vc, Vec3 a, Vec3 b, float e, float r, float v, float bl, float alpha) {
        var d = b.subtract(a).normalize();
        var u = d.cross(Math.abs(d.y) > .95 ? new Vec3(1, 0, 0) : new Vec3(0, 1, 0)).normalize().scale(e);
        var w = d.cross(u).normalize().scale(e);
        Vec3[] c = {u.add(w), w.subtract(u), u.add(w).scale(-1), u.subtract(w)};
        var m = pose.last();
        for (int i = 0; i < 4; i++) {
            Vec3 p = c[i], q = c[(i + 1) % 4];
            Vec3[] s = {a.add(p), a.add(q), b.add(q), b.add(p)};
            for (int j = 0; j < 8; j++) {
                var x = s[j < 4 ? j : 7 - j];
                vc.addVertex(m, (float) x.x, (float) x.y, (float) x.z).setColor(r, v, bl, alpha);
            }
        }
    }

    static void enregistrer(EntityRenderersEvent.RegisterRenderers ev) {
        ev.registerEntityRenderer(EntityType.ARROW, Rendu::new);
        poser(ev, "minecolonies:mcnormalarrow");
    }

    @SuppressWarnings("unchecked")
    private static void poser(EntityRenderersEvent.RegisterRenderers ev, String id) {
        BuiltInRegistries.ENTITY_TYPE.getOptional(ResourceLocation.parse(id))
            .ifPresent(t -> ev.registerEntityRenderer((EntityType<AbstractArrow>) t, Rendu::new));
    }

    static class Rendu<T extends AbstractArrow> extends ArrowRenderer<T> {
        private static final ResourceLocation FLECHE = ResourceLocation.withDefaultNamespace("textures/entity/projectiles/arrow.png");
        private static final ResourceLocation POTION = ResourceLocation.withDefaultNamespace("textures/entity/projectiles/tipped_arrow.png");
        private static final ResourceLocation FLECHETTE = DunePillards.id("textures/entity/flechette.png");
        private final ModelPart flechette;

        Rendu(EntityRendererProvider.Context c) {
            super(c);
            var m = new MeshDefinition();
            m.getRoot().addOrReplaceChild("corps", CubeListBuilder.create()
                .texOffs(0, 0).addBox(-5, -.5f, -.5f, 7, 1, 1)
                .texOffs(0, 4).addBox(2, -.25f, -.25f, 5, .5f, .5f)
                .texOffs(0, 8).addBox(-6, -1.5f, 0, 3, 3, 0)
                .texOffs(0, 8).addBox(-6, 0, -1.5f, 3, 0, 3), PartPose.ZERO);
            flechette = LayerDefinition.create(m, 32, 16).bakeRoot();
        }

        @Override
        public ResourceLocation getTextureLocation(T f) {
            return f instanceof net.minecraft.world.entity.projectile.Arrow a && a.getColor() > 0 ? POTION : FLECHE;
        }

        @Override
        public void render(T f, float lacet, float pt, PoseStack pose, MultiBufferSource buf, int light) {
            switch (genre(f)) {
                case FLECHE -> super.render(f, lacet, pt, pose, buf, light);
                case RAYON -> {}                                  // dessine d'un trait dans rayons()
                case FLECHETTE -> {
                    pose.pushPose();
                    pose.mulPose(Axis.YP.rotationDegrees(Mth.lerp(pt, f.yRotO, f.getYRot()) - 90));
                    pose.mulPose(Axis.ZP.rotationDegrees(Mth.lerp(pt, f.xRotO, f.getXRot())));
                    pose.scale(.8f, .8f, .8f);
                    flechette.render(pose, buf.getBuffer(RenderType.entityCutoutNoCull(FLECHETTE)), light, OverlayTexture.NO_OVERLAY);
                    pose.popPose();
                }
            }
        }
    }
}
