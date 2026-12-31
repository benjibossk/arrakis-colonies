package fr.dune.pillards.caravanes;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.logging.LogUtils;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.Item;
import net.neoforged.fml.loading.FMLPaths;
import org.slf4j.Logger;

import java.io.Reader;
import java.lang.reflect.Array;
import java.lang.reflect.Constructor;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The wares of the caravans, read from config/dune-caravans.json so that a price can change without a new jar.
 * Lists: goods, treasures, SUPPLIES, TREASURES (the caravan sells) and wants (it buys), named like the fields of the mod.
 * A list that is missing or empty leaves the wares of the mod.
 */
public final class Marchandises {
    private static final Logger LOG = LogUtils.getLogger();
    private static final int ACHAT = 0, VENTE = 1, TRESOR = 2;
    private static JsonObject fichier;
    private static final Map<String, Object[]> LISTES = new HashMap<>();

    private Marchandises() {
    }

    /** First call: well after the registries, a caravan is loading its stall. */
    public static synchronized Object[] biens(Object[] origine, String liste) {
        Object[] notres = LISTES.computeIfAbsent(liste, l -> lire(l, origine.getClass().getComponentType()));
        return notres.length == 0 ? origine : notres;
    }

    private static Object[] lire(String liste, Class<?> bien) {
        List<Object> lus = new ArrayList<>();
        JsonArray lignes = fichier().getAsJsonArray(liste);
        if (lignes != null) {
            for (JsonElement ligne : lignes) {
                try {
                    lus.add(bien(liste, ligne.getAsJsonObject(), bien.getConstructor(int.class, int.class, Item.class, int.class,
                        int.class, Item.class, int.class, String.class, int.class)));
                } catch (ReflectiveOperationException | RuntimeException e) {
                    LOG.error("dune-caravans.json, {}: {} skipped", liste, ligne, e);
                }
            }
        }
        LOG.info("Caravans: {} wares in {}", lus.size(), liste);
        return lus.toArray((Object[]) Array.newInstance(bien, 0));
    }

    /** Good(kind, level, cost item, cost count, solari on top, item, count, enchantment, its level). */
    private static Object bien(String liste, JsonObject o, Constructor<?> neuf) throws ReflectiveOperationException {
        Item objet = objet(o.get("item").getAsString());
        int nombre = o.has("count") ? o.get("count").getAsInt() : 1;
        int prix = o.get("solari").getAsInt();
        if (liste.equals("wants")) {
            return neuf.newInstance(VENTE, 0, objet, nombre, 0, Jetons.monnaie(), prix, null, 0);
        }
        int genre = liste.equalsIgnoreCase("treasures") ? TRESOR : ACHAT;
        int niveau = o.has("level") ? o.get("level").getAsInt() : 0;
        if (o.has("with")) {
            return neuf.newInstance(genre, niveau, objet(o.get("with").getAsString()), o.get("with_count").getAsInt(), prix,
                objet, nombre, null, 0);
        }
        return neuf.newInstance(genre, niveau, Jetons.monnaie(), prix, 0, objet, nombre, null, 0);
    }

    private static Item objet(String id) {
        return BuiltInRegistries.ITEM.getOptional(ResourceLocation.parse(id))
            .orElseThrow(() -> new IllegalStateException("Missing item " + id));
    }

    private static JsonObject fichier() {
        if (fichier == null) {
            Path chemin = FMLPaths.CONFIGDIR.get().resolve("dune-caravans.json");
            fichier = new JsonObject();
            if (Files.exists(chemin)) {
                try (Reader r = Files.newBufferedReader(chemin)) {
                    fichier = JsonParser.parseReader(r).getAsJsonObject();
                } catch (Exception e) {
                    LOG.error("{} cannot be read: the caravans keep the wares of their mod", chemin, e);
                }
            }
        }
        return fichier;
    }
}
