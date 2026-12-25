package fr.dune.ui;

import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import org.jetbrains.annotations.Nullable;

/** The six sides, in the order of the banners. Keys are those of dune_factions.js. */
public enum House {
    ATREIDES("atreides", "atreides", "caladan", 0x5CAA80, 1, "easy"),
    HARKONNEN("harkonnen", "harkonnen", "giedi", 0xD6322C, 2, "normal"),
    CORRINO("corrino", "corrino", "kaitain", 0xE2B040, 2, "normal"),
    BENE_GESSERIT("bene_gesserit", "bene_gesserit", "wallach", 0xB09CE8, 3, "hard"),
    FREMEN("fremen", "fremen", "arrakis", 0x5CB8EC, 4, "very_hard"),
    SMUGGLERS("smugglers", "contrebande", "arrakis", 0xDEBE82, 3, "hard");

    public final String key;
    public final ResourceLocation banner;
    public final ResourceLocation view;
    public final String planet;
    public final int color;
    public final int difficulty;
    private final String level;

    House(String key, String cloth, String planet, int color, int difficulty, String level) {
        this.key = key;
        this.banner = ResourceLocation.fromNamespaceAndPath("dune", "textures/entity/banner/maison_" + cloth + "_toile.png");
        this.view = DuneUi.id("textures/gui/" + key + ".png");
        this.planet = planet;
        this.color = 0xFF000000 | color;
        this.difficulty = difficulty;
        this.level = level;
    }

    public Component planetName() {
        return Component.translatable("dune.voyage.dest." + planet);
    }

    public Component levelName() {
        return Component.translatable("dune.ui.level." + level);
    }

    @Nullable
    public static House of(String key) {
        for (House house : values()) {
            if (house.key.equals(key)) {
                return house;
            }
        }
        return null;
    }

    /** The side a character of the pack belongs to, from the key of the name. */
    @Nullable
    public static House ofCharacter(String key) {
        return key.matches(".*(atreides|gurney|idaho|leto|yueh|hawat).*") ? ATREIDES
                : key.matches(".*(harkonnen|baron|rabban|feyd|piter).*") ? HARKONNEN
                : key.matches(".*(corrino|sardaukar|fenring|emperor|irulan|shaddam).*") ? CORRINO
                : key.matches(".*(bene_gesserit|reverend|mohiam|sister).*") ? BENE_GESSERIT
                : key.matches(".*(fremen|naib|worm_master|stilgar|chani|farok|sietch|water_seller).*") ? FREMEN
                : key.matches(".*(smuggl|tuek|halleck_smug).*") ? SMUGGLERS : null;
    }
}
