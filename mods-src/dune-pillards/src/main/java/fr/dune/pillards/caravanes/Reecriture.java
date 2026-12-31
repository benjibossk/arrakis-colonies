package fr.dune.pillards.caravanes;

import org.objectweb.asm.Opcodes;
import org.objectweb.asm.tree.AbstractInsnNode;
import org.objectweb.asm.tree.ClassNode;
import org.objectweb.asm.tree.FieldInsnNode;
import org.objectweb.asm.tree.FieldNode;
import org.objectweb.asm.tree.InsnList;
import org.objectweb.asm.tree.InsnNode;
import org.objectweb.asm.tree.LdcInsnNode;
import org.objectweb.asm.tree.MethodInsnNode;
import org.objectweb.asm.tree.MethodNode;
import org.objectweb.asm.tree.TypeInsnNode;
import org.objectweb.asm.tree.VarInsnNode;

import java.util.Map;
import java.util.TreeMap;

/**
 * What changes in the classes of Chronicle Caravans , with the exact number of places in the
 * version the pack ships. Another count means the author changed the code: the start stops, nothing is patched by half.
 * Plain ASM on purpose, so that it can be tried on the jars without starting the game.
 */
public final class Reecriture {
    private static final String CC = "com.chroniclecaravans.";
    private static final String JETONS = "fr/dune/pillards/caravanes/Jetons";
    private static final String ITEM = "()Lnet/minecraft/world/item/Item;";
    /** Field added to every class rewritten: the start-up check looks for it. */
    public static final String TEMOIN = "dune$arrakis";

    /** Vanilla field read by the mod, and the method of Jetons answering in its place. */
    private static final Map<String, String> CHAMPS = Map.of(
        "OVERWORLD", "arrakis",
        "EMERALD", "monnaie",
        "EMERALD_BLOCK", "appel",
        "TOTEM_OF_UNDYING", "soin",
        "ENCHANTED_GOLDEN_APPLE", "boisson",
        "SNIFFER_EGG", "archive",
        "DUNE_ARMOR_TRIM_SMITHING_TEMPLATE", "outre");

    public static final Map<String, Map<String, Integer>> COMMUN = Map.ofEntries(
        Map.entry(CC + "block.HitchingPostBlock", Map.of("OVERWORLD", 1)),
        Map.entry(CC + "block.InnSignBlock", Map.of("OVERWORLD", 1)),
        Map.entry(CC + "block.MilestoneBlock", Map.of("OVERWORLD", 1, "EMERALD_BLOCK", 2)),
        Map.entry(CC + "block.DockBlockEntity", Map.of("EMERALD", 4)),
        Map.entry(CC + "world.CaravanSpawner", Map.of("OVERWORLD", 1, "EMERALD", 1)),
        Map.entry(CC + "world.Towns", Map.of("OVERWORLD", 2)),
        Map.entry(CC + "entity.CaravanMaster", Map.of("EMERALD", 2)),
        Map.entry(CC + "menu.TownMenu", Map.of("EMERALD", 1)),
        Map.entry(CC + "Trading", Map.of("EMERALD", 6)),
        // GOODS: every reading of a list of wares gets ours (config/dune-caravans.json)
        // REGION: every answer of Region.at goes through us; ORIGIN: so does the far region foreignTo draws for a caravan
        Map.entry(CC + "Region", Map.of("EMERALD", 5, "TOTEM_OF_UNDYING", 1, "ENCHANTED_GOLDEN_APPLE", 1,
            "SNIFFER_EGG", 1, "DUNE_ARMOR_TRIM_SMITHING_TEMPLATE", 1, "REGION", 8, "ORIGIN", 1, "GOODS", 9)));

    public static final Map<String, Map<String, Integer>> ECRANS = Map.of(
        CC + "client.screen.CaravanScreen", Map.of("EMERALD", 6),
        CC + "client.screen.DockScreen", Map.of("EMERALD", 1),
        CC + "client.screen.ParcelScreen", Map.of("EMERALD", 1),
        CC + "client.screen.TownScreen", Map.of("EMERALD", 1),
        CC + "client.guide.GuideScenes", Map.of("EMERALD", 17, "EMERALD_BLOCK", 5));

    private Reecriture() {
    }

    public static void appliquer(String nom, ClassNode classe) {
        Map<String, Integer> attendu = COMMUN.getOrDefault(nom, ECRANS.get(nom));
        if (attendu == null) {
            throw new IllegalStateException("No rule for " + nom);
        }
        Map<String, Integer> vu = new TreeMap<>();
        for (MethodNode methode : classe.methods) {
            boolean region = attendu.containsKey("REGION") && methode.name.equals("at")
                && methode.desc.startsWith("(Lnet/minecraft/server/level/ServerLevel;");
            boolean origine = attendu.containsKey("ORIGIN") && methode.name.equals("foreignTo");
            for (AbstractInsnNode insn : methode.instructions.toArray()) {
                if (insn instanceof FieldInsnNode f && f.getOpcode() == Opcodes.GETSTATIC && vanilla(f.owner)
                        && attendu.containsKey(f.name)) {
                    String reponse = CHAMPS.get(f.name);
                    String type = f.name.equals("OVERWORLD") ? "()Lnet/minecraft/resources/ResourceKey;" : ITEM;
                    methode.instructions.set(f, new MethodInsnNode(Opcodes.INVOKESTATIC, JETONS, reponse, type, false));
                    vu.merge(f.name, 1, Integer::sum);
                } else if (insn instanceof FieldInsnNode f && attendu.containsKey("GOODS") && f.owner.equals(classe.name)
                        && f.desc.equals("[L" + classe.name + "$Good;")
                        && (f.getOpcode() == Opcodes.GETFIELD || f.getOpcode() == Opcodes.GETSTATIC)) {
                    InsnList apres = new InsnList();
                    apres.add(new LdcInsnNode(f.name));
                    apres.add(new MethodInsnNode(Opcodes.INVOKESTATIC, "fr/dune/pillards/caravanes/Marchandises", "biens",
                        "([Ljava/lang/Object;Ljava/lang/String;)[Ljava/lang/Object;", false));
                    apres.add(new TypeInsnNode(Opcodes.CHECKCAST, f.desc));
                    methode.instructions.insert(insn, apres);
                    vu.merge("GOODS", 1, Integer::sum);
                } else if (region && insn instanceof InsnNode && insn.getOpcode() == Opcodes.ARETURN) {
                    InsnList avant = new InsnList();
                    avant.add(new VarInsnNode(Opcodes.ALOAD, 0));
                    avant.add(new MethodInsnNode(Opcodes.INVOKESTATIC, JETONS, "region",
                        "(Ljava/lang/Enum;Lnet/minecraft/world/level/Level;)Ljava/lang/Enum;", false));
                    avant.add(new TypeInsnNode(Opcodes.CHECKCAST, classe.name));
                    methode.instructions.insertBefore(insn, avant);
                    vu.merge("REGION", 1, Integer::sum);
                } else if (origine && insn instanceof InsnNode && insn.getOpcode() == Opcodes.ARETURN) {
                    InsnList avant = new InsnList();
                    avant.add(new MethodInsnNode(Opcodes.INVOKESTATIC, JETONS, "origine",
                        "(Ljava/lang/Enum;)Ljava/lang/Enum;", false));
                    avant.add(new TypeInsnNode(Opcodes.CHECKCAST, classe.name));
                    methode.instructions.insertBefore(insn, avant);
                    vu.merge("ORIGIN", 1, Integer::sum);
                }
            }
        }
        if (!vu.equals(new TreeMap<>(attendu))) {
            throw new IllegalStateException("Arrakis patch of " + nom + ": found " + vu + ", expected "
                + new TreeMap<>(attendu) + " (another version of the mod?)");
        }
        classe.fields.add(new FieldNode(Opcodes.ACC_PUBLIC | Opcodes.ACC_STATIC | Opcodes.ACC_SYNTHETIC, TEMOIN, "Z", null, null));
    }

    private static boolean vanilla(String classe) {
        return classe.equals("net/minecraft/world/level/Level") || classe.equals("net/minecraft/world/item/Items");
    }
}
