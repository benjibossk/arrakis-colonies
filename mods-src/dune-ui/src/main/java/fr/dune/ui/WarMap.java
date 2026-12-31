package fr.dune.ui;

import fr.dune.ui.client.WarMapClient;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;

/** The map of the war. dune_warmap.js says what is on it; it is sent only when a player asks to see it. */
public final class WarMap {
    private WarMap() {
    }

    static void register(RegisterPayloadHandlersEvent event) {
        // optional: a player whose jar is older still joins, and reads the war in words
        event.registrar("1").optional()
                .playToClient(Data.TYPE, Data.CODEC, (data, context) -> WarMapClient.open(data.json));
    }

    /** False when this player's game cannot draw it. */
    public static boolean send(ServerPlayer player, String json) {
        if (!player.connection.hasChannel(Data.TYPE)) {
            return false;
        }
        PacketDistributor.sendToPlayer(player, new Data(json));
        return true;
    }

    public record Data(String json) implements CustomPacketPayload {
        public static final Type<Data> TYPE = new Type<>(DuneUi.id("war_map"));
        public static final StreamCodec<ByteBuf, Data> CODEC = ByteBufCodecs.STRING_UTF8.map(Data::new, Data::json);

        @Override
        public Type<Data> type() {
            return TYPE;
        }
    }
}
