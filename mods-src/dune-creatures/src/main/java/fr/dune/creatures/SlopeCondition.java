package fr.dune.creatures;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import net.minecraft.util.KeyDispatchDataCodec;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.SurfaceRules;

/**
 * Surface rule condition: the ground rises by "rise" blocks or more across two blocks. minecraft:steep only looks at
 * two sides out of four, which leaves half the cliffs of a planet in sand or earth.
 */
public record SlopeCondition(int rise) implements SurfaceRules.ConditionSource {
    public static final MapCodec<SlopeCondition> CODEC =
            Codec.intRange(1, 64).fieldOf("rise").xmap(SlopeCondition::new, SlopeCondition::rise);
    private static final KeyDispatchDataCodec<SlopeCondition> KEY = KeyDispatchDataCodec.of(CODEC);

    @Override
    public KeyDispatchDataCodec<? extends SurfaceRules.ConditionSource> codec() {
        return KEY;
    }

    @Override
    public SurfaceRules.Condition apply(SurfaceRules.Context context) {
        return new SurfaceRules.Condition() {
            private long column = Long.MIN_VALUE;
            private boolean steep;

            @Override
            public boolean test() {
                long here = (long) context.blockX << 32 | context.blockZ & 0xFFFFFFFFL;
                if (here != column) {
                    column = here;
                    int x = context.blockX & 15;
                    int z = context.blockZ & 15;
                    steep = steep(x > 0 ? x - 1 : x, z, x < 15 ? x + 1 : x, z) || steep(x, z > 0 ? z - 1 : z, x, z < 15 ? z + 1 : z);
                }
                return steep;
            }

            /** Next to another chunk only one block is known: half the rise is enough there. */
            private boolean steep(int x1, int z1, int x2, int z2) {
                ChunkAccess chunk = context.chunk;
                int gap = Math.abs(chunk.getHeight(Heightmap.Types.WORLD_SURFACE_WG, x1, z1) - chunk.getHeight(Heightmap.Types.WORLD_SURFACE_WG, x2, z2));
                return gap * 2 >= rise * (x2 - x1 + z2 - z1);
            }
        };
    }
}
