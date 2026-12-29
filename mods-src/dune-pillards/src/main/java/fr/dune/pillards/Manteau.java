package fr.dune.pillards;

import com.mojang.serialization.Codec;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;
import net.neoforged.neoforge.attachment.AttachmentType;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.tick.PlayerTickEvent;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;
import net.neoforged.neoforge.registries.DeferredRegister;
import net.neoforged.neoforge.registries.NeoForgeRegistries;
import top.theillusivec4.curios.api.CuriosApi;
import top.theillusivec4.curios.api.SlotContext;
import top.theillusivec4.curios.api.type.capability.ICurioItem;

import java.util.function.Supplier;

/**
 * Jubba, both sides: the cloak worn over the stillsuit in its own Curios slot, so the four armour pieces stay on.
 * What is worn and whether the hood is up is synced to every client that sees the wearer. The weather rules stay in
 * kubejs (server_scripts/dune_jubba.js), which asks hoodUp. Drawing is in ManteauClient and CoucheManteau.
 */
@Mod("dune_pillards")
public class Manteau {
    /** Items in this order; the synced look is 1 + 2 * index, plus 1 with the hood up. 0 = no cloak. */
    static final String[] CLOTHS = {"jubba", "jubba_linen"};

    private static final DeferredRegister<AttachmentType<?>> ATTACHMENTS =
        DeferredRegister.create(NeoForgeRegistries.ATTACHMENT_TYPES, "dune_pillards");
    static final Supplier<AttachmentType<Integer>> LOOK = ATTACHMENTS.register("cloak_look",
        () -> AttachmentType.builder(() -> 0).sync(ByteBufCodecs.VAR_INT.cast()).build());
    /** The player threw the hood back. Kept with the player, also after death. */
    private static final Supplier<AttachmentType<Boolean>> DOWN = ATTACHMENTS.register("cloak_hood_down",
        () -> AttachmentType.builder(() -> false).serialize(Codec.BOOL, b -> b).copyOnDeath().build());

    /** The hood key was pressed. */
    public record Hood() implements CustomPacketPayload {
        static final Type<Hood> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath("dune_pillards", "cloak_hood"));
        static final StreamCodec<io.netty.buffer.ByteBuf, Hood> CODEC = StreamCodec.unit(new Hood());

        @Override
        public Type<Hood> type() {
            return TYPE;
        }
    }

    public Manteau(IEventBus bus) {
        ATTACHMENTS.register(bus);
        bus.addListener((RegisterPayloadHandlersEvent e) -> e.registrar("1").optional()
            .playToServer(Hood.TYPE, Hood.CODEC, (p, ctx) -> { if (ctx.player() instanceof ServerPlayer sp) toggle(sp); }));
        bus.addListener((FMLCommonSetupEvent e) -> e.enqueueWork(Manteau::equipFromUse));
        NeoForge.EVENT_BUS.addListener(Manteau::sync);
    }

    private static Item item(int cloth) {
        return BuiltInRegistries.ITEM.get(ResourceLocation.fromNamespaceAndPath("dune", CLOTHS[cloth]));
    }

    static boolean isCloak(ItemStack s) {
        if (s.isEmpty()) return false;
        for (int i = 0; i < CLOTHS.length; i++) if (s.is(item(i))) return true;
        return false;
    }

    /** Right click puts the cloak in its slot. */
    private static void equipFromUse() {
        for (int i = 0; i < CLOTHS.length; i++) {
            if (item(i) == Items.AIR) continue;
            CuriosApi.registerCurio(item(i), new ICurioItem() {
                @Override
                public boolean canEquipFromUse(SlotContext ctx, ItemStack stack) {
                    return true;
                }
            });
        }
    }

    /** Index of the cloth worn, -1 without a cloak. */
    private static int worn(Player p) {
        var worn = CuriosApi.getCuriosInventory(p).flatMap(h -> h.findFirstCurio(Manteau::isCloak)).map(r -> r.stack()).orElse(ItemStack.EMPTY);
        for (int i = 0; i < CLOTHS.length; i++) if (!worn.isEmpty() && worn.is(item(i))) return i;
        return -1;
    }

    /** The player wears a jubba with the hood up. Server side, called by dune_jubba.js. */
    public static boolean hoodUp(Player p) {
        return !p.getData(DOWN.get()) && worn(p) >= 0;
    }

    private static void toggle(ServerPlayer p) {
        if (!p.isAlive() || p.isSpectator() || worn(p) < 0) return;
        p.setData(DOWN.get(), !p.getData(DOWN.get()));
        p.level().playSound(null, p.blockPosition(), SoundEvents.ARMOR_EQUIP_LEATHER.value(), SoundSource.PLAYERS, .6f, 1.1f);
        refresh(p);
    }

    private static void sync(PlayerTickEvent.Post ev) {
        if (ev.getEntity() instanceof ServerPlayer p && (p.tickCount + p.getId()) % 5 == 0) refresh(p);
    }

    private static void refresh(ServerPlayer p) {
        int cloth = p.isSpectator() ? -1 : worn(p);
        int look = cloth < 0 ? 0 : 1 + 2 * cloth + (p.getData(DOWN.get()) ? 0 : 1);
        if (look != look(p)) p.setData(LOOK.get(), look);
    }

    /** What every client draws. */
    static int look(Player p) {
        return p.hasData(LOOK.get()) ? p.getData(LOOK.get()) : 0;
    }
}
