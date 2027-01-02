package fr.dune.defenses.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.blaze3d.vertex.PoseStack;
import fr.dune.defenses.DuneDefenses;
import java.io.IOException;
import java.io.Reader;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Consumer;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.model.geom.builders.PartDefinition;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.ResourceManager;

/**
 * A model of tools/defenses_mod_models.py, from defense_models/&lt;name&gt;.json: boxes in (right, up, forward) pixels,
 * mirrored on the three axes in model space. Lamps are a second tree with the same bones, drawn at full light.
 */
final class DefenseModel {
    private final ResourceLocation texture;
    private final ModelPart solid;
    private final ModelPart lamps;
    private final Map<String, ModelPart[]> bones = new HashMap<>();

    DefenseModel(ResourceManager resources, String name) {
        ResourceLocation location = DuneDefenses.id("defense_models/" + name + ".json");
        texture = DuneDefenses.id("textures/entity/" + name + ".png");
        try (Reader reader = resources.openAsReader(location)) {
            JsonObject json = JsonParser.parseReader(reader).getAsJsonObject();
            Map<String, String> parents = new HashMap<>();
            solid = bake(json, false, parents);
            lamps = bake(json, true, parents);
            for (String bone : parents.keySet()) {
                bones.put(bone, new ModelPart[] {find(solid, bone, parents), find(lamps, bone, parents)});
            }
        } catch (IOException e) {
            throw new IllegalStateException("Cannot load the model " + location, e);
        }
    }

    boolean has(String bone) {
        return bones.containsKey(bone);
    }

    void pose(String bone, Consumer<ModelPart> change) {
        for (ModelPart part : bones.get(bone)) {
            part.resetPose();
            change.accept(part);
        }
    }

    void draw(PoseStack poses, MultiBufferSource buffers, int light) {
        RenderType type = RenderType.entityCutout(texture);
        solid.render(poses, buffers.getBuffer(type), light, OverlayTexture.NO_OVERLAY);
        lamps.render(poses, buffers.getBuffer(type), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY);
    }

    private static boolean lamp(JsonObject cube) {
        String mat = cube.get("mat").getAsString();
        return mat.equals("amber") || mat.equals("cold");
    }

    private static ModelPart bake(JsonObject json, boolean lamps, Map<String, String> parents) {
        MeshDefinition mesh = new MeshDefinition();
        Map<String, PartDefinition> parts = new HashMap<>();
        Map<String, float[]> pivots = new HashMap<>();
        for (JsonElement element : json.getAsJsonArray("bones")) {
            JsonObject bone = element.getAsJsonObject();
            String name = bone.get("name").getAsString();
            String parent = bone.get("parent").isJsonNull() ? null : bone.get("parent").getAsString();
            float[] pivot = floats(bone.getAsJsonArray("pivot"));
            CubeListBuilder cubes = CubeListBuilder.create();
            for (JsonElement cubeElement : bone.getAsJsonArray("cubes")) {
                JsonObject cube = cubeElement.getAsJsonObject();
                if (lamp(cube) != lamps) {
                    continue;
                }
                float[] min = floats(cube.getAsJsonArray("min"));
                float[] size = floats(cube.getAsJsonArray("size"));
                float[] uv = floats(cube.getAsJsonArray("uv"));
                cubes.texOffs((int) uv[0], (int) uv[1]).addBox(
                        -(min[0] + size[0] - pivot[0]), -(min[1] + size[1] - pivot[1]), -(min[2] + size[2] - pivot[2]),
                        size[0], size[1], size[2]);
            }
            float[] base = parent == null ? new float[3] : pivots.get(parent);
            PartDefinition owner = parent == null ? mesh.getRoot() : parts.get(parent);
            parts.put(name, owner.addOrReplaceChild(name, cubes, PartPose.offset(
                    -(pivot[0] - base[0]), -(pivot[1] - base[1]), -(pivot[2] - base[2]))));
            pivots.put(name, pivot);
            parents.put(name, parent);
        }
        JsonArray size = json.getAsJsonArray("texture");
        return LayerDefinition.create(mesh, size.get(0).getAsInt(), size.get(1).getAsInt()).bakeRoot();
    }

    private static ModelPart find(ModelPart root, String name, Map<String, String> parents) {
        String parent = parents.get(name);
        return (parent == null ? root : find(root, parent, parents)).getChild(name);
    }

    private static float[] floats(JsonArray array) {
        float[] values = new float[array.size()];
        for (int i = 0; i < values.length; i++) {
            values[i] = array.get(i).getAsFloat();
        }
        return values;
    }
}
