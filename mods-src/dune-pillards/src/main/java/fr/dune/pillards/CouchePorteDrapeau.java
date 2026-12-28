package fr.dune.pillards;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ProjectileWeaponItem;
import org.joml.Vector3f;

import java.util.regex.Pattern;

/** Un soldat sur quelques-uns porte l'etendard de sa Maison dans la main gauche ; toujours le meme (UUID). */
class CouchePorteDrapeau<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final Pattern GARDE = Pattern.compile("citizen/([^/]+)/(?:knight|guard|archer)\\w*\\d");
    private static final Pattern SOLDAT = Pattern.compile("(?:knight|guard|\\w*officer)\\w*");
    private final String maison;
    private final int unSur;

    /** maison nulle : lue dans la texture de l'habitant. */
    CouchePorteDrapeau(RenderLayerParent<T, M> parent, String maison, int unSur) {
        super(parent);
        this.maison = maison;
        this.unSur = unSur;
    }

    /** Les dossiers de style et les marques des scripts ne portent pas toujours le nom de la Maison. */
    private static String normaliser(String m) {
        return switch (m) {
            case "benegesserit" -> "bene_gesserit";
            case "fremenwar" -> "fremen";   // l'armee du desert porte l'etendard fremen
            case "smugglers" -> "contrebande";
            default -> m;
        };
    }

    /**
     * Troops and raiders are soldiers by their type (the pirates of a camp wear the "citizen" dress);
     * anybody else with a House marker, villager or citizen, only by the job of the marker.
     */
    private static boolean soldat(LivingEntity e, String marque) {
        var id = BuiltInRegistries.ENTITY_TYPE.getKey(e.getType());
        if (id.getNamespace().equals("dune_creatures")) return true;
        if (id.getNamespace().equals("minecolonies") && !id.getPath().equals("citizen") && !id.getPath().equals("visitor")) return true;
        return SOLDAT.matcher(marque.substring(marque.indexOf('/') + 1)).matches();
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        if (e.isInvisible() || Math.floorMod(e.getUUID().hashCode(), unSur) != 0 || !e.getOffhandItem().isEmpty()) return;
        // un tireur vise a deux mains : la hampe lui passerait devant le visage et croiserait le fusil
        if (PnjRenderer.tireur(e) || e.getMainHandItem().getItem() instanceof ProjectileWeaponItem) return;
        // la marque de Maison des pillards de camp et des patrouilles prime sur la Maison du type de raid
        String marque = PnjRenderer.marque(e);
        if (marque != null && !soldat(e, marque)) return;
        String m = marque != null ? normaliser(marque.substring(5, marque.indexOf('/'))) : maison;
        if (m == null) {
            ResourceLocation tex = getTextureLocation(e);
            var r = tex == null ? null : GARDE.matcher(tex.getPath());
            if (r == null || !r.find()) return;
            m = normaliser(r.group(1));
        }
        var main = new PoseStack();
        getParentModel().leftArm.translateAndRotate(main);
        var p = main.last().pose().transformPosition(new Vector3f(1.5f / 16, 10f / 16, -1.5f / 16));
        pose.pushPose();
        pose.translate(p.x, p.y, p.z);
        pose.mulPose(Axis.XP.rotationDegrees(180 + 6));    // y vers le haut, legere inclinaison
        pose.translate(0, -.72f, 0);
        Drapeau.dessiner(pose, buf, light, LivingEntityRenderer.getOverlayCoords(e, 0f), "porte", m, e.getId() % 13);
        pose.popPose();
    }
}
