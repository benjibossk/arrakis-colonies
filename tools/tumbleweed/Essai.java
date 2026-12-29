package fr.dune.pillards;

import fr.dune.pillards.VirevoltantPhysique.Buisson;
import fr.dune.pillards.VirevoltantPhysique.Monde;

/** Runs the pure part of the tumbleweeds on made-up grounds. Started by tools/test_tumbleweed.js. */
public final class Essai {
    private static int rates;

    private static void verifie(boolean ok, String quoi) {
        if (!ok) rates++;
        System.out.println((ok ? "ok   " : "FAIL ") + quoi);
    }

    /** ground made of columns: top block surface as a function of x, wind going toward +x */
    interface Relief {
        double haut(int x, int z);
    }

    private static Monde colonnes(Relief r) {
        return (x, y, z) -> {
            double h = r.haut(x, z);                 // NaN: water filling y < 0
            if (Double.isNaN(h)) return y < 0 ? -1 : 0;
            double d = h - y;
            return d >= 1 ? 1 : d > 0 ? d : 0;
        };
    }

    private static final double EST = Math.PI / 2;

    private static Buisson neuf(double y, long graine) {
        var b = new Buisson();
        b.poser(0.5, y, 0.5);
        b.rayon = 0.45;
        b.vie = 100000;
        b.alea = graine * 2 + 1;
        return b;
    }

    /** n ticks; checks on the way that the bush never sits inside the ground */
    private static boolean[] rouler(Buisson b, Relief r, int n, boolean tempete) {
        boolean vit = true, dehors = true;
        Monde m = colonnes(r);
        for (int i = 0; i < n && vit; i++) {
            vit = VirevoltantPhysique.avancer(b, EST, tempete, b.x, b.z + 20, m);
            double h = r.haut((int) Math.floor(b.x), (int) Math.floor(b.z));
            if (!Double.isNaN(h) && b.y < h - 1e-6) dehors = false;
        }
        return new boolean[] {vit, dehors};
    }

    public static void main(String[] args) {
        // caps
        verifie(VirevoltantPhysique.plafond(false, 0, true) == 3 && VirevoltantPhysique.plafond(true, 0, true) == 12, "cap: 3 when calm, 12 in a storm");
        verifie(VirevoltantPhysique.plafond(true, 2, true) == 0 && VirevoltantPhysique.plafond(false, 2, true) == 0, "cap: none with minimal particles");
        verifie(VirevoltantPhysique.plafond(true, 0, false) == 0, "cap: none when switched off");
        verifie(VirevoltantPhysique.plafond(true, 1, true) == 6 && VirevoltantPhysique.plafond(false, 1, true) == 2, "cap: halved with decreased particles");

        // wind
        double saut = 0, a0 = VirevoltantPhysique.ventAngle(0), ecart = 0;
        for (long t = 1; t <= 24000L * 8; t++) {
            double a = VirevoltantPhysique.ventAngle(t);
            saut = Math.max(saut, Math.abs(Math.IEEEremainder(a - VirevoltantPhysique.ventAngle(t - 1), Math.PI * 2)));
            if (t % 24000 == 0) ecart = Math.max(ecart, Math.abs(Math.IEEEremainder(a - a0, Math.PI * 2)));
        }
        verifie(saut < 0.001, "wind: turns smoothly, also across midnight (largest step " + saut + " rad/tick)");
        verifie(ecart > 0.5, "wind: changes from day to day");
        verifie(VirevoltantPhysique.ventAngle(123456) == VirevoltantPhysique.ventAngle(123456), "wind: same day time, same wind");

        // flat ground
        Relief plat = (x, z) -> 0;
        var b = neuf(0, 1);
        double chemin = 0, roule = 0, plusHaut = 0;
        for (int i = 0; i < 400; i++) {
            double x = b.x, z = b.z, r = b.roulis;
            VirevoltantPhysique.avancer(b, EST, false, b.x, b.z + 20, colonnes(plat));
            chemin += Math.hypot(b.x - x, b.z - z);
            roule += b.roulis - r;
            plusHaut = Math.max(plusHaut, b.y);
        }
        verifie(b.x > 25 && b.x < 50 && Math.abs(b.z - 0.5) < 1e-6, "flat: goes downwind (x=" + b.x + ")");
        verifie(Math.abs(roule * b.rayon - chemin) < 1e-6 && roule > 10, "flat: rolls exactly the distance travelled");
        verifie(plusHaut > 0.05 && plusHaut < 0.9 && b.y >= 0, "flat: small bounces only (" + plusHaut + ")");
        var c = neuf(0, 1);
        rouler(c, plat, 400, true);
        verifie(c.x > b.x * 1.6, "storm: much faster");

        // steps
        Relief marche = (x, z) -> x >= 6 ? 1 : 0;
        Relief escalier = (x, z) -> Math.max(0, Math.min(10, (x - 4) / 2));
        Relief descente = (x, z) -> -Math.max(0, Math.min(10, (x - 4) / 2));
        for (boolean tempete : new boolean[] {false, true}) {
            String quand = tempete ? " (storm)" : " (calm)";
            boolean monte = true, haut = true, bas = true;
            for (long g = 1; g <= 40; g++) {
                b = neuf(0, g);
                boolean[] r = rouler(b, marche, tempete ? 150 : 250, tempete);
                monte &= r[0] && r[1] && b.x > 8 && !b.arrete;
                b = neuf(0, g);
                r = rouler(b, escalier, tempete ? 260 : 500, tempete);
                haut &= r[1] && b.x > 24 && b.sol == 10 && !b.arrete;
                b = neuf(0, g);
                r = rouler(b, descente, tempete ? 260 : 500, tempete);
                bas &= r[0] && r[1] && b.x > 24 && b.sol == -10 && !b.arrete;
            }
            verifie(monte, "relief: hops a one block step" + quand);
            verifie(haut, "relief: climbs a staircase without sinking into it" + quand);
            verifie(bas, "relief: follows the ground down" + quand);
        }

        // obstacles
        Relief mur = (x, z) -> x >= 6 ? 3 : 0;
        Relief deux = (x, z) -> x >= 6 ? 2 : 0;
        Relief eau = (x, z) -> x >= 6 ? Double.NaN : 0;
        Monde barriere = (x, y, z) -> y < 0 ? 1 : y == 0 && x == 6 ? 1.5 : 0;
        for (var cas : new Object[][] {{mur, "a wall"}, {deux, "a two block ledge"}, {eau, "water"}}) {
            boolean ok = true;
            for (long g = 1; g <= 40; g++) {
                b = neuf(0, g);
                boolean[] r = rouler(b, (Relief) cas[0], 300, g % 2 == 0);
                ok &= !r[0] && b.arrete && b.x < 6 && b.alpha <= 0;
            }
            verifie(ok, "obstacle: stops and fades out before " + cas[1]);
        }
        b = neuf(0, 3);
        boolean vit = true;
        for (int i = 0; i < 300 && vit; i++) vit = VirevoltantPhysique.avancer(b, EST, true, b.x, b.z + 20, barriere);
        verifie(!vit && b.x < 6, "obstacle: a fence stops it");

        b = neuf(0, 8);
        b.y = 1.5;
        b.alpha = 1;
        VirevoltantPhysique.arreter(b);
        for (int i = 0; i < 15; i++) VirevoltantPhysique.avancer(b, EST, false, b.x, b.z + 20, colonnes(plat));
        verifie(b.y == 0 && b.x == 0.5, "obstacle: stopped in mid air, it drops to the ground");

        b = neuf(0, 4);
        Relief falaise = (x, z) -> x >= 6 ? -40 : 0;
        boolean[] r = rouler(b, falaise, 400, false);
        verifie(!r[0] && b.y > -30, "cliff: fades out while falling");

        // fading
        b = neuf(0, 5);
        VirevoltantPhysique.avancer(b, EST, false, 0, 20, colonnes(plat));
        verifie(b.alpha > 0 && b.alpha < 0.1f, "fade: appears gradually");
        b = neuf(0, 6);
        b.vie = 10;
        for (int i = 0; i < 100; i++) VirevoltantPhysique.avancer(b, EST, false, b.x, b.z + 3, colonnes(plat));
        verifie(!b.fin && b.alpha == 1, "fade: an old bush does not vanish next to the player");
        VirevoltantPhysique.avancer(b, EST, false, b.x, b.z + 30, colonnes(plat));
        verifie(b.fin && b.alpha < 1 && b.alpha > 0.9f, "fade: farther away it fades out");
        b = neuf(0, 7);
        VirevoltantPhysique.avancer(b, EST, false, 200, 0, colonnes(plat));
        verifie(b.fin, "fade: left behind, it goes away");

        System.out.println(rates == 0 ? "PHYSICS OK" : "PHYSICS FAILED: " + rates);
        System.exit(rates == 0 ? 0 : 1);
    }
}
