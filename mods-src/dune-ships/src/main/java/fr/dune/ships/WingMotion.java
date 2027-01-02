package fr.dune.ships;

/**
 * Where the blades of one ship are, on the client: it goes from one position to the next at its own pace, so the server
 * only has to say which position is wanted. No class of the game here.
 */
public final class WingMotion {
    /** How much the blades move: as in the film, slow and shallow for who is bothered by it, or not at all. */
    public enum Style { FULL, CALM, STILL }

    private static final double OPENING = 1.3;
    private static final double CLOSING = 2.2;
    private static final double TUCKING = 0.5;
    private static final double UNTUCKING = 0.9;
    /** Beats per second and swing in degrees, at full effort. A beat seen on screen cannot be much faster than this. */
    private static final double RATE = 5.5;
    private static final double SWING = 11;
    private static final double CALM_RATE = 1.2;
    private static final double CALM_SWING = 4;

    private double open;
    private double tuck;
    private double swing;
    private double beat;
    private boolean settled;
    private Style style = Style.FULL;

    /** One blade: degrees swept to the back from straight out, degrees up, and the bend of its tip in blocks. */
    public record Pose(double sweep, double lift, double bend) {
    }

    /** @param seconds since the last call; the first call puts the blades in place at once */
    public void move(double seconds, WingFlight.Phase phase, int effort, Style how) {
        style = how;
        boolean folded = phase == WingFlight.Phase.FOLDED;
        double wantedOpen = folded ? 0 : 1;
        double wantedTuck = phase == WingFlight.Phase.DIVING ? 1 : 0;
        double wantedSwing = phase == WingFlight.Phase.BEATING || phase == WingFlight.Phase.UNFOLDING
                ? 0.55 + 0.15 * effort : 0;
        if (!settled) {
            settled = true;
            open = wantedOpen;
            tuck = wantedTuck;
            swing = wantedSwing;
            return;
        }
        double step = Math.min(seconds, 0.25);
        // the blades stop before they fold, and are open before they beat
        if (!folded || swing < 0.05) {
            open = towards(open, wantedOpen, step / (folded ? CLOSING : OPENING));
        }
        tuck = towards(tuck, wantedTuck, step / (wantedTuck > 0 ? TUCKING : UNTUCKING));
        swing = towards(swing, open > 0.8 ? wantedSwing : 0, step * 1.6);
        beat = (beat + step * (style == Style.CALM ? CALM_RATE : RATE * (0.75 + 0.25 * swing))) % 1;
    }

    private static double towards(double now, double wanted, double most) {
        return now + Math.max(-most, Math.min(most, wanted - now));
    }

    /** True while the blades are a blur: the renderer then adds their trail. */
    public boolean blurred() {
        return style == Style.FULL && swing > 0.3;
    }

    /**
     * @param index of the blade on its flank: the blades open one after the other, and beat out of step
     * @param back  share of a beat to look back, for the trail
     */
    public Pose pose(int index, double length, double spread, double spreadLift, double folded, double foldedLift,
                     double dive, double diveLift, double back) {
        double own = smooth(Math.max(0, Math.min(1, open * 1.36 - 0.12 * (3 - index % 4))));
        double in = smooth(tuck);
        double sweep = mix(mix(folded, spread, own), dive, in * own);
        double lift = mix(mix(foldedLift, spreadLift, own), diveLift, in * own);
        double angle = 2 * Math.PI * (beat - back + OFFSET[index % 4]);
        double amount = style == Style.STILL ? 0 : swing * own * (1 - in) * (style == Style.CALM ? CALM_SWING : SWING);
        // a still blade hangs a little under its own weight when folded, and is pushed up by the air when it carries
        double bend = length * (0.012 * own - 0.01 * (1 - own)) - length * 0.0022 * amount * Math.cos(angle);
        return new Pose(sweep, lift + amount * Math.sin(angle), bend);
    }

    /** The two blades of a hub beat against each other, the rear hub follows the front one. */
    private static final double[] OFFSET = {0, 0.5, 0.25, 0.75};

    private static double mix(double a, double b, double part) {
        return a + (b - a) * part;
    }

    private static double smooth(double t) {
        return t * t * (3 - 2 * t);
    }
}
