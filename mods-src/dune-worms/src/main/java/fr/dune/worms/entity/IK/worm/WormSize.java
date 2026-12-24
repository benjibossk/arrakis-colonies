package fr.dune.worms.entity.IK.worm;

import fr.dune.worms.config.ServerConfigs;
import net.minecraft.util.RandomSource;
import net.minecraft.util.StringRepresentable;

/**
 * How big a worm is, and everything that follows from it. ADULT is the worm of the original mod.
 * The big ones have fewer but longer segments, so that no worm is much longer than an adult:
 * a tail outside the ticking chunks would freeze the whole animal.
 */
public enum WormSize implements StringRepresentable {
    //    name     scale segs speed gravity  depth shake range damage health pitch
    SMALL("small", 0.5f, 70, 1.5f, 0.055f, 0.6f, 0.6f, 60, 0.5f, 0.5f, 1.35f),
    ADULT("adult", 1f, 90, 1.3f, 0.0375f, 1f, 1f, 100, 1f, 1f, 1f),
    LARGE("large", 1.5f, 62, 1.2f, 0.03f, 1.3f, 1.2f, 150, 1.6f, 1.7f, 0.85f),
    GIANT("giant", 2.2f, 44, 1.1f, 0.02f, 1.6f, 1.5f, 240, 2.5f, 3f, 0.7f);

    private final String name;
    /** Body width and segment length, compared with an adult. */
    public final float scale;
    /** Number of body segments, without the head. */
    public final int segments;
    /** Top speed in blocks per tick. */
    public final float speed;
    /** Pull on a worm in the air: low for the giants, which rise and fall slowly. */
    public final float gravity;
    /** How deep the worm dives between two strikes, compared with an adult. */
    public final float depth;
    /** Strength of the tremor, compared with an adult. */
    public final float shake;
    /** Distance in blocks at which the tremor is felt. */
    public final int shakeRange;
    public final float damage;
    public final float health;
    public final float pitch;

    WormSize(String name, float scale, int segments, float speed, float gravity, float depth, float shake, int shakeRange,
             float damage, float health, float pitch) {
        this.name = name;
        this.scale = scale;
        this.segments = segments;
        this.speed = speed;
        this.gravity = gravity;
        this.depth = depth;
        this.shake = shake;
        this.shakeRange = shakeRange;
        this.damage = damage;
        this.health = health;
        this.pitch = pitch;
    }

    @Override
    public String getSerializedName() {
        return name;
    }

    /** Null when the name is unknown. */
    public static WormSize byName(String name) {
        for (WormSize size : values()) if (size.name.equals(name)) return size;
        return null;
    }

    /** Drawn by the weights of the config; an adult when they are all 0. */
    public static WormSize random(RandomSource random) {
        int total = 0;
        for (WormSize size : values()) total += ServerConfigs.SIZE_WEIGHTS.get(size).get();
        if (total <= 0) return ADULT;
        int draw = random.nextInt(total);
        for (WormSize size : values()) {
            draw -= ServerConfigs.SIZE_WEIGHTS.get(size).get();
            if (draw < 0) return size;
        }
        return ADULT;
    }
}
