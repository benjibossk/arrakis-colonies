package fr.dune.pillards;

/**
 * Rolling bushes, the pure part: wind, cap and movement. No Minecraft import, so that
 * tools/test_tumbleweed.js runs it alone. Units are blocks and ticks. Nothing is allocated here.
 */
final class VirevoltantPhysique {
    static final int PLAFOND_CALME = 3, PLAFOND_TEMPETE = 12;
    /** particle setting, as the game orders it */
    static final int TOUT = 0, REDUIT = 1, MINIMAL = 2;

    static final double PESANTEUR = 0.025, CHUTE_MAX = 0.35;
    /** the highest step a bush hops over; anything taller stops it */
    static final double MARCHE = 1.05;
    static final double VENT_CALME = 0.09, VENT_TEMPETE = 0.22;
    /** beyond this distance from the player a bush fades out */
    static final double PORTEE = 64;
    /** a bush at the end of its life does not vanish closer than this */
    static final double AU_RAS = 12;
    static final float FONDU_ENTREE = 1f / 30, FONDU_SORTIE = 1f / 20;

    interface Monde {
        /** Height of the collision shape of the block above its own base: 0 if none, negative for a liquid. */
        double dessus(int x, int y, int z);
    }

    static final class Buisson {
        double x, y, z, px, py, pz;          // y is the lowest point of the ball
        double vx, vy, vz;
        double rayon = 0.45, allure = 1, phase;
        double roulis, proulis, cap, pcap;   // angle rolled, heading
        double sol;                          // last floor found under the centre
        int age, vie = 500, modele;
        float alpha, palpha;
        boolean fin, arrete;                 // fading out; stopped by a wall or water
        long alea = 1;

        void poser(double x, double y, double z) {
            this.x = px = x;
            this.y = py = sol = y;
            this.z = pz = z;
        }

        double hasard() {
            alea ^= alea << 13;
            alea ^= alea >>> 7;
            alea ^= alea << 17;
            return (alea >>> 11) * 0x1.0p-53;
        }
    }

    private VirevoltantPhysique() {}

    static int plafond(boolean tempete, int particules, boolean actif) {
        if (!actif || particules >= MINIMAL) return 0;
        int n = tempete ? PLAFOND_TEMPETE : PLAFOND_CALME;
        return particules == REDUIT ? (n + 1) / 2 : n;
    }

    private static double angleDuJour(long jour) {
        long h = jour * 0x9E3779B97F4A7C15L + 0x2545F4914F6CDD1DL;
        h = (h ^ (h >>> 30)) * 0xBF58476D1CE4E5B9L;
        h = (h ^ (h >>> 27)) * 0x94D049BB133111EBL;
        h ^= h >>> 31;
        return (h >>> 11) * 0x1.0p-53 * Math.PI * 2;
    }

    /**
     * Where the wind goes (radians, 0 toward +z, a quarter turn toward +x). It only depends on the
     * world day time, so every player sees the same wind, and it turns slowly from one day to the next.
     */
    static double ventAngle(long heure) {
        long jour = Math.floorDiv(heure, 24000L);
        double f = Math.floorMod(heure, 24000L) / 24000.0;
        f = f * f * (3 - 2 * f);
        double a = angleDuJour(jour);
        return a + Math.IEEEremainder(angleDuJour(jour + 1) - a, Math.PI * 2) * f;
    }

    static double ventVitesse(boolean tempete) {
        return tempete ? VENT_TEMPETE : VENT_CALME;
    }

    /**
     * Floor at (x, z) seen from the height ref: highest collision top from one step above down to four
     * blocks below. NaN on a liquid, negative infinity when there is nothing.
     */
    static double sol(Monde m, double x, double ref, double z) {
        int bx = (int) Math.floor(x), bz = (int) Math.floor(z);
        for (int by = (int) Math.floor(ref + 1.1), bas = (int) Math.floor(ref) - 4; by >= bas; by--) {
            double d = m.dessus(bx, by, bz);
            if (d < 0) return Double.NaN;
            if (d > 0) return by + d;
        }
        return Double.NEGATIVE_INFINITY;
    }

    /** One tick. joueurX/Z: the local player. Returns false when the bush is gone. */
    static boolean avancer(Buisson b, double angle, boolean tempete, double joueurX, double joueurZ, Monde m) {
        b.px = b.x;
        b.py = b.y;
        b.pz = b.z;
        b.proulis = b.roulis;
        b.pcap = b.cap;
        b.palpha = b.alpha;
        b.age++;
        double jx = b.x - joueurX, jz = b.z - joueurZ, loin = jx * jx + jz * jz;
        if (loin > PORTEE * PORTEE || (b.age > b.vie && loin > AU_RAS * AU_RAS)) b.fin = true;
        if (b.fin) {
            b.alpha -= FONDU_SORTIE;
            if (b.alpha <= 0) return false;
        } else {
            b.alpha = Math.min(1f, b.alpha + FONDU_ENTREE);
        }
        if (b.arrete) {                      // stopped in mid hop: it drops while fading
            if (b.y > b.sol) {
                b.vy = Math.max(-CHUTE_MAX, b.vy - PESANTEUR);
                b.y = Math.max(b.sol, b.y + b.vy);
            }
            return true;
        }

        double but = ventVitesse(tempete) * b.allure * (1 + 0.25 * Math.sin(b.age * 0.07 + b.phase));
        b.vx += (Math.sin(angle) * but - b.vx) * 0.08;
        b.vz += (Math.cos(angle) * but - b.vz) * 0.08;
        b.vy = Math.max(-CHUTE_MAX, b.vy - PESANTEUR);
        double allure = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
        double nx = b.x + b.vx, nz = b.z + b.vz;
        double ref = Math.max(b.y, b.sol);

        // what is just ahead: a wall, water, or a step to hop over
        double portee = allure > 1e-6 ? b.rayon * 0.8 / allure : 0;
        double devant = sol(m, nx + b.vx * portee, ref, nz + b.vz * portee);
        double ici = sol(m, nx, ref, nz);
        if (Double.isNaN(devant) || Double.isNaN(ici) || devant > b.sol + MARCHE || ici > b.sol + MARCHE) {
            arreter(b);
            return true;
        }
        if (devant > b.y + 0.02) b.vy = Math.max(b.vy, Math.sqrt(2 * PESANTEUR * (devant - b.y + 0.15)));
        if (ici > b.y + Math.max(b.vy, 0) + 0.02) {   // still climbing: do not walk into the block
            nx = b.x;
            nz = b.z;
            ici = sol(m, nx, ref, nz);
        }
        b.y += b.vy;
        if (ici > Double.NEGATIVE_INFINITY && !Double.isNaN(ici)) {
            b.sol = ici;
            if (b.y <= ici) {
                b.y = ici;
                b.vy = b.vy < -0.08 ? -b.vy * 0.4 : 0;
                if (b.hasard() < (tempete ? 0.09 : 0.03))
                    b.vy = (tempete ? 0.12 : 0.06) + b.hasard() * (tempete ? 0.12 : 0.07);
            }
        } else if (b.y < b.sol - 8) {
            b.fin = true;                    // gone over a cliff
        }
        double dx = nx - b.x, dz = nz - b.z, fait = Math.sqrt(dx * dx + dz * dz);
        b.x = nx;
        b.z = nz;
        b.roulis += fait / b.rayon;          // rolls exactly as far as it travels
        if (allure > 1e-4) b.cap += Math.IEEEremainder(Math.atan2(b.vx, b.vz) - b.cap, Math.PI * 2) * 0.2;
        return true;
    }

    static void arreter(Buisson b) {
        b.fin = true;
        b.arrete = true;
    }
}
