package fr.dune.pillards;

import net.minecraft.ChatFormatting;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.resources.PlayerSkin;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.HumanoidArm;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.client.event.RenderArmEvent;
import net.neoforged.neoforge.client.event.RenderPlayerEvent;
import net.neoforged.neoforge.client.settings.KeyConflictContext;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.ItemTooltipEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import org.lwjgl.glfw.GLFW;

/** Jubba on screen: the layer of every player, the sleeve in first person, the hood key. */
@Mod(value = "dune_pillards", dist = Dist.CLIENT)
public class ManteauClient {
    private static final KeyMapping KEY = new KeyMapping("key.dune_pillards.hood", GLFW.GLFW_KEY_U, "key.categories.dune_pillards");

    public ManteauClient(IEventBus bus) {
        bus.addListener(EventPriority.LOW, ManteauClient::layers);   // after the outfits, before the shield (LOWEST)
        bus.addListener((RegisterKeyMappingsEvent e) -> e.register(KEY));
        var game = NeoForge.EVENT_BUS;
        game.addListener(ManteauClient::tick);
        game.addListener(ManteauClient::tooltip);
        game.addListener(EventPriority.LOW, ManteauClient::before);
        game.addListener(EventPriority.LOW, ManteauClient::arm);
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static void layers(EntityRenderersEvent.AddLayers e) {
        CoucheManteau.bake();
        for (var skin : e.getSkins())
            if (e.getSkin(skin) instanceof LivingEntityRenderer lr) lr.addLayer(new CoucheManteau(lr, skin == PlayerSkin.Model.SLIM));
    }

    private static void tick(ClientTickEvent.Post ev) {
        var mc = Minecraft.getInstance();
        while (KEY.consumeClick())
            if (!taken(mc) && mc.player != null && Manteau.look(mc.player) != 0 && mc.getConnection() != null && mc.getConnection().hasChannel(Manteau.Hood.TYPE))
                PacketDistributor.sendToServer(new Manteau.Hood());
    }

    /** Another mapping on the same key, active in its own context (the winch at the controls of a carryall), wins. */
    private static boolean taken(Minecraft mc) {
        for (var other : mc.options.keyMappings) {
            var context = other.getKeyConflictContext();
            if (other != KEY && other.getKey().equals(KEY.getKey()) && context != KeyConflictContext.UNIVERSAL
                    && context != KeyConflictContext.IN_GAME && context.isActive()) return true;
        }
        return false;
    }

    private static void tooltip(ItemTooltipEvent ev) {
        if (!Manteau.isCloak(ev.getItemStack())) return;
        ev.getToolTip().add(Component.translatable("dune.jub.tip_wear").withStyle(ChatFormatting.GRAY));
        ev.getToolTip().add(Component.translatable("dune.jub.tip_hood", KEY.getTranslatedKeyMessage()).withStyle(ChatFormatting.GRAY));
    }

    /** The cloak takes the place of the player's own cape, and the raised hood of the hat layer of the skin. */
    private static void before(RenderPlayerEvent.Pre ev) {
        if (!(ev.getEntity() instanceof net.minecraft.world.entity.player.Player p)) return;
        int look = Manteau.look(p);
        if (look == 0 || !CoucheManteau.ready()) return;
        var m = ev.getRenderer().getModel();
        var cape = TenueJoueur.cape(m);
        if (cape != null) cape.visible = false;
        if (CoucheManteau.hood(look)) m.hat.visible = false;
    }

    private static void arm(RenderArmEvent ev) {
        if (ev.isCanceled()) return;
        var p = ev.getPlayer();
        CoucheManteau.sleeve(Manteau.look(p), p.getSkin().model() == PlayerSkin.Model.SLIM, ev.getPoseStack(),
            ev.getMultiBufferSource(), ev.getPackedLight(), ev.getArm() == HumanoidArm.RIGHT);
    }
}
