package fr.dune.worms.config;

import net.neoforged.neoforge.common.ModConfigSpec;

public class ClientConfig {
    private static final ModConfigSpec.Builder BUILDER = new ModConfigSpec.Builder();
    public static final ModConfigSpec.DoubleValue SCREENSHAKE_STRENGTH = BUILDER
            .comment("Strength of the sandworm camera shake. 0 turns it off. Default 1.0.")
            .defineInRange("screenshake_strength", 1.0, 0.0, 2.0);
    public static final ModConfigSpec SPEC = BUILDER.build();
}
