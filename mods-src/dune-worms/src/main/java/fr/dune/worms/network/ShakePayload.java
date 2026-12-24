package fr.dune.worms.network;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.client.ScreenShake;
import fr.dune.worms.entity.IK.worm.WormSegment;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;

/**
 * Asks a client to shake its camera. The strength is already scaled by the distance on the server.
 *
 * @param swell true for a long rumble that rises then fades, false for a jolt that only fades
 */
public record ShakePayload(int ticks, float strength, boolean swell) implements CustomPacketPayload {
    public static final Type<ShakePayload> TYPE = new Type<>(DuneWorms.id("shake"));
    public static final StreamCodec<ByteBuf, ShakePayload> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, ShakePayload::ticks,
            ByteBufCodecs.FLOAT, ShakePayload::strength,
            ByteBufCodecs.BOOL, ShakePayload::swell,
            ShakePayload::new);

    @Override
    public Type<ShakePayload> type() {
        return TYPE;
    }

    public static void register(RegisterPayloadHandlersEvent event) {
        // the lambda body, and so the client class, is only reached on a client
        event.registrar("1").playToClient(TYPE, CODEC, (payload, context) -> ScreenShake.add(payload));
    }

    /** A worm rider feels no tremor: the worm is what shakes. */
    public static void send(ServerPlayer player, int ticks, float strength, boolean swell) {
        if (player.getVehicle() instanceof WormSegment) return;
        PacketDistributor.sendToPlayer(player, new ShakePayload(ticks, strength, swell));
    }
}
