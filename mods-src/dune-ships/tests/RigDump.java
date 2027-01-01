package fr.dune.ships;

import fr.dune.ships.WingFlight.Phase;
import java.util.Locale;

/**
 * Writes the faces the mod draws for the blades of a ship, for tools/rig_preview.py and tools/test_rig.py.
 * Arguments: from-phase, phase, seconds in that phase, piece length, axis, length, chord, then nine numbers per blade.
 * Or, for the balloons: BALLOONS, seconds of gas, seconds since the load is off, near or far, inflate, deflate, length,
 * radius, lean, then the three numbers of each root.
 */
public final class RigDump {
    public static void main(String[] args) {
        if (args[0].equals("BALLOONS")) {
            balloons(args);
            return;
        }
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

    private static void balloons(String[] args) {
        double[] n = new double[args.length];
        for (int i = 1; i < args.length; i++) {
            n[i] = i == 3 ? 0 : Double.parseDouble(args[i]);
        }
        Balloons gas = new Balloons();
        for (int i = 0; i < Math.round(n[1] * 60); i++) {
            gas.move(1 / 60.0, true, n[4], n[5]);
        }
        for (int i = 0; i < Math.round(n[2] * 60); i++) {
            gas.move(1 / 60.0, false, n[4], n[5]);
        }
        boolean far = args[3].equals("far");
        double mx = 0, mz = 0;
        int count = (args.length - 9) / 3;
        for (int i = 0; i < count; i++) {
            mx += n[9 + i * 3] / count;
            mz += n[11 + i * 3] / count;
        }
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < count; i++) {
            double x = n[9 + i * 3], y = n[10 + i * 3], z = n[11 + i * 3];
            double size = Math.hypot(x - mx, z - mz);
            Balloons.balloon((c, normals, cloth) -> {
                for (int k = 0; k < 12; k += 3) {
                    out.append(String.format(Locale.ROOT, "%.3f %.3f %.3f ", c[k] + x, c[k + 1] + y, c[k + 2] + z));
                }
                for (double v : normals) {
                    out.append(String.format(Locale.ROOT, "%.3f ", v));
                }
                for (double v : cloth) {
                    out.append(String.format(Locale.ROOT, "%.3f ", v));
                }
                out.append('\n');
            }, gas.filled(), gas.clock(), (x - mx) / size, (z - mz) / size, n[6], n[7], n[8],
                    far ? Balloons.FAR_RINGS : Balloons.RINGS, far ? Balloons.FAR_SIDES : Balloons.SIDES, i * 1.7);
        }
        System.out.print(out);
    }
}
