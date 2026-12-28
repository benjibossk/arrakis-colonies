package fr.dune.creatures.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import fr.dune.creatures.DuneCreatures;
import java.io.IOException;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import net.minecraft.client.model.EntityModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeDeformation;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.model.geom.builders.PartDefinition;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.animal.horse.AbstractChestedHorse;

/** Model written by tools/creatures_dune.py; bones are animated by their name. */
final class CreatureModel extends EntityModel<Mob> {
    private static final float RAD = Mth.DEG_TO_RAD;

    final float scale;
    private final String anim;
    private final ModelPart root;
    private final Map<String, ModelPart> bones = new HashMap<>();

    private CreatureModel(ModelPart root, String anim, float scale) {
        this.root = root;
        this.anim = anim;
        this.scale = scale;
    }

    static CreatureModel load(ResourceManager resources, String name) {
        JsonObject json;
        try (var reader = resources.openAsReader(DuneCreatures.id("creatures/" + name + ".json"))) {
            json = JsonParser.parseReader(reader).getAsJsonObject();
        } catch (IOException e) {
            throw new IllegalStateException("Creature model " + name, e);
        }
        MeshDefinition mesh = new MeshDefinition();
        Map<String, PartDefinition> parts = new LinkedHashMap<>();
        Map<String, String> parents = new HashMap<>();
        for (var element : json.getAsJsonArray("bones")) {
            JsonObject bone = element.getAsJsonObject();
            String id = bone.get("name").getAsString();
            String parent = bone.get("parent").isJsonNull() ? null : bone.get("parent").getAsString();
            CubeListBuilder cubes = CubeListBuilder.create();
            for (var boxElement : bone.getAsJsonArray("boxes")) {
                JsonObject box = boxElement.getAsJsonObject();
                float[] uv = floats(box.getAsJsonArray("uv"));
                float[] from = floats(box.getAsJsonArray("from"));
                float[] size = floats(box.getAsJsonArray("size"));
                cubes.texOffs((int) uv[0], (int) uv[1])
                        .addBox(from[0], from[1], from[2], size[0], size[1], size[2], CubeDeformation.NONE);
            }
            float[] pos = floats(bone.getAsJsonArray("pos"));
            float[] rot = floats(bone.getAsJsonArray("rot"));
            PartDefinition owner = parent == null ? mesh.getRoot() : parts.get(parent);
            parts.put(id, owner.addOrReplaceChild(id, cubes, PartPose.offsetAndRotation(
                    pos[0], pos[1], pos[2], rot[0] * RAD, rot[1] * RAD, rot[2] * RAD)));
            parents.put(id, parent);
        }
        float[] tex = floats(json.getAsJsonArray("tex"));
        ModelPart root = LayerDefinition.create(mesh, (int) tex[0], (int) tex[1]).bakeRoot();
        CreatureModel model = new CreatureModel(root, json.get("anim").getAsString(), json.get("scale").getAsFloat());
        for (String id : parts.keySet()) {
            String parent = parents.get(id);
            model.bones.put(id, (parent == null ? root : model.bones.get(parent)).getChild(id));
        }
        return model;
    }

    private static float[] floats(JsonArray array) {
        float[] values = new float[array.size()];
        for (int i = 0; i < values.length; i++) {
            values[i] = array.get(i).getAsFloat();
        }
        return values;
    }

    private void turn(String name, float x, float y, float z) {
        ModelPart part = bones.get(name);
        if (part != null) {
            part.xRot += x;
            part.yRot += y;
            part.zRot += z;
        }
    }

    private void show(String name, boolean visible) {
        ModelPart part = bones.get(name);
        if (part != null) {
            part.visible = visible;
        }
    }

    /** Same movement on both sides, mirrored. */
    private void pair(String name, float x, float y, float z) {
        turn(name.replace('#', 'r'), x, y, z);
        turn(name.replace('#', 'l'), x, -y, -z);
    }

    @Override
    public void setupAnim(Mob mob, float swing, float amount, float age, float headYaw, float headPitch) {
        root.getAllParts().forEach(ModelPart::resetPose);
        amount = Math.min(amount, 1);
        float idle = Mth.sin(age * .08F);
        if (!anim.equals("bird") && !anim.equals("bat") && !anim.equals("swim")) {
            turn("head", headPitch * RAD * .7F, headYaw * RAD * (anim.equals("crawl") ? 0 : .7F), 0);
        }
        if (mob.attackAnim > 0) {
            float bite = Mth.sin(mob.attackAnim * Mth.PI);
            turn("jaw", bite * .7F, 0, 0);
            turn("tail3", bite * .5F, 0, 0);
            turn("tail4", bite * .6F, 0, 0);
            if (!bones.containsKey("jaw")) {
                turn("head", bite * .5F, 0, 0);
            }
        }
        if (mob instanceof AbstractChestedHorse mount) {
            // the kulon: its load only with the chest, its saddle only when saddled, its neck down to graze
            show("cargo", mount.hasChest());
            show("saddle", mount.isSaddled());
            float graze = mount.getEatAnim(age - mount.tickCount);
            turn("neck", graze * 1.66F, 0, 0);
            turn("head", -graze * .2F, 0, 0);
        }
        switch (anim) {
            case "walk" -> {
                float step = Mth.cos(swing * .67F) * amount;
                turn("leg_r1", step, 0, 0);
                turn("leg_l2", step, 0, 0);
                turn("leg_l1", -step, 0, 0);
                turn("leg_r2", -step, 0, 0);
                turn("tail", idle * .04F, Mth.sin(age * .1F) * .12F, 0);
                turn("tail2", 0, Mth.sin(age * .1F - .8F) * .15F, 0);
                pair("ear_#", 0, Math.max(0, Mth.sin(age * .05F) - .9F) * 3, 0);
            }
            case "hop" -> {
                float jump = Math.abs(Mth.sin(swing * .6F)) * amount;
                bones.get("body").y -= jump * 7;
                bones.get("body").xRot += (jump - .4F * amount) * .5F;
                pair("leg_#2", jump * 1.1F, 0, 0);
                pair("leg_#1", -jump * .6F, 0, 0);
                turn("tail", -jump * .5F + idle * .05F, 0, 0);
                turn("tail2", jump * .5F, idle * .1F, 0);
            }
            case "crawl" -> {
                for (int i = 1; i <= 4; i++) {
                    float phase = swing * 1.4F + i * 1.7F;
                    turn("leg_r" + i, 0, Mth.cos(phase) * .45F * amount, Math.max(0, Mth.sin(phase)) * .3F * amount);
                    turn("leg_l" + i, 0, Mth.cos(phase) * .45F * amount, -Math.max(0, Mth.sin(phase)) * .3F * amount);
                }
                pair("claw_#", 0, idle * .08F, 0);
                turn("tail", idle * .04F, 0, 0);
                turn("tail2", idle * .05F, 0, 0);
            }
            case "slide" -> {
                float wave = Mth.sin(age * .12F);
                pair("wing_#", 0, 0, wave * .12F);
                pair("wing2_#", 0, 0, Mth.sin(age * .12F - 1) * .18F);
                turn("tail", 0, Mth.sin(age * .1F) * .15F, 0);
                turn("tail2", 0, Mth.sin(age * .1F - 1) * .2F, 0);
            }
            case "bird" -> {
                // a few beats, then a glide
                float beat = Mth.clamp(Mth.sin(age * .045F + mob.getId()) * 2 + .6F, .12F, 1);
                pair("wing_#", 0, 0, Mth.sin(age * .55F) * .7F * beat);
                pair("wing2_#", 0, 0, Mth.sin(age * .55F - .9F) * .5F * beat);
            }
            case "bat" -> {
                if (mob.getPose() == Pose.SITTING) {
                    // sits up on its hips, leaning on its folded wings
                    turn("body", -.6F, 0, 0);
                    turn("head", .45F + idle * .06F, Mth.sin(age * .05F) * .25F, 0);
                    pair("wing_#", 0, .5F, -1.2F + idle * .02F);
                    pair("wing2_#", 0, 0, 2.5F);
                    pair("ear_#", 0, Math.max(0, Mth.sin(age * .07F) - .8F) * 2, 0);
                    return;
                }
                pair("leg_#", 1.2F, 0, 0);
                pair("wing_#", 0, 0, Mth.sin(age * 1.1F) * .8F);
                pair("wing2_#", 0, 0, Mth.sin(age * 1.1F - .9F) * .6F);
            }
            case "swim" -> {
                float push = .12F + .25F * amount;
                turn("tail", 0, Mth.sin(age * .35F) * push, 0);
                turn("tail2", 0, Mth.sin(age * .35F - 1) * push * 1.5F, 0);
                turn("head", 0, -Mth.sin(age * .35F) * push * .3F, 0);
                pair("fin_#", 0, 0, Mth.sin(age * .2F) * .2F);
            }
            default -> {
            }
        }
    }

    @Override
    public void renderToBuffer(PoseStack pose, VertexConsumer buffer, int light, int overlay, int color) {
        root.render(pose, buffer, light, overlay, color);
    }
}
