package fr.dune.creatures;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.levelgen.DensityFunction;

/**
 * Runs the mod's own ground check outside the game, on the real vanilla classes, for tools/test_footprint.py. Never in the jar.
 * One command per line on standard input, one answer per line:
 *   rot seed cx cz
 *   points seed cx cz width depth x1 z1 x2 z2      the blocks the check reads, the middle of the piece first
 *   suits seed cx cz width depth x1 z1 x2 z2 maxRise minY heightsFile      (file: "x z topBlock" lines)
 *   old seed cx cz radius maxRise minY heightsFile
 *   same oldJar cases    the check without a footprint against the one of an older jar, on random ground
 */
public final class FootprintProbe {
    static class Ground implements DensityFunction {
        final Map<Long, Integer> tops;
        long asked;
        boolean missing;

        Ground(Map<Long, Integer> tops) {
            this.tops = tops;
        }

        @Override
        public double compute(DensityFunction.FunctionContext c) {
            asked++;
            Integer top = tops.get(BlockPos.asLong(c.blockX(), 0, c.blockZ()));
            if (top == null) {
                missing = true;
                return -1;
            }
            return c.blockY() <= top ? 1 : -1;
        }

        @Override
        public void fillArray(double[] values, DensityFunction.ContextProvider provider) {
            throw new UnsupportedOperationException();
        }

        @Override
        public DensityFunction mapAll(DensityFunction.Visitor visitor) {
            return this;
        }

        @Override
        public double minValue() {
            return -1;
        }

        @Override
        public double maxValue() {
            return 1;
        }

        @Override
        public net.minecraft.util.KeyDispatchDataCodec<? extends DensityFunction> codec() {
            throw new UnsupportedOperationException();
        }
    }

    private static Ground read(String file) throws Exception {
        Map<Long, Integer> tops = new HashMap<>();
        for (String line : Files.readAllLines(Path.of(file))) {
            String[] p = line.split(" ");
            tops.put(BlockPos.asLong(Integer.parseInt(p[0]), 0, Integer.parseInt(p[1])), Integer.parseInt(p[2]));
        }
        return new Ground(tops);
    }

    private static int num(String[] a, int i) {
        return Integer.parseInt(a[i]);
    }

    public static void main(String[] args) throws Exception {
        net.minecraft.SharedConstants.tryDetectVersion();
        net.neoforged.fml.loading.LoadingModList.of(List.of(), List.of(), List.of(), List.of(), Map.of());   // NeoForge asks for it
        net.minecraft.server.Bootstrap.bootStrap();   // DensityFunction wants the registries
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        for (String line = in.readLine(); line != null; line = in.readLine()) {
            String[] a = line.split(" ");
            if (a[0].equals("rot")) {
                System.out.println("= " + ClearOfPlacement.Footprint.rotation(Long.parseLong(a[1]), num(a, 2), num(a, 3)));
                continue;
            }
            if (a[0].equals("points")) {
                ClearOfPlacement.Footprint foot = new ClearOfPlacement.Footprint(num(a, 4), num(a, 5), num(a, 6), num(a, 7), num(a, 8), num(a, 9));
                StringBuilder out = new StringBuilder();
                for (BlockPos p : foot.points(Long.parseLong(a[1]), num(a, 2), num(a, 3))) {
                    out.append(p.getX()).append(',').append(p.getZ()).append(' ');
                }
                System.out.println("= " + out.toString().trim());
                continue;
            }
            if (a[0].equals("same")) {
                System.out.println("= " + same(a[1], num(a, 2)));
                continue;
            }
            long seed = Long.parseLong(a[1]);
            int cx = num(a, 2);
            int cz = num(a, 3);
            boolean ok;
            Ground ground;
            if (a[0].equals("suits")) {
                ground = read(a[12]);
                ClearOfPlacement.Footprint foot = new ClearOfPlacement.Footprint(num(a, 4), num(a, 5), num(a, 6), num(a, 7), num(a, 8), num(a, 9));
                ok = foot.suits(ground, seed, cx, cz, num(a, 10), num(a, 11));
            } else {
                ground = read(a[7]);
                ok = new ClearOfPlacement.Ground(num(a, 4), num(a, 5), num(a, 6), Optional.empty()).suits(ground, seed, cx, cz, cx * 16 + 8, cz * 16 + 8);
            }
            System.out.println("= " + ok + " " + ground.asked + (ground.missing ? " MISSING" : ""));
        }
    }

    /** Ground rolling enough to be refused about half of the time, the same for both. */
    private static DensityFunction rolling(long seed, int[] count) {
        Random r = new Random(seed);
        int base = 40 + r.nextInt(60);
        double a = r.nextDouble() * 14;
        double f = 0.01 + r.nextDouble() * 0.08;
        return new Ground(Map.of()) {
            @Override
            public double compute(DensityFunction.FunctionContext c) {
                count[0]++;
                return c.blockY() <= base + a * Math.sin(c.blockX() * f) + a * Math.cos(c.blockZ() * f * 1.3) ? 1 : -1;
            }
        };
    }

    private static String same(String oldJar, int cases) throws Exception {
        URL[] urls = {new File(oldJar).toURI().toURL()};
        // child first for the mod's own classes, or the new ones of the class path would answer for the old jar
        try (URLClassLoader old = new URLClassLoader(urls, FootprintProbe.class.getClassLoader()) {
            @Override
            protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
                if (!name.startsWith("fr.dune.creatures.")) {
                    return super.loadClass(name, resolve);
                }
                Class<?> known = findLoadedClass(name);
                return known != null ? known : findClass(name);
            }
        }) {
            var type = old.loadClass("fr.dune.creatures.ClearOfPlacement$Ground");
            var make = type.getDeclaredConstructor(int.class, int.class, int.class);
            make.setAccessible(true);
            var suits = type.getDeclaredMethod("suits", DensityFunction.class, int.class, int.class);
            suits.setAccessible(true);
            Random r = new Random(7);
            int differ = 0;
            int accepted = 0;
            for (int i = 0; i < cases; i++) {
                int radius = 8 + r.nextInt(40);
                int rise = 4 + r.nextInt(20);
                int low = r.nextInt(3) == 0 ? 64 : -64;
                int x = r.nextInt(20000) - 10000;
                int z = r.nextInt(20000) - 10000;
                long seed = r.nextLong();
                int[] before = new int[1];
                int[] after = new int[1];
                boolean was = (boolean) suits.invoke(make.newInstance(radius, rise, low), rolling(seed, before), x, z);
                boolean is = new ClearOfPlacement.Ground(radius, rise, low, Optional.empty()).suits(rolling(seed, after), seed, x >> 4, z >> 4, x, z);
                differ += was != is || before[0] != after[0] ? 1 : 0;
                accepted += is ? 1 : 0;
            }
            return differ + " " + accepted;
        }
    }
}
