package fr.dune.creatures;

/** Soldiers met on patrol. Drawn in the outfits of the Houses by the dune_pillards mod. */
public enum Troop {
    HARKONNEN_TROOPER("harkonnen_trooper", House.HARKONNEN, 24, 4, .29, 1.5, "lame_harkonnen", 0x1c1c20, 0x8a1f1f),
    HARKONNEN_RIFLEMAN("harkonnen_rifleman", House.HARKONNEN, 20, 2, .27, 1, "fusil_harkonnen", 0x1c1c20, 0xb9b9c0),
    HARKONNEN_OVERSEER("harkonnen_overseer", House.HARKONNEN, 44, 6, .28, 3, "lame_kindjal", 0x1c1c20, 0xe07a1f),
    SARDAUKAR("sardaukar", House.CORRINO, 50, 8, .32, 3, "lame_sardaukar", 0xd8d8d2, 0x7a1414),
    BRIGAND("brigand", House.BRIGANDS, 20, 2, .29, 1, "lame_contrebande", 0x6b5a45, 0xb08a4a),
    BRIGAND_RIFLEMAN("brigand_rifleman", House.BRIGANDS, 18, 0, .28, 1, "fusil_maula", 0x6b5a45, 0x3f6f73),
    FREMEN_WARRIOR("fremen_warrior", House.FREMEN, 28, 3, .33, 2, "lame_crys", 0x8c7452, 0x2f6fd0),
    FREMEN_RIFLEMAN("fremen_rifleman", House.FREMEN, 24, 2, .32, 1, "fusil_maula", 0x8c7452, 0xd9c59a),
    // the three armies that had no soldiers yet; they only come when a script calls them
    ATREIDES_TROOPER("atreides_trooper", House.ATREIDES, 24, 4, .30, 1.5, "lame_atreides", 0x2f4a38, 0xc8c8c0),
    CORRINO_TROOPER("corrino_trooper", House.CORRINO, 26, 4, .29, 1.5, "lame_kindjal", 0xb9b09a, 0x8a1c1c),
    SMUGGLER_TROOPER("smuggler_trooper", House.SMUGGLERS, 22, 2, .31, 1.5, "lame_contrebande", 0x3f6f73, 0x6b5a45);

    public enum House { HARKONNEN, CORRINO, BRIGANDS, FREMEN, ATREIDES, SMUGGLERS }

    public final String id;
    public final House house;
    final double health;
    final double armor;
    final double speed;
    final double damage;
    final String weapon;
    final int color1;
    final int color2;

    Troop(String id, House house, double health, double armor, double speed, double damage, String weapon,
          int color1, int color2) {
        this.id = id;
        this.house = house;
        this.health = health;
        this.armor = armor;
        this.speed = speed;
        this.damage = damage;
        this.weapon = weapon;
        this.color1 = color1;
        this.color2 = color2;
    }

    boolean ranged() {
        return weapon.startsWith("fusil_");
    }

    /** One of the soldiers who walk with a patrol leader of this kind. */
    Troop escort(net.minecraft.util.RandomSource random) {
        int dice = random.nextInt(10);
        return switch (house) {
            case HARKONNEN -> dice < 4 ? HARKONNEN_RIFLEMAN : dice < 9 || this == HARKONNEN_OVERSEER
                    ? HARKONNEN_TROOPER : HARKONNEN_OVERSEER;
            case CORRINO -> this == CORRINO_TROOPER ? CORRINO_TROOPER : SARDAUKAR;
            case ATREIDES -> ATREIDES_TROOPER;
            case SMUGGLERS -> SMUGGLER_TROOPER;
            case BRIGANDS -> dice < 5 ? BRIGAND_RIFLEMAN : BRIGAND;
            case FREMEN -> dice < 3 ? FREMEN_RIFLEMAN : FREMEN_WARRIOR;
        };
    }
}
