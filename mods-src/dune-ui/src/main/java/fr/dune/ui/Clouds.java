package fr.dune.ui;

import fr.dune.ui.client.CloudRenderer;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;

import java.util.ArrayList;
import java.util.List;

/** The mushroom clouds in the air. The server only says where and since when: each client draws its own. */
public final class Clouds {
    /** Ticks from the flash to the last speck of ash. */
    public static final int LIFE = 420;

    private record Active(ResourceKey<Level> world, double x, double y, double z, long start) {
    }

    private static final List<Active> ACTIVE = new ArrayList<>();

    private Clouds() {
    }

    static void register(RegisterPayloadHandlersEvent event) {
        event.registrar("1").playToClient(Cloud.TYPE, Cloud.CODEC,
                (cloud, context) -> CloudRenderer.add(cloud));
    }

    /** Called by dune_atomics.js at the moment of the blast. */
    public static void start(ServerLevel level, double x, double y, double z) {
        ACTIVE.removeIf(cloud -> age(level, cloud) >= LIFE);
        ACTIVE.add(new Active(level.dimension(), x, y, z, level.getServer().getTickCount()));
        PacketDistributor.sendToPlayersInDimension(level, new Cloud(x, y, z, 0));
    }

    /** A player who arrives during the blast sees the cloud at the age it has. */
    static void catchUp(ServerPlayer player) {
        for (Active cloud : ACTIVE) {
            int age = age(player.serverLevel(), cloud);
            if (cloud.world == player.level().dimension() && age < LIFE) {
                PacketDistributor.sendToPlayer(player, new Cloud(cloud.x, cloud.y, cloud.z, age));
            }
        }
    }

    static void clear() {
        ACTIVE.clear();
    }

    private static int age(ServerLevel level, Active cloud) {
        return (int) (level.getServer().getTickCount() - cloud.start);
    }

    public record Cloud(double x, double y, double z, int age) implements CustomPacketPayload {
        public static final Type<Cloud> TYPE = new Type<>(DuneUi.id("cloud"));
        public static final StreamCodec<ByteBuf, Cloud> CODEC = StreamCodec.composite(
                ByteBufCodecs.DOUBLE, Cloud::x, ByteBufCodecs.DOUBLE, Cloud::y, ByteBufCodecs.DOUBLE, Cloud::z,
                ByteBufCodecs.VAR_INT, Cloud::age, Cloud::new);

        @Override
        public Type<Cloud> type() {
            return TYPE;
        }
    }
}
