package fr.dune.worms.network;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.client.DistantWakes;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;

/**
 * Where a swimming worm is, sent twice a second; the client moves and draws it in between.
 *
 * @param y  height of the ground where the worm is going, used where the client has no chunk
 * @param vx blocks per tick
 */
public record WakePayload(int id, float x, float y, float z, float vx, float vz, float scale, int state) implements CustomPacketPayload {
    public static final int RUNNING = 0, SINKING = 1, GONE = 2;
    public static final Type<WakePayload> TYPE = new Type<>(DuneWorms.id("wake"));
    public static final StreamCodec<FriendlyByteBuf, WakePayload> CODEC = CustomPacketPayload.codec(WakePayload::write, WakePayload::read);

    private void write(FriendlyByteBuf buf) {
        buf.writeVarInt(id);
        for (float value : new float[]{x, y, z, vx, vz, scale}) buf.writeFloat(value);
        buf.writeByte(state);
    }

    private static WakePayload read(FriendlyByteBuf buf) {
        return new WakePayload(buf.readVarInt(), buf.readFloat(), buf.readFloat(), buf.readFloat(), buf.readFloat(), buf.readFloat(),
                buf.readFloat(), buf.readByte());
    }

    @Override
    public Type<WakePayload> type() {
        return TYPE;
    }

    public static void register(RegisterPayloadHandlersEvent event) {
        // the lambda body, and so the client class, is only reached on a client
        event.registrar("1").playToClient(TYPE, CODEC, (payload, context) -> DistantWakes.receive(payload));
    }
}
