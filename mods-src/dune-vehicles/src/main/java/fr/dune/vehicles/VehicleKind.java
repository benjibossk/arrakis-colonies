package fr.dune.vehicles;

import net.minecraft.world.phys.Vec3;

/** Tuning of the vehicles. Speeds are in blocks per tick, seats in blocks (right, up, forward). */
public enum VehicleKind {
    SANDBIKE("sandbike", 1.7F, 1.2F, 20F, 0.75F, 0.45F, 5.0F, 7F, 2,
            new Vec3(0, 0.8125, -0.25)),
    BUGGY("buggy", 2.75F, 2.5F, 40F, 0.50F, 0.40F, 4.0F, 10F, 3,
            new Vec3(-0.34, 1.0625, 0.4375), new Vec3(0.34, 1.0625, 0.4375),
            new Vec3(-0.34, 1.0625, -0.5), new Vec3(0.34, 1.0625, -0.5)),
    ORNITHOPTER("ornithopter", 2.2F, 1.4F, 30F, 1.00F, 0.12F, 3.5F, 0F, 0,
            new Vec3(0, 0.68, 0.38), new Vec3(0, 0.68, -0.44)),
    /**
     * The suspensor van: closed four-seater, quick on rock and road, slow in the sand. It took the place of the wheeled
     * car of 1.4 and keeps its id, its speeds, its trunk and its fuels, so the cars of a saved world stay good.
     */
    GROUNDCAR("groundcar", 2.75F, 2.9F, 45F, 0.25F, 0.55F, 4.0F, 0F, 4,
            new Vec3(-0.5, 1.3125, 0.5), new Vec3(0.5, 1.3125, 0.5),
            new Vec3(-0.5, 1.3125, -0.4375), new Vec3(0.5, 1.3125, -0.4375)),
    /** Open troop sled held just over the ground: a pilot and six soldiers, all standing on a deck 1.25 up. */
    SUSPENSOR_SLED("suspensor_sled", 2.4F, 1.9F, 50F, SledRules.SPEED, SledRules.SPEED, 3.0F, 0F, 2,
            new Vec3(0, 1.25, 1.375),
            new Vec3(-0.5, 1.25, 0.75), new Vec3(0.5, 1.25, 0.75),
            new Vec3(-0.5, 1.25, -0.375), new Vec3(0.5, 1.25, -0.375),
            new Vec3(-0.5, 1.25, -1.5), new Vec3(0.5, 1.25, -1.5)),
    /** Closed four-seater held up by suspensors, the car of a noble House: all seated behind smoked glass. */
    SUSPENSOR_SCARAB("suspensor_scarab", 2.75F, 2.5F, 45F, ScarabRules.SPEED, ScarabRules.ROAD_SPEED, 3.5F, 0F, 5,
            new Vec3(-0.5, 0.75, 0.375), new Vec3(0.5, 0.75, 0.375),
            new Vec3(-0.5, 0.75, -0.625), new Vec3(0.5, 0.75, -0.625)),
    /** Closed transport for eight. Its nose and its tail reach far beyond the box: see HullRules. */
    SUSPENSOR_SHUTTLE("suspensor_shuttle", 3.25F, 3.65F, 60F, DriftRules.SHUTTLE_SPEED, DriftRules.SHUTTLE_ROAD_SPEED, 2.5F, 0F, 6,
            new Vec3(-0.765625, 1.5, 1.4375), new Vec3(0.765625, 1.5, 1.4375),
            new Vec3(-0.765625, 1.5, 0.4375), new Vec3(0.765625, 1.5, 0.4375),
            new Vec3(-0.765625, 1.5, -0.5625), new Vec3(0.765625, 1.5, -0.5625),
            new Vec3(-0.53125, 1.5, -1.5625), new Vec3(0.53125, 1.5, -1.5625)),
    /** One seat in a glass ball over a turbine: quick, frail, no trunk. It stands on three legs when it stops. */
    SUSPENSOR_SPOTTER("suspensor_spotter", 2.5F, 3.2F, 25F, DriftRules.SPOTTER_SPEED, DriftRules.SPOTTER_SPEED, 4.5F, 0F, 3,
            new Vec3(0, 1.4375, -0.3125)),
    /** Prop of the story: empty, not an item, never driven. The quest script places and removes it. */
    ROYAL_CART("royal_cart", 3.0F, 3.5F, 20F, 0F, 0F, 0F, 0F, 0);

    public final String id;
    public final float width;
    public final float height;
    public final float maxHealth;
    /** Ground vehicles: top speed on sand. Ornithopter: top speed in the air. */
    public final float speed;
    /** Ground vehicles: top speed off sand. Ornithopter: taxi speed on the ground. */
    public final float slowSpeed;
    public final float turnRate;
    /** Wheel radius in model pixels, used by the renderer. */
    public final float wheelRadius;
    /** Worm sign added per tick while driving on sand in the desert. */
    public final int wormSign;
    public final Vec3[] seats;

    VehicleKind(String id, float width, float height, float maxHealth, float speed, float slowSpeed,
            float turnRate, float wheelRadius, int wormSign, Vec3... seats) {
        this.id = id;
        this.width = width;
        this.height = height;
        this.maxHealth = maxHealth;
        this.speed = speed;
        this.slowSpeed = slowSpeed;
        this.turnRate = turnRate;
        this.wheelRadius = wheelRadius;
        this.wormSign = wormSign;
        this.seats = seats;
    }

    public boolean flies() {
        return this == ORNITHOPTER;
    }

    /** Held up by suspensors: riders stand, it crosses water and labours uphill. */
    public boolean floats() {
        return this == SUSPENSOR_SLED;
    }

    /** Closed craft held just over the ground by suspensors: riders sit, it climbs like a car, deep water stops it. */
    public boolean glides() {
        return this == SUSPENSOR_SCARAB || this == GROUNDCAR || this == SUSPENSOR_SHUTTLE || this == SUSPENSOR_SPOTTER;
    }

    /** The nose and the tail that stick out of the box, or null when nothing worth stopping does. */
    public HullRules.Hull hull() {
        return this == SUSPENSOR_SHUTTLE ? HullRules.SHUTTLE : null;
    }

    /** Model parts that shine at full light, from a second texture. */
    public boolean lit() {
        return this == SUSPENSOR_SLED || glides();
    }

    /** Scenery of a mission: no item, no rider, no damage, no physics. */
    public boolean story() {
        return this == ROYAL_CART;
    }

    /** The engine of the fuel table: "light" ground engines also run on seed oil, "craft" that float or fly do not.
     * The van counts as "light": it must go on taking the oil the wheeled car took. */
    public String fuelClass() {
        return flies() || floats() || glides() && this != GROUNDCAR ? "craft" : "light";
    }
}
