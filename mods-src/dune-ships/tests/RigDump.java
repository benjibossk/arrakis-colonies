package fr.dune.ships;

import fr.dune.ships.WingFlight.Phase;
import java.util.Locale;

/**
 * Writes the faces the mod draws for the blades of a ship, for tools/rig_preview.py and tools/test_rig.py.
 * Arguments: from-phase, phase, seconds in that phase, piece length, axis, length, chord, then nine numbers per blade.
 */
public final class RigDump {
    public static void main(String[] args) {
        WingMotion motion = new WingMotion();
        for (int i = 0; i < 300; i++) {
            motion.move(1 / 60.0, Phase.valueOf(args[0]), 2, WingMotion.Style.FULL);
        }
        for (int i = 0; i < Double.parseDouble(args[2]) * 60; i++) {
            motion.move(1 / 60.0, Phase.valueOf(args[1]), 2, WingMotion.Style.FULL);
        }
        double[] n = new double[args.length];
        for (int i = 3; i < args.length; i++) {
            n[i] = Double.parseDouble(args[i]);
        }
        StringBuilder out = new StringBuilder();
        double[][] passes = motion.blurred() ? new double[][] {{0, 255}, {0.09, 90}, {0.18, 45}} : new double[][] {{0, 255}};
        for (double[] pass : passes) {
            for (int i = 7; i < args.length; i += 9) {
                WingMotion.Pose pose = motion.pose((i - 7) / 9, n[5], n[i + 3], n[i + 4], n[i + 5], n[i + 6], n[i + 7], n[i + 8], pass[0]);
                for (int side = -1; side <= 1; side += 2) {
                    double x = side > 0 ? n[i] : 2 * n[4] - n[i], y = n[i + 1], z = n[i + 2];
                    RigMesh.blade((material, c, nx, ny, nz, u, v) -> {
                        out.append(material).append(' ').append((int) pass[1]);
                        for (int k = 0; k < 12; k += 3) {
                            out.append(String.format(Locale.ROOT, " %.3f %.3f %.3f", c[k] + x, c[k + 1] + y, c[k + 2] + z));
                        }
                        out.append(String.format(Locale.ROOT, " %.3f %.3f %.3f%n", nx, ny, nz));
                    }, pose, n[5], n[6], side, n[3], pass[1] < 255);
                }
            }
        }
        System.out.print(out);
    }
}
