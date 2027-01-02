package fr.dune.ships;

/**
 * How a winged ship flies: the blades unfold before it leaves the ground, beat while it is driven, stay spread while it
 * glides and fold back in a dive. Worked out once per tick from the keys and from what is under the ship; no class of
 * the game here, so that it can be tested alone. Speeds are in blocks per second, angles in degrees.
 */
public final class WingFlight {
    public enum Phase { FOLDED, UNFOLDING, BEATING, GLIDING, DIVING }

    /** From the first key to the moment the ship leaves the ground. */
    static final int UNFOLD_TICKS = 30;
    /** No dive goes faster than this, all directions together. */
    static final double DIVE_MOST = 20;
    private static final double DIVE_GAIN = 1.35;
    /** Share of the speed of a dive that goes down. */
    private static final double DIVE_SLOPE = 0.45;
    static final double DIVE_PITCH = 14;
    private static final double PULL_PITCH = -6;
    /** The keys are held this long before the nose goes down, so that a brush of the key is not a dive. */
    private static final int DIVE_HOLD = 8;
    /** Free height needed to start a dive, and the one at which the ship pulls out by itself. */
    static final double DIVE_FROM = 28;
    static final double PULL_AT = 20;
    private static final int PULL_TICKS = 30;
    private static final double PULL_CLIMB = 2.5;
    /** Height kept after such a rescue as long as the keys of the dive are still held. */
    static final double KEPT = 14;
    static final double GLIDE_SINK = 1.2;
    private static final double GLIDE_LOSS = 0.4;
    /** Speed won in a dive is lost at this rate. */
    private static final double EXCESS_LOSS = 1.5;
    /** Shares of the top speed at which a glide starts and ends. */
    private static final double GLIDE_FROM = 0.5;
    private static final double GLIDE_TO = 0.35;
    /** No glide lower than this: a player who lets go of everything stops in the air instead. */
    static final double GLIDE_LOW = 12;
    private static final double PITCH_STEP = 1.2;

    /**
     * @param top     top speed of the ship
     * @param wanted  speed asked for by the keys, already 0 when the way is shut
     * @param forward key, as are {@code up}
     * @param running speed along the heading now
     * @param under   free height under the ship
     * @param ahead   the same, with the ground it will be over in the next seconds
     * @param blocked the world ends in front of the ship
     */
    record Input(double top, double wanted, double forward, double up, double running, double under, double ahead,
                 boolean manned, boolean powered, boolean blocked) {
    }

    private Phase phase = Phase.FOLDED;
    private int unfolding;
    private int held;
    private int pull;
    /** The dive was ended by the ground: a new one needs the keys to be let go first. */
    private boolean latched;
    private boolean glided;
    private double carried;
    private double pitch;

    private double speed;
    private double climb = Double.NaN;
    private double burn = 1;
    private int effort;

    Phase phase() {
        return phase;
    }

    double speed() {
        return speed;
    }

    /** NaN when the ordinary drive decides. */
    double climb() {
        return climb;
    }

    /** Nose down is positive. */
    double pitch() {
        return pitch;
    }

    /** Share of the usual fuel. */
    double burn() {
        return burn;
    }

    /** How hard the blades beat, 0 to 3. */
    int effort() {
        return effort;
    }

    /** On the ground. True once the blades are open and beating, after the pilot asked to leave. */
    boolean ground(boolean manned, boolean leave) {
        if (!manned) {
            unfolding = 0;
        } else if (leave || unfolding > 0) {
            unfolding++;
        }
        phase = unfolding > 0 ? Phase.UNFOLDING : Phase.FOLDED;
        effort = unfolding > 0 ? 2 : 0;
        pitch = 0;
        carried = 0;
        pull = 0;
        if (unfolding < UNFOLD_TICKS) {
            return false;
        }
        unfolding = 0;
        phase = Phase.BEATING;
        return true;
    }

    /** Something took the ground away: the blades open in the air. */
    void fall() {
        unfolding = 0;
        phase = Phase.BEATING;
    }

    void fly(Input in) {
        boolean keys = in.manned && in.forward > 0 && in.up < 0;
        if (!keys) {
            held = 0;
            latched = false;
        }
        if (in.forward != 0 || in.up != 0) {
            glided = false;
        }
        Phase before = phase;
        if (before == Phase.DIVING) {
            boolean low = in.ahead < PULL_AT;
            if (!keys || low || in.blocked || !in.powered) {
                latched = keys;
                pull = PULL_TICKS;
                carried = Math.max(in.running, 0);
                phase = Phase.BEATING;
            }
        } else if (keys && !latched && in.powered && !in.blocked && in.ahead > DIVE_FROM && in.running > in.top * GLIDE_FROM) {
            if (++held >= DIVE_HOLD) {
                phase = Phase.DIVING;
            }
        } else {
            held = 0;
        }
        if (phase != Phase.DIVING) {
            glide(in, before);
        }

        climb = Double.NaN;
        speed = in.wanted;
        burn = 1;
        double nose = 0;
        switch (phase) {
            case DIVING -> {
                double total = Math.min(DIVE_MOST, in.top * DIVE_GAIN);
                climb = -total * DIVE_SLOPE;
                speed = Math.sqrt(total * total - climb * climb);
                carried = Math.max(in.running, 0);
                burn = 0.5;
                nose = DIVE_PITCH;
                pull = 0;
            }
            case GLIDING -> {
                carry(in.top, GLIDE_LOSS);
                speed = Math.max(in.wanted, carried);
                if (in.powered) {
                    climb = -GLIDE_SINK;
                    burn = 0.1;
                }
            }
            default -> {
                carry(in.top, EXCESS_LOSS);
                // what a dive has won is only kept by whoever goes on
                if (in.manned && in.forward > 0 && !in.blocked && carried > in.top) {
                    speed = Math.max(in.wanted, carried);
                } else {
                    carried = Math.min(carried, in.top);
                }
            }
        }
        if (pull > 0) {
            pull--;
            if (in.blocked || !in.powered) {
                pull = 0;
            } else if (in.up <= 0) {
                climb = PULL_CLIMB * pull / PULL_TICKS;
                nose = PULL_PITCH;
            }
        } else if (latched) {
            climb = Math.max(0, Math.min(PULL_CLIMB, (KEPT - in.ahead) * 0.7));
        }
        if (latched && in.ahead < 0) {
            // a cliff in front of someone who still holds the keys
            speed = 0;
            climb = PULL_CLIMB;
        }
        pitch += Math.max(-PITCH_STEP, Math.min(PITCH_STEP, nose - pitch));
        effort = phase != Phase.BEATING ? 0 : in.up > 0 || Math.abs(in.running) < 3 ? 3 : in.up < 0 ? 1 : 2;
    }

    private void glide(Input in, Phase before) {
        boolean letGo = in.manned && in.forward == 0 && in.up == 0;
        boolean room = !in.blocked && in.ahead > GLIDE_LOW;
        boolean gliding;
        if (!in.powered) {
            // spread in any case; the speed is kept as long as nothing is in the way
            phase = Phase.GLIDING;
            if (before != Phase.GLIDING) {
                carried = Math.max(in.running, 0);
            }
            if (!in.manned || in.forward < 0 || !room) {
                carried = 0;
            }
            return;
        }
        if (before == Phase.GLIDING) {
            gliding = letGo && room && carried > in.top * GLIDE_TO;
        } else {
            gliding = letGo && room && !glided && in.running > in.top * GLIDE_FROM;
            if (gliding) {
                carried = in.running;
            }
        }
        if (before == Phase.GLIDING && !gliding) {
            glided = true;
        }
        phase = gliding ? Phase.GLIDING : Phase.BEATING;
    }

    private void carry(double top, double loss) {
        carried = Math.max(0, carried - (carried > top ? EXCESS_LOSS : loss) / 20);
    }
}
