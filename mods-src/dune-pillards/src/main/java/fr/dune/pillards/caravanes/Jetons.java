package fr.dune.pillards.caravanes;

import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;

/** What the rewritten classes call: Arrakis in place of the overworld, our goods in place of the vanilla ones. */
public final class Jetons {
    /** Same id as datapacks/arrakis/data/dune/dimension/arrakis.json. */
    private static final ResourceKey<Level> ARRAKIS =
        ResourceKey.create(Registries.DIMENSION, ResourceLocation.fromNamespaceAndPath("dune", "arrakis"));

    private Jetons() {
    }

    public static ResourceKey<Level> arrakis() {
        return ARRAKIS;
    }

    /** The items are those of the pack (KubeJS): looked up at each call, once everything is registered. */
    private static Item dune(String id) {
        return BuiltInRegistries.ITEM.getOptional(ResourceLocation.fromNamespaceAndPath("dune", id))
            .orElseThrow(() -> new IllegalStateException("Missing item dune:" + id));
    }

    public static Item monnaie() {
        return dune("solari");
    }

    public static Item appel() {
        return dune("plasteel_sheet");
    }

    public static Item soin() {
        return dune("suk_medical_kit");
    }

    public static Item boisson() {
        return dune("sapho");
    }

    public static Item archive() {
        return dune("filmbook");
    }

    public static Item outre() {
        return dune("literjon");
    }

    /** Region of a caravan: on Arrakis, whatever the biome, the goods of the dunes. */
    @SuppressWarnings({"unchecked", "rawtypes"})
    public static Enum<?> region(Enum<?> region, Level level) {
        return level.dimension() == ARRAKIS ? Enum.valueOf((Class) region.getDeclaringClass(), "DUNES") : region;
    }

    /** Where a caravan comes from: the mod draws another region than the local one, and Arrakis has no ice nor coast. */
    @SuppressWarnings({"unchecked", "rawtypes"})
    public static Enum<?> origine(Enum<?> region) {
        return Enum.valueOf((Class) region.getDeclaringClass(), "DUNES");
    }

    /** Trade Post names the colony on each coin it strikes: not on solari, or they would not stack with ours. */
    public static void frappe(ItemStack piece, String colonie) {
        if (piece.isEmpty() || piece.is(monnaie())) {
            return;
        }
        try {
            Class.forName("com.deathfrog.mctradepost.item.CoinItem")
                .getMethod("setMintColony", ItemStack.class, String.class).invoke(null, piece, colonie);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
