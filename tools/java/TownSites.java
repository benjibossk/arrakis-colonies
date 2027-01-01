package fr.dune.creatures;

import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import net.minecraft.SharedConstants;
import net.minecraft.core.BlockPos;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.RegistryDataLoader;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.Bootstrap;
import net.minecraft.server.packs.PackLocationInfo;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.PathPackResources;
import net.minecraft.server.packs.repository.PackSource;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.server.packs.resources.MultiPackResourceManager;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.levelgen.RandomState;

/**
 * The site of a town on many seeds without starting a world: the vanilla noise of the planet, read by the mod's own search.
 * Run by tools/town_sites.py. Never in the jar.
 *   TownSites datapack planet from to x1 z1 x2 z2 width depth rise minY seed...      (width, depth: the place at the corner of the town)
 */
public final class TownSites {
    public static void main(String[] a) throws Exception {
        SharedConstants.tryDetectVersion();
        net.neoforged.fml.loading.LoadingModList.of(List.of(), List.of(), List.of(), List.of(), java.util.Map.of());   // NeoForge asks for it
        Bootstrap.bootStrap();
        var info = new PackLocationInfo("town", Component.literal("town"), PackSource.BUILT_IN, Optional.empty());
        var files = new MultiPackResourceManager(PackType.SERVER_DATA, List.of(ServerPacksSource.createVanillaPackSource(), new PathPackResources(info, Path.of(a[0]))));
        var keep = Set.of(Registries.NOISE, Registries.DENSITY_FUNCTION, Registries.NOISE_SETTINGS);
        RegistryAccess read = RegistryDataLoader.load(files, RegistryAccess.fromRegistryOfRegistries(BuiltInRegistries.REGISTRY),
                RegistryDataLoader.WORLDGEN_REGISTRIES.stream().filter(d -> keep.contains(d.key())).toList());
        var settings = read.registryOrThrow(Registries.NOISE_SETTINGS).getOrThrow(ResourceKey.create(Registries.NOISE_SETTINGS, ResourceLocation.parse("dune:" + a[1])));
        int[] n = Arrays.stream(a, 2, 12).mapToInt(Integer::parseInt).toArray();
        var town = new OneSitePlacement.Around(n[0], n[1], List.of(n[2], n[3], n[4], n[5]));
        var seat = new ClearOfPlacement.Footprint(n[6], n[7], 0, 0, n[6] - 1, n[7] - 1);
        for (int s = 12; s < a.length; s++) {
            long seed = Long.parseLong(a[s]);
            long began = System.nanoTime();
            var density = RandomState.create(settings, read.lookupOrThrow(Registries.NOISE), seed).router().finalDensity();
            var found = OneSitePlacement.search(density, seed, town, it -> seat.suits(density, seed, it.x, it.z, n[8], n[9]), it -> true);
            long took = (System.nanoTime() - began) / 1_000_000;
            var site = found.site();
            int cx = site.chunk().x;
            int cz = site.chunk().z;
            Rotation turn = ClearOfPlacement.Footprint.rotation(seed, cx, cz);
            int[] h = new int[((n[4] - n[2]) / 8 + 1) * ((n[5] - n[3]) / 8 + 1)];
            int k = 0;
            int wet = 0;
            for (int x = n[2]; x <= n[4]; x += 8) {
                for (int z = n[3]; z <= n[5]; z += 8) {
                    BlockPos at = ClearOfPlacement.Footprint.turned(turn, x, z).offset(cx * 16, 0, cz * 16);
                    h[k] = ClearOfPlacement.Footprint.surface(density, at.getX(), at.getZ(), 120);
                    wet += h[k++] < 62 ? 1 : 0;
                }
            }
            Arrays.sort(h);
            BlockPos mid = ClearOfPlacement.Footprint.turned(turn, (n[2] + n[4]) / 2, (n[3] + n[5]) / 2).offset(cx * 16, 0, cz * 16);
            double dig = Arrays.stream(h).map(y -> Math.abs(y - h[h.length / 2])).average().orElse(0);
            System.out.printf("= %d %d %d %s %b %d %d %d %d %.1f %.1f %d%n", seed, cx * 16, cz * 16, turn, found.firm(),
                    Math.round(Math.hypot(mid.getX(), mid.getZ())), h[h.length / 2], h[h.length - 1] - h[0], h[h.length * 95 / 100] - h[h.length * 5 / 100],
                    dig, 100.0 * wet / h.length, took);
        }
    }
}
