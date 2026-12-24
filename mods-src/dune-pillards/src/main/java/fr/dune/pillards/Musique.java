package fr.dune.pillards;

import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.animal.Animal;
import net.minecraft.world.entity.player.Player;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.sound.PlaySoundEvent;
import net.neoforged.neoforge.client.event.SelectMusicEvent;
import net.neoforged.neoforge.event.entity.living.LivingEntityUseItemEvent;

import java.util.List;
import java.util.Set;

/**
 * Musique du modpack, a la place de celle de Minecraft. Les morceaux sont des evenements "dune_music:<nom>" declares par
 * kubejs/assets/dune_music/sounds.json (tools/build_music.py) : un nom absent est ignore, le suivant de la liste est pris.
 */
public class Musique {
    static final String ESPACE = "dune_music";
    private static final int FONDU = 60, FONDU_VITE = 20;            // ticks
    private static final int TENUE_COMBAT = 240, TENUE_VER = 300;    // duree apres le dernier signe
    private static final int PAUSE_MIN = 1200, PAUSE_MAX = 3600;     // silence entre deux morceaux d'ambiance
    private static final double PORTEE_VER = 96;
    private static final int TENUE_MOMENT = 1500, TENUE_TRANSE = 1800;   // victoire, defaite ; epice
    private static final int TENUE_FIN = 3600;                       // but ultime d'une Maison : le morceau presque entier
    private static final int TENUE_LIEU = 300, TENUE_VOL = 200;      // le morceau reste apres la sortie du lieu, du vol

    private static final Set<String> FORTES = Set.of("worm", "combat", "ride", "victory", "defeat", "storm", "credits", "duel");
    private static final Set<String> CALMES = Set.of("voyage", "council", "funeral");
    private static final RandomSource HASARD = RandomSource.create();
    private static String maison = "";
    private static Piste piste;
    private static String situation = "";
    private static int temps, attente = 40, finCombat, finVer;
    private static String lieu = "", calme = "";                      // lieu nomme ; voyage, conseil ou funerailles
    private static int finLieu, finVol, finCalme;
    private static boolean themeMaison;
    private static boolean colonie, mort;
    private static String moment = "";
    private static int finMoment, finTranse, tour;

    /** Maison du joueur, envoyee par le serveur (kubejs : dune_music.js). */
    public static void maison(String m) {
        var nouvelle = m == null ? "" : m;
        if (nouvelle.equals(maison)) return;
        maison = nouvelle;
        if (maison.isEmpty() || !situation.contains(":")) return;
        // Serment prete : le theme de la Maison prend la suite du morceau de la planete
        themeMaison = true;
        if (piste != null) piste.arreter(FONDU);
        piste = null;
        attente = temps + FONDU;
    }

    /** Le joueur est dans sa colonie (kubejs : dune_music.js). */
    public static void colonie(boolean dedans) {
        colonie = dedans;
    }

    /** "sietch", "arrakeen", "harvest" ou "" (kubejs : dune_music.js). */
    public static void lieu(String nom) {
        if (nom != null && !nom.isEmpty()) {
            lieu = nom;
            finLieu = Integer.MAX_VALUE;
        } else if (finLieu == Integer.MAX_VALUE) {
            finLieu = temps + TENUE_LIEU;
        }
    }

    /**
     * "victory", "defeat" ou "credits" : un morceau joue tout de suite, puis la musique du lieu revient.
     * "voyage", "council" et "funeral" passent sous la tempete, le combat et le ver.
     */
    public static void moment(String nom) {
        if (!existe(nom)) return;
        if (CALMES.contains(nom)) {
            calme = nom;
            finCalme = temps + TENUE_MOMENT;
            return;
        }
        moment = nom;
        finMoment = temps + (nom.equals("credits") ? TENUE_FIN : TENUE_MOMENT);
        if (nom.equals("victory")) finCombat = 0;
    }

    /** Un tir arrete par un bouclier ne blesse personne, mais c'est un combat. */
    static void combat() {
        finCombat = temps + TENUE_COMBAT;
    }

    /** Manger de l'epice ouvre la transe. */
    static void mange(LivingEntityUseItemEvent.Finish ev) {
        if (ev.getEntity() != Minecraft.getInstance().player) return;
        var id = BuiltInRegistries.ITEM.getKey(ev.getItem().getItem());
        if (id.getNamespace().equals("dunemm") && id.getPath().startsWith("spice")) finTranse = temps + TENUE_TRANSE;
    }

    /** Coupe la musique de Minecraft des que le modpack fournit la sienne. */
    static void choix(SelectMusicEvent ev) {
        if (existe("menu") || existe("arrakis_day")) ev.setMusic(null);
    }

    /** Le ver s'entend avant de se voir. */
    static void son(PlaySoundEvent ev) {
        var s = ev.getSound();
        if (s == null) return;
        var n = s.getLocation().getPath();
        var mod = s.getLocation().getNamespace();
        // Les musiques des autres mods (boss, raids, taverne) laissent la place aux notres ; les disques restent
        if (mod.equals("cataclysm") && n.contains("_music") && !n.endsWith("_disc") && existe("combat")) {
            ev.setSound(null);
            return;
        }
        if (mod.equals("minecolonies") && (n.startsWith("raid.") || n.equals("tile.tavern.tavern_theme"))) {
            boolean victoire = n.contains("won") || n.endsWith("victory");
            if (victoire) moment("victory");
            else if (n.startsWith("raid.")) finCombat = temps + 2 * TENUE_COMBAT;
            if (existe(victoire ? "victory" : n.startsWith("raid.") ? "combat" : "building")) ev.setSound(null);
            return;
        }
        if (!mod.equals("dune_worms")) return;
        if (n.startsWith("worm_warning") || n.equals("worm_spawn") || n.equals("worm_breach")) finVer = temps + TENUE_VER;
    }

    static void tick(ClientTickEvent.Post ev) {
        var mc = Minecraft.getInstance();
        if (mc.isPaused()) return;
        temps++;
        if (temps % 10 != 0) return;

        var voulue = situation(mc);
        boolean forte = FORTES.contains(voulue);
        if (!voulue.equals(situation)) {
            boolean avant = FORTES.contains(situation);
            situation = voulue;
            if (piste != null) piste.arreter(forte ? FONDU_VITE : FONDU);
            piste = null;
            attente = temps + (forte ? 0 : avant && !CALMES.contains(voulue) ? 400 : 60);
        }
        if (piste != null && !mc.getSoundManager().isActive(piste) && temps > piste.debut + 40) {
            piste = null;
            attente = temps + (forte ? 0 : voulue.equals("menu") ? 100 : HASARD.nextIntBetweenInclusive(PAUSE_MIN, PAUSE_MAX));
        }
        if (piste != null || temps < attente || voulue.isEmpty()) return;
        if (mc.options.getSoundSourceVolume(SoundSource.MUSIC) <= 0 || mc.options.getSoundSourceVolume(SoundSource.MASTER) <= 0) return;
        var nom = morceau(mc, voulue);
        if (nom == null) return;
        piste = new Piste(nom, forte ? FONDU_VITE : FONDU);
        DunePillards.LOG.info("Music: {} ({})", nom, voulue);
        mc.getSoundManager().play(piste);
    }

    private static String situation(Minecraft mc) {
        var p = mc.player;
        if (mc.level == null || p == null) {
            finCombat = finVer = finMoment = finTranse = finLieu = finVol = finCalme = 0;
            mort = colonie = false;
            return "menu";
        }
        boolean boss = false;
        for (Entity e : mc.level.entitiesForRendering()) {
            if (estVer(e) && e.distanceToSqr(p) < PORTEE_VER * PORTEE_VER) finVer = Math.max(finVer, temps + 100);
            if (!(e instanceof Mob m) || !m.isAlive() || m.distanceToSqr(p) > 48 * 48) continue;
            if (m.getMaxHealth() >= 200 && espace(m).equals("cataclysm")) boss = true;
            if (m.hurtTime > 0 && !(m instanceof Animal) && attaquant(m) == p) finCombat = temps + TENUE_COMBAT;
        }
        if (p.hurtTime > 0 && attaquant(p) instanceof LivingEntity a && a != p) finCombat = temps + TENUE_COMBAT;
        if (boss) finCombat = Math.max(finCombat, temps + 100);
        if (!p.isAlive()) {
            finCombat = finVer = finTranse = finCalme = 0;
            if (!mort) moment("defeat");
        } else if (mort && existe("funeral")) {
            // De retour a la vie : l'eau des morts, une fois le morceau de la defaite fini
            calme = "funeral";
            finCalme = Math.max(temps, finMoment) + TENUE_MOMENT;
        }
        mort = !p.isAlive();
        boolean enCours = temps < finMoment;
        if (enCours && moment.equals("defeat")) return "defeat";
        if (estVer(p.getVehicle())) return "ride";
        if (temps < finVer) return "worm";
        if (enCours) return moment;
        if (temps < finLieu && lieu.equals("duel") && existe("duel")) return "duel";
        if (temps < finCombat) return "combat";
        if (temps < finTranse && existe("trance")) return "trance";
        if (mc.level.isThundering() && mc.level.dimension().location().toString().equals("dune:arrakis") && existe("storm")) return "storm";
        if (temps < finCalme) return calme;
        if (enOrnithoptere(p.getVehicle()) && !p.getVehicle().onGround()) finVol = temps + TENUE_VOL;
        if (temps < finVol && existe("flight")) return "flight";
        if (temps < finLieu && existe(lieu)) return lieu;
        return mc.level.dimension().location().toString();
    }

    private static Entity attaquant(LivingEntity e) {
        var d = e.getLastDamageSource();
        return d == null ? null : d.getEntity();
    }

    private static String espace(Entity e) {
        return BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).getNamespace();
    }

    private static boolean estVer(Entity e) {
        return e != null && !(e instanceof Player) && espace(e).equals("dune_worms")
                && BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).getPath().startsWith("worm");
    }

    private static boolean enOrnithoptere(Entity e) {
        return e != null && espace(e).equals("dune_vehicles")
                && BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).getPath().equals("ornithopter");
    }

    /** Le premier morceau disponible ; le theme de la Maison alterne avec celui de la planete. */
    private static String morceau(Minecraft mc, String s) {
        var noms = switch (s) {
            case "menu", "worm", "combat", "victory", "defeat", "trance", "storm", "credits",
                 "voyage", "council", "funeral", "flight", "harvest", "sietch", "arrakeen", "duel" -> List.of(s);
            case "ride" -> List.of("ride", "worm");
            default -> {
                boolean nuit = mc.level != null && mc.level.getDayTime() % 24000 >= 13000;
                var planete = s.startsWith("dune:") ? s.substring(5) : "arrakis";
                var lieu = planete.equals("arrakis") ? (nuit ? "arrakis_night" : "arrakis_day")
                        // without a track of their own, the theme of the House that holds the planet
                        : existe(planete) ? planete
                        : planete.equals("salusa_secundus") ? "house_corrino"
                        : planete.equals("wallach_ix") ? "house_bene_gesserit" : planete;
                var theme = "house_" + maison;
                themeMaison = !themeMaison;
                var defaut = planete.equals("arrakis") ? "arrakis_day" : "menu";
                if (colonie && ++tour % 2 == 0) yield List.of("building", theme, lieu, defaut);
                yield themeMaison ? List.of(lieu, theme, defaut) : List.of(theme, lieu, defaut);
            }
        };
        return noms.stream().filter(Musique::existe).findFirst().orElse(null);
    }

    private static boolean existe(String nom) {
        return Minecraft.getInstance().getSoundManager().getSoundEvent(id(nom)) != null;
    }

    private static ResourceLocation id(String nom) {
        return ResourceLocation.fromNamespaceAndPath(ESPACE, nom);
    }

    /** Un morceau avec fondu d'entree et de sortie. */
    private static class Piste extends AbstractTickableSoundInstance {
        final int debut = temps;
        private float pas;

        Piste(String nom, int fondu) {
            super(SoundEvent.createVariableRangeEvent(id(nom)), SoundSource.MUSIC, SoundInstance.createUnseededRandom());
            volume = 0.01f;
            pas = 1f / fondu;
            attenuation = Attenuation.NONE;
            relative = true;
        }

        void arreter(int fondu) {
            pas = -1f / fondu;
        }

        @Override
        public boolean canStartSilent() {
            return true;
        }

        @Override
        public void tick() {
            volume = Math.min(1, volume + pas);
            if (volume <= 0) stop();
        }
    }
}
