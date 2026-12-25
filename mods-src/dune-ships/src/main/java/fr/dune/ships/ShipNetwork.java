package fr.dune.ships;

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
}
