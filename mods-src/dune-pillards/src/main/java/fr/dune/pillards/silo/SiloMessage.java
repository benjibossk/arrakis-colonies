package fr.dune.pillards.silo;

import com.ldtteam.common.network.PlayMessageType;
import com.minecolonies.api.colony.IColony;
import com.minecolonies.api.colony.buildings.views.IBuildingView;
import com.minecolonies.api.colony.permissions.Action;
import com.minecolonies.core.network.messages.server.AbstractBuildingServerMessage;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.network.handling.IPayloadContext;

/**
 * A button of the silo. The client only says what it would like: the server counts, and MineColonies has already
 * checked the colony, the distance and the right of the player before the work starts.
 */
public class SiloMessage extends AbstractBuildingServerMessage<SiloBuilding> {
    static final PlayMessageType<SiloMessage> TYPE = PlayMessageType.forServer(SiloSetup.MOD, "silo", SiloMessage::new);

    private final boolean in;
    private final int asked;

    SiloMessage(IBuildingView silo, boolean in, int asked) {
        super(TYPE, silo);
        this.in = in;
        this.asked = asked;
    }

    private SiloMessage(RegistryFriendlyByteBuf buf, PlayMessageType<?> type) {
        super(buf, type);
        in = buf.readBoolean();
        asked = buf.readVarInt();
    }

    @Override
    protected void toBytes(RegistryFriendlyByteBuf buf) {
        super.toBytes(buf);
        buf.writeBoolean(in);
        buf.writeVarInt(asked);
    }

    static Action right(boolean in) {
        return in ? Action.ACCESS_HUTS : Action.MANAGE_HUTS;
    }

    /** Whoever may open the huts may bring spice; whoever runs the colony may take it out. */
    @Override
    protected Action permissionNeeded() {
        return right(in);
    }

    @Override
    protected void onExecute(IPayloadContext ctx, ServerPlayer player, IColony colony, SiloBuilding silo) {
        if (asked <= 0 || !player.isAlive() || player.isSpectator()) return;
        if (in && !SiloBook.isOpen()) {
            player.sendSystemMessage(Component.translatable("dune_pillards.silo.closed"));
            return;
        }
        int moved = in ? silo.spice().deposit(player, asked) : silo.spice().withdraw(player, asked);
        if (moved > 0) player.displayClientMessage(Component.translatable("dune_pillards.silo." + (in ? "in" : "out"), moved), true);
    }
}
