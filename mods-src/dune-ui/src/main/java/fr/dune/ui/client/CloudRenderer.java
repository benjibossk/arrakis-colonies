package fr.dune.ui.client;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.BufferUploader;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexFormat;
import fr.dune.ui.Clouds;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.util.Mth;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.RenderLevelStageEvent;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * The mushroom cloud of the family atomics, made of thousands of cubes the size of a block. Nothing of it is an entity.
 *
 * <p>Three bodies, each a skin of cubes over a moving shape: the cap is a ring of smoke that rolls over itself, the
 * stem climbs without end into it, and the skirt of dust runs away over the ground. Every cube keeps its own place on
 * its shape, its own depth in the folds, and cools from fire to ash.
 */
public final class CloudRenderer {
    private static final float TAU = (float) (Math.PI * 2);
    private static final int CAP = 7600;
    private static final int STEM = 1700;
    private static final int SKIRT = 2800;
    private static final int FADE = 120;

    /** From the hottest to the coldest. */
    private static final Block[] HEAT = {
            Blocks.SHROOMLIGHT, Blocks.SHROOMLIGHT, Blocks.MAGMA_BLOCK, Blocks.ORANGE_TERRACOTTA, Blocks.MAGMA_BLOCK,
            Blocks.BROWN_TERRACOTTA, Blocks.BROWN_MUSHROOM_BLOCK, Blocks.PACKED_MUD, Blocks.TERRACOTTA,
            Blocks.LIGHT_GRAY_TERRACOTTA, Blocks.LIGHT_GRAY_TERRACOTTA, Blocks.CYAN_TERRACOTTA};
    private static final int GLOWING = 5;
    private static final Block[] DUST = {Blocks.SAND, Blocks.SMOOTH_SANDSTONE, Blocks.PACKED_MUD, Blocks.SAND};

    /** The same cubes for every blast: a, b are places on the shape, fold is the depth of the crease, dice a draw. */
    private static float[] a, b, fold, dice;

    private static final List<Burning> CLOUDS = new ArrayList<>();
    private static TextureAtlasSprite[] heat;
    private static TextureAtlasSprite[] dust;

    private static final class Burning {
        final double x, y, z;
        int age;

        Burning(Clouds.Cloud cloud) {
            x = cloud.x();
            y = cloud.y();
            z = cloud.z();
            age = cloud.age();
        }
    }

    private CloudRenderer() {
    }

    public static void listen(IEventBus bus) {
        bus.addListener(CloudRenderer::tick);
        bus.addListener(CloudRenderer::render);
        bus.addListener((ClientPlayerNetworkEvent.LoggingOut event) -> CLOUDS.clear());
        bus.addListener((ClientPlayerNetworkEvent.Clone event) -> {
            if (event.getOldPlayer().level().dimension() != event.getNewPlayer().level().dimension()) {
                CLOUDS.clear();
            }
        });
    }

    public static void add(Clouds.Cloud cloud) {
        CLOUDS.removeIf(old -> old.x == cloud.x() && old.y == cloud.y() && old.z == cloud.z());
        CLOUDS.add(new Burning(cloud));
    }

    private static void tick(ClientTickEvent.Post event) {
        if (!CLOUDS.isEmpty() && !Minecraft.getInstance().isPaused()) {
            CLOUDS.removeIf(cloud -> ++cloud.age >= Clouds.LIFE);
        }
    }

    private static void render(RenderLevelStageEvent event) {
        if (CLOUDS.isEmpty() || event.getStage() != RenderLevelStageEvent.Stage.AFTER_BLOCK_ENTITIES) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        ClientLevel level = minecraft.level;
        if (level == null) {
            return;
        }
        if (a == null) {
            scatter();
        }
        heat = icons(minecraft, HEAT);
        dust = icons(minecraft, DUST);
        float partial = event.getPartialTick().getGameTimeDeltaPartialTick(false);
        float day = level.getSkyDarken(partial);
        Vec3 eye = event.getCamera().getPosition();

        RenderSystem.setShader(GameRenderer::getPositionTexColorShader);
        RenderSystem.setShaderTexture(0, TextureAtlas.LOCATION_BLOCKS);
        RenderSystem.setShaderColor(1, 1, 1, 1);
        RenderSystem.enableDepthTest();
        RenderSystem.depthMask(true);
        RenderSystem.disableBlend();
        for (Burning cloud : CLOUDS) {
            BufferBuilder out = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS, DefaultVertexFormat.POSITION_TEX_COLOR);
            draw(out, cloud, cloud.age + partial, day, (float) (cloud.x - eye.x), (float) (cloud.y - eye.y), (float) (cloud.z - eye.z));
            MeshData mesh = out.build();
            if (mesh != null) {
                BufferUploader.drawWithShader(mesh);
            }
        }
    }

    private static TextureAtlasSprite[] icons(Minecraft minecraft, Block[] blocks) {
        TextureAtlasSprite[] icons = new TextureAtlasSprite[blocks.length];
        for (int i = 0; i < blocks.length; i++) {
            icons[i] = minecraft.getModelManager().getBlockModelShaper().getParticleIcon(blocks[i].defaultBlockState());
        }
        return icons;
    }

    private static void scatter() {
        int n = CAP + STEM + SKIRT;
        float[] u = new float[n];
        float[] v = new float[n];
        float[] f = new float[n];
        float[] d = new float[n];
        Random random = new Random(10191);
        for (int i = 0; i < n; i++) {
            float x = random.nextFloat();
            float y = random.nextFloat();
            // a ring has more skin outside than inside: throw back most of the cubes that fall inside
            while (i < CAP && random.nextFloat() > (1.05F + Mth.cos(y * TAU)) / 2.05F) {
                y = random.nextFloat();
            }
            u[i] = x;
            v[i] = y;
            d[i] = random.nextFloat();
            f[i] = i < CAP ? billow(x * 11, y * 7, 11, 7) : i < CAP + STEM ? billow(x * 5, y * 9, 5, 9) : billow(x * 26, y * 4, 26, 4);
        }
        a = u;
        fold = f;
        dice = d;
        b = v;
    }

    /** Round bulges with sharp creases between them, 0 in the crease and 1 on top; loops over px and py. */
    private static float billow(float x, float y, int px, int py) {
        float near = 9;
        int cx = Mth.floor(x);
        int cy = Mth.floor(y);
        for (int i = -1; i <= 1; i++) {
            for (int j = -1; j <= 1; j++) {
                int gx = Math.floorMod(cx + i, px);
                int gy = Math.floorMod(cy + j, py);
                Random cell = new Random(gx * 7349L + gy * 9151L + px * 31L);
                cell.nextFloat();
                float dx = cx + i + 0.15F + cell.nextFloat() * 0.7F - x;
                float dy = cy + j + 0.15F + cell.nextFloat() * 0.7F - y;
                near = Math.min(near, dx * dx + dy * dy);
            }
        }
        return Mth.sqrt(Math.max(0, 1 - near));
    }

    private static float ease(float t) {
        float left = 1 - Mth.clamp(t, 0, 1);
        return 1 - left * left * left;
    }

    private static void draw(BufferBuilder out, Burning cloud, float age, float day, float ox, float oy, float oz) {
        float rise = ease(age / 130);
        float swell = 0.25F + 0.75F * ease(age / 170) + age * 0.0006F;
        float gone = Mth.clamp((age - (Clouds.LIFE - FADE)) / FADE, 0, 1);
        float capY = 4 + 40 * rise + age * 0.012F;
        float ring = 10.5F * swell * (1 + gone * 0.35F);
        float tube = 9.5F * swell;
        float roll = age * 0.0035F + 0.9F * ease(age / 160);
        float cooling = age / 230;

        for (int i = 0; i < a.length; i++) {
            // the ash thins out cube after cube, not all together
            float left = 1 - Mth.clamp(gone * 1.8F - dice[i] * 0.8F, 0, 1);
            if (left <= 0.02F) {
                continue;
            }
            float size = (0.95F + 0.35F * dice[i]) * left * Math.min(1, 0.35F + age / 14);
            float x;
            float y;
            float z;
            float warm;
            TextureAtlasSprite[] set = heat;
            if (i < CAP) {
                float around = a[i] * TAU;
                float turn = (b[i] + roll) * TAU;
                float cos = Mth.cos(turn);
                float sin = Mth.sin(turn);
                if (cos < -0.55F) {
                    continue; // deep inside the ring, never seen
                }
                float deep = tube * (0.74F + 0.34F * fold[i]);
                float far = ring + cos * deep;
                x = Mth.cos(around) * far;
                z = Mth.sin(around) * far;
                y = capY - sin * deep * (sin > 0 ? 0.62F : 0.9F);
                // the fire shows under the cap and in the creases, and goes out from the top
                warm = 0.55F * sin + 0.75F * (1 - fold[i]) + 0.55F - cooling;
            } else if (i < CAP + STEM) {
                float around = a[i] * TAU + age * 0.004F;
                float up = b[i] + age * 0.0045F;
                up -= Mth.floor(up);
                float wide = (2.6F + 5.5F * (float) Math.pow(1 - up, 5) + 2.6F * up * up * up) * (0.72F + 0.4F * fold[i]) * (0.5F + 0.5F * swell);
                x = Mth.cos(around) * wide;
                z = Mth.sin(around) * wide;
                y = up * capY;
                warm = 0.55F + 0.7F * (1 - fold[i]) + 0.35F * up - cooling * 1.15F;
            } else {
                float around = a[i] * TAU;
                float turn = b[i] * (float) Math.PI;
                float run = 3 + 27 * ease(age / 210) + age * 0.012F;
                float high = (1.4F + 2.6F * ease(age / 60)) * (0.55F + 0.6F * fold[i]) * (1 - 0.35F * ease(age / 400));
                float far = run + Mth.cos(turn) * high * 1.7F;
                x = Mth.cos(around) * far;
                z = Mth.sin(around) * far;
                y = Mth.sin(turn) * high - 0.4F;
                warm = 0;
                set = dust;
            }
            int step;
            float light;
            if (set == dust) {
                step = (int) (dice[i] * 3.99F);
                light = day;
            } else {
                step = Mth.clamp((int) ((1 - Mth.clamp(warm, 0, 1)) * 9 + dice[i] * 2.99F), 0, HEAT.length - 1);
                light = step < GLOWING ? 1 : Math.max(day, 0.5F * Mth.clamp(warm + 0.2F, 0, 1));
            }
            // creases are dark: this is what gives the smoke its volume
            float shade = light * (step < GLOWING && set == heat ? 1 : 0.5F + 0.5F * fold[i]);
            cube(out, set[step], ox + x, oy + y, oz + z, size / 2, shade);
        }
    }

    /** Only the three faces turned to the eye, which is at 0, 0, 0. */
    private static void cube(BufferBuilder out, TextureAtlasSprite icon, float x, float y, float z, float h, float light) {
        float x0 = x - h, x1 = x + h, y0 = y - h, y1 = y + h, z0 = z - h, z1 = z + h;
        float u0 = icon.getU0(), u1 = icon.getU1(), v0 = icon.getV0(), v1 = icon.getV1();
        int side = grey(light * 0.6F);
        int front = grey(light * 0.8F);
        if (y1 < 0) {
            int c = grey(light);
            corner(out, x0, y1, z0, u0, v0, c);
            corner(out, x0, y1, z1, u0, v1, c);
            corner(out, x1, y1, z1, u1, v1, c);
            corner(out, x1, y1, z0, u1, v0, c);
        } else if (y0 > 0) {
            int c = grey(light * 0.5F);
            corner(out, x0, y0, z1, u0, v0, c);
            corner(out, x0, y0, z0, u0, v1, c);
            corner(out, x1, y0, z0, u1, v1, c);
            corner(out, x1, y0, z1, u1, v0, c);
        }
        if (z1 < 0) {
            corner(out, x0, y1, z1, u0, v0, front);
            corner(out, x0, y0, z1, u0, v1, front);
            corner(out, x1, y0, z1, u1, v1, front);
            corner(out, x1, y1, z1, u1, v0, front);
        } else if (z0 > 0) {
            corner(out, x1, y1, z0, u0, v0, front);
            corner(out, x1, y0, z0, u0, v1, front);
            corner(out, x0, y0, z0, u1, v1, front);
            corner(out, x0, y1, z0, u1, v0, front);
        }
        if (x1 < 0) {
            corner(out, x1, y1, z1, u0, v0, side);
            corner(out, x1, y0, z1, u0, v1, side);
            corner(out, x1, y0, z0, u1, v1, side);
            corner(out, x1, y1, z0, u1, v0, side);
        } else if (x0 > 0) {
            corner(out, x0, y1, z0, u0, v0, side);
            corner(out, x0, y0, z0, u0, v1, side);
            corner(out, x0, y0, z1, u1, v1, side);
            corner(out, x0, y1, z1, u1, v0, side);
        }
    }

    private static int grey(float light) {
        int c = Mth.clamp((int) (light * 255), 0, 255);
        return 0xFF000000 | c << 16 | c << 8 | c;
    }

    private static void corner(BufferBuilder out, float x, float y, float z, float u, float v, int color) {
        out.addVertex(x, y, z).setUv(u, v).setColor(color);
    }
}
