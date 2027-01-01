package fr.dune.ships.client;

import fr.dune.ships.WingMotion;
import net.neoforged.neoforge.common.ModConfigSpec;

/** What each player chooses for their own screen. */
final class ShipConfig {
    static final ModConfigSpec SPEC;
    static final ModConfigSpec.EnumValue<WingMotion.Style> WING_MOTION;

    static {
        ModConfigSpec.Builder builder = new ModConfigSpec.Builder();
        WING_MOTION = builder
                .comment("How the blades of the ornithopters beat: FULL as in the film, CALM slow and shallow, STILL not at all.")
                .translation("config.dune_ships.wing_motion")
                .defineEnum("wing_motion", WingMotion.Style.FULL);
        SPEC = builder.build();
    }

    private ShipConfig() {
    }
}
