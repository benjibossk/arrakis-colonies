package fr.dune.ships;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;
import net.neoforged.neoforge.network.registration.PayloadRegistrar;

/** The messages of a ship: what the pilot presses, and what the pilot reads. */
public final class ShipNetwork {
    private ShipNetwork() {
    }

    static void register(RegisterPayloadHandlersEvent event) {
        PayloadRegistrar registrar = event.registrar("1");
        registrar.playToServer(Input.TYPE, Input.CODEC, (input, context) -> {
            if (context.player() instanceof ServerPlayer player && player.isPassenger()
                    && player.level().isLoaded(input.helm)
                    && player.level().getBlockEntity(input.helm) instanceof HelmBlockEntity helm) {
                helm.steer(player, input);
            }
        });
        registrar.playToServer(Hook.TYPE, Hook.CODEC, (hook, context) -> {
            if (context.player() instanceof ServerPlayer player && player.isPassenger()
                    && player.level().isLoaded(hook.helm)
                    && player.level().getBlockEntity(hook.helm) instanceof HelmBlockEntity helm) {
                helm.hookKey(player);
            }
        });
        registrar.playToClient(Status.TYPE, Status.CODEC, (status, context) -> PilotView.receive(status));
        registrar.playToClient(Cables.TYPE, Cables.CODEC, (cables, context) -> CableView.receive(cables));
    }

    /** Keys held by the pilot: -1, 0 or 1 each. Turn is positive to the left. */
    public record Input(BlockPos helm, byte forward, byte turn, byte up) implements CustomPacketPayload {
        public static final Type<Input> TYPE = new Type<>(DuneShips.id("input"));
        static final StreamCodec<RegistryFriendlyByteBuf, Input> CODEC = StreamCodec.composite(
                BlockPos.STREAM_CODEC, Input::helm, ByteBufCodecs.BYTE, Input::forward,
                ByteBufCodecs.BYTE, Input::turn, ByteBufCodecs.BYTE, Input::up, Input::new);

        @Override
        public Type<Input> type() {
            return TYPE;
        }
    }

    /** The pilot pressed the hook key. */
    public record Hook(BlockPos helm) implements CustomPacketPayload {
        public static final Type<Hook> TYPE = new Type<>(DuneShips.id("hook"));
        static final StreamCodec<RegistryFriendlyByteBuf, Hook> CODEC =
                StreamCodec.composite(BlockPos.STREAM_CODEC, Hook::helm, Hook::new);

        @Override
        public Type<Hook> type() {
            return TYPE;
        }
    }

    /** Sent to the pilot only. Speed in tenths of a block per second; height above the ground, -1 when unknown. */
    public record Status(BlockPos helm, int fuel, int speed, int height, byte flags) implements CustomPacketPayload {
        public static final int LANDED = 1;
        public static final int BLOCKED = 2;
        /** Something to lift is in reach. */
        public static final int HOOK = 4;
        public static final int WINCHING = 8;
        public static final int LADEN = 16;
        public static final Type<Status> TYPE = new Type<>(DuneShips.id("status"));
        static final StreamCodec<RegistryFriendlyByteBuf, Status> CODEC = StreamCodec.composite(
                BlockPos.STREAM_CODEC, Status::helm, ByteBufCodecs.VAR_INT, Status::fuel,
                ByteBufCodecs.VAR_INT, Status::speed, ByteBufCodecs.VAR_INT, Status::height,
                ByteBufCodecs.BYTE, Status::flags, Status::new);

        @Override
        public Type<Status> type() {
            return TYPE;
        }
    }

    /** The cables of a loaded carrier, sent to the players it is sent to; no ends means no cables. */
    public record Cables(UUID carrier, UUID load, List<CableView.Ends> ends) implements CustomPacketPayload {
        public static final Type<Cables> TYPE = new Type<>(DuneShips.id("cables"));
        static final StreamCodec<RegistryFriendlyByteBuf, Cables> CODEC = StreamCodec.of((out, cables) -> {
            out.writeUUID(cables.carrier);
            out.writeUUID(cables.load);
            out.writeByte(cables.ends.size());
            for (CableView.Ends ends : cables.ends) {
                write(out, ends.carrier());
                write(out, ends.load());
            }
        }, in -> {
            UUID carrier = in.readUUID();
            UUID load = in.readUUID();
            int count = in.readByte();
            List<CableView.Ends> ends = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                ends.add(new CableView.Ends(read(in), read(in)));
            }
            return new Cables(carrier, load, List.copyOf(ends));
        });

        // plot coordinates are in the millions: floats would be blocks off
        private static void write(RegistryFriendlyByteBuf out, CableGeometry.Point point) {
            out.writeDouble(point.x());
            out.writeDouble(point.y());
            out.writeDouble(point.z());
        }

        private static CableGeometry.Point read(RegistryFriendlyByteBuf in) {
            return new CableGeometry.Point(in.readDouble(), in.readDouble(), in.readDouble());
        }

        @Override
        public Type<Cables> type() {
            return TYPE;
        }
    }
}
