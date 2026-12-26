package fr.dune.creatures;

import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.MobCategory;

/** Animals of the six planets. Models and textures: tools/creatures_dune.py. */
public enum Species {
    MUADDIB("muaddib", Nature.SHY, MobCategory.AMBIENT, .4F, .4F, 4, .30, 0, SoundEvents.RABBIT_AMBIENT, SoundEvents.RABBIT_HURT, 0xc9a26b, 0x4a3322),
    KIT_FOX("kit_fox", Nature.SHY, MobCategory.AMBIENT, .6F, .7F, 10, .32, 0, SoundEvents.FOX_AMBIENT, SoundEvents.FOX_HURT, 0xd8b98a, 0xf2e6d0),
    SCORPION("scorpion", Nature.HOSTILE, MobCategory.MONSTER, 1.1F, .6F, 16, .30, 3, SoundEvents.SPIDER_AMBIENT, SoundEvents.SPIDER_HURT, 0x3a2a1c, 0xb07a35),
    SANDTROUT("sandtrout", Nature.PLACID, MobCategory.AMBIENT, .9F, .3F, 8, .10, 0, null, SoundEvents.SLIME_HURT_SMALL, 0xb59a78, 0x6d5a48),
    CIELAGO("cielago", Nature.FLYING, MobCategory.AMBIENT, .5F, .5F, 5, .45, 0, SoundEvents.BAT_AMBIENT, SoundEvents.BAT_HURT, 0x4b3c33, 0x9b7c60),
    DESERT_HAWK("desert_hawk", Nature.FLYING, MobCategory.AMBIENT, .7F, .6F, 10, .50, 0, null, SoundEvents.PARROT_HURT, 0x7a5533, 0xe6d3ae),
    CALADAN_BULL("caladan_bull", Nature.NEUTRAL, MobCategory.CREATURE, 1.5F, 1.7F, 40, .25, 8, SoundEvents.COW_AMBIENT, SoundEvents.COW_HURT, 0x1d1714, 0xd8cdb8),
    SEA_BIRD("sea_bird", Nature.FLYING, MobCategory.AMBIENT, .6F, .5F, 6, .42, 0, null, SoundEvents.PARROT_HURT, 0xf0f0ee, 0x7d8b95),
    PANTHER_FISH("panther_fish", Nature.FISH, MobCategory.WATER_CREATURE, .9F, .6F, 14, 1.1, 4, null, SoundEvents.COD_HURT, 0x20303a, 0xd1b34a),
    WAR_HOUND("war_hound", Nature.HOSTILE, MobCategory.MONSTER, .9F, 1.0F, 24, .34, 5, SoundEvents.WOLF_GROWL, SoundEvents.WOLF_HURT, 0x232326, 0xa52a1c),
    FOUNDRY_RAT("foundry_rat", Nature.SHY, MobCategory.AMBIENT, .5F, .4F, 6, .30, 0, SoundEvents.SILVERFISH_AMBIENT, SoundEvents.SILVERFISH_HURT, 0x3b3836, 0xb58a83),
    SMOG_CROW("smog_crow", Nature.FLYING, MobCategory.AMBIENT, .5F, .5F, 6, .42, 0, null, SoundEvents.PARROT_HURT, 0x15151a, 0x4b4b55),
    PEACOCK("peacock", Nature.SHY, MobCategory.CREATURE, .8F, 1.1F, 8, .22, 0, SoundEvents.CHICKEN_AMBIENT, SoundEvents.CHICKEN_HURT, 0x1b4fa0, 0x2f9a6b),
    PARK_DEER("park_deer", Nature.SHY, MobCategory.CREATURE, .9F, 1.5F, 16, .28, 0, null, SoundEvents.GOAT_HURT, 0xa06a3c, 0xf0e0c4),
    IMPERIAL_LION("imperial_lion", Nature.NEUTRAL, MobCategory.CREATURE, 1.2F, 1.3F, 36, .30, 7, SoundEvents.POLAR_BEAR_AMBIENT, SoundEvents.POLAR_BEAR_HURT, 0xc99a4f, 0x6a3c1c),
    LAZA_TIGER("laza_tiger", Nature.HOSTILE, MobCategory.MONSTER, 1.2F, 1.3F, 34, .34, 8, SoundEvents.POLAR_BEAR_WARNING, SoundEvents.POLAR_BEAR_HURT, 0xa8692f, 0x1d1512),
    MOOR_GOAT("moor_goat", Nature.SHY, MobCategory.CREATURE, .9F, 1.2F, 14, .28, 0, SoundEvents.GOAT_AMBIENT, SoundEvents.GOAT_HURT, 0x8f8b84, 0x3a3632),
    D_WOLF("d_wolf", Nature.HOSTILE, MobCategory.MONSTER, 1.1F, 1.4F, 34, .35, 8, SoundEvents.WOLF_GROWL, SoundEvents.WOLF_HURT, 0x8d857a, 0x3a3633),
    /** The bat of a distrans message: flies where the server script sends it, never comes by itself. */
    MESSENGER("cielago_messenger", Nature.FLYING, MobCategory.AMBIENT, .5F, .6F, 5, .40, 0, null, SoundEvents.BAT_HURT, 0x8a7258, 0xb5642c);

    public enum Nature { SHY, NEUTRAL, HOSTILE, PLACID, FLYING, FISH }

    public final String id;
    public final Nature nature;
    final MobCategory category;
    final float width;
    final float height;
    final double health;
    final double speed;
    final double damage;
    final SoundEvent ambient;
    final SoundEvent hurt;
    final int color1;
    final int color2;

    Species(String id, Nature nature, MobCategory category, float width, float height, double health, double speed,
            double damage, SoundEvent ambient, SoundEvent hurt, int color1, int color2) {
        this.id = id;
        this.nature = nature;
        this.category = category;
        this.width = width;
        this.height = height;
        this.health = health;
        this.speed = speed;
        this.damage = damage;
        this.ambient = ambient;
        this.hurt = hurt;
        this.color1 = color1;
        this.color2 = color2;
    }
}
