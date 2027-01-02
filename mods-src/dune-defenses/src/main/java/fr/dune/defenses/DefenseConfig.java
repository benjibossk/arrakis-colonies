package fr.dune.defenses;

import net.neoforged.neoforge.common.ModConfigSpec;

/** config/dune_defenses-common.toml */
public final class DefenseConfig {
    private static final ModConfigSpec.Builder BUILDER = new ModConfigSpec.Builder();

    public static final ModConfigSpec.IntValue RANGE = BUILDER
            .comment("Reach of a turret, in blocks.").defineInRange("range", 48, 8, 128);
    public static final ModConfigSpec.IntValue COOLDOWN = BUILDER
            .comment("Ticks between two missiles of the same turret (20 = one second).").defineInRange("cooldown", 30, 5, 1200);
    public static final ModConfigSpec.DoubleValue DAMAGE = BUILDER
            .comment("Damage of a missile (2 = one heart).").defineInRange("damage", 24.0, 0, 1000);
    public static final ModConfigSpec.IntValue MIN_SPEED = BUILDER
            .comment("Rotation the control block needs, in RPM.").defineInRange("minSpeed", 16, 0, 256);
    public static final ModConfigSpec.DoubleValue STRESS = BUILDER
            .comment("Stress of a turret, in SU per RPM. Needs a restart.").defineInRange("stress", 8.0, 0, 1024);
    public static final ModConfigSpec.IntValue RISE = BUILDER
            .comment("Ticks a turret takes to come out. It always stows in 60.").defineInRange("rise", 24, 10, 200);
    public static final ModConfigSpec.IntValue HOLD = BUILDER
            .comment("Ticks a turret stays out after its last target.").defineInRange("hold", 200, 20, 6000);

    static final ModConfigSpec SPEC = BUILDER.build();

    private DefenseConfig() {
    }
}
