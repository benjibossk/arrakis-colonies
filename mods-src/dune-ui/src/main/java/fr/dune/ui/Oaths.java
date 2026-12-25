package fr.dune.ui;

import fr.dune.ui.client.OathClient;
import io.netty.buffer.ByteBuf;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;
import net.neoforged.neoforge.network.handling.IPayloadContext;

/** The choice of the House at the first connection. The scripts decide who is asked and what an oath does. */
public final class Oaths {
    public static final int NOTHING = 0;
    public static final int ASK = 1;
    public static final int LEAVING = 2;

    private static final Set<UUID> ASKED = new HashSet<>();

    private Oaths() {
    }

    static void register(RegisterPayloadHandlersEvent event) {
        event.registrar("1")
                .playToClient(State.TYPE, State.CODEC, (state, context) -> OathClient.set(state.phase, state.house))
                .playToServer(Choice.TYPE, Choice.CODEC, Oaths::chosen);
    }

    /** Called by dune_welcome.js as long as the player has no House; the screen opens once. */
    public static void ask(ServerPlayer player) {
        if (ASKED.add(player.getUUID())) {
            send(player, ASK, "");
        }
    }

    /** The oath is sworn, the ship is getting ready. */
    public static void leaving(ServerPlayer player, String house) {
        ASKED.remove(player.getUUID());
        send(player, LEAVING, house);
    }

    /** The player has arrived, or does not have to choose any more. */
    public static void done(ServerPlayer player) {
        ASKED.remove(player.getUUID());
        send(player, NOTHING, "");
    }

    static void forget(UUID player) {
        ASKED.remove(player);
    }

    static void clear() {
        ASKED.clear();
    }

    private static void send(ServerPlayer player, int phase, String house) {
        PacketDistributor.sendToPlayer(player, new State(phase, house));
    }

    private static void chosen(Choice choice, IPayloadContext context) {
        House house = House.of(choice.house);
        if (house == null || !(context.player() instanceof ServerPlayer player) || !ASKED.contains(player.getUUID())) {
            return;
        }
        MinecraftServer server = player.server;
        server.getCommands().performPrefixedCommand(server.createCommandSourceStack().withSuppressedOutput(),
                "dune_serment " + player.getScoreboardName() + " " + house.key);
    }

    public record State(int phase, String house) implements CustomPacketPayload {
        public static final Type<State> TYPE = new Type<>(DuneUi.id("oath"));
        public static final StreamCodec<ByteBuf, State> CODEC = StreamCodec.composite(
                ByteBufCodecs.VAR_INT, State::phase, ByteBufCodecs.STRING_UTF8, State::house, State::new);

        @Override
        public Type<State> type() {
            return TYPE;
        }
    }

    public record Choice(String house) implements CustomPacketPayload {
        public static final Type<Choice> TYPE = new Type<>(DuneUi.id("choice"));
        public static final StreamCodec<ByteBuf, Choice> CODEC =
                ByteBufCodecs.stringUtf8(32).map(Choice::new, Choice::house);

        @Override
        public Type<Choice> type() {
            return TYPE;
        }
    }
}
