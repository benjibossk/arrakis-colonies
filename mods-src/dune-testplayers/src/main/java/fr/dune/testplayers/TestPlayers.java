package fr.dune.testplayers;

import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.logging.LogUtils;
import io.netty.channel.embedded.EmbeddedChannel;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.commands.Commands;
import net.minecraft.core.UUIDUtil;
import net.minecraft.network.Connection;
import net.minecraft.network.PacketSendListener;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.PacketFlow;
import net.minecraft.network.protocol.game.ClientboundSystemChatPacket;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ClientInformation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.CommonListenerCookie;
import net.minecraft.world.entity.Entity;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.network.registration.NetworkRegistry;
import org.slf4j.Logger;

/** Players without a client, for co-op tests on a test server. */
@Mod("dune_testplayers")
public class TestPlayers {
    private static final Logger LOG = LogUtils.getLogger();

    /** Nothing leaves this connection; chat lines go to the log. */
    private static class NoClient extends Connection {
        final String name;

        NoClient(String name) {
            super(PacketFlow.SERVERBOUND);
            this.name = name;
            new EmbeddedChannel(this); // gives the connection an open channel
            NetworkRegistry.configureMockConnection(this);
        }

        @Override
        public void send(Packet<?> packet, PacketSendListener listener, boolean flush) {
            if (packet instanceof ClientboundSystemChatPacket chat) LOG.info("[testplayer {}] {}", name, chat.content().getString());
        }
    }

    public TestPlayers() {
        NeoForge.EVENT_BUS.addListener(this::commands);
        NeoForge.EVENT_BUS.addListener(this::tick);
    }

    private void commands(RegisterCommandsEvent e) {
        e.getDispatcher().register(Commands.literal("testplayer").requires(s -> s.hasPermission(2))
            .then(Commands.literal("add").then(Commands.argument("name", StringArgumentType.word()).executes(c ->
                add(c.getSource().getServer(), StringArgumentType.getString(c, "name")))))
            .then(Commands.literal("remove").then(Commands.argument("name", StringArgumentType.word()).executes(c -> {
                ServerPlayer p = c.getSource().getServer().getPlayerList().getPlayerByName(StringArgumentType.getString(c, "name"));
                if (p == null || !isTest(p)) return 0;
                p.connection.onDisconnect(new net.minecraft.network.DisconnectionDetails(Component.literal("removed")));
                return 1;
            })))
            .then(Commands.literal("run").then(Commands.argument("name", StringArgumentType.word())
                .then(Commands.argument("command", StringArgumentType.greedyString()).executes(c -> {
                    ServerPlayer p = c.getSource().getServer().getPlayerList().getPlayerByName(StringArgumentType.getString(c, "name"));
                    if (p == null || !isTest(p)) return 0;
                    c.getSource().getServer().getCommands().performPrefixedCommand(p.createCommandSourceStack(), StringArgumentType.getString(c, "command"));
                    return 1;
                })))));
    }

    private static boolean isTest(ServerPlayer p) { return p.connection != null && p.connection.getConnection() instanceof NoClient; }

    private static int add(MinecraftServer server, String name) {
        if (server.getPlayerList().getPlayerByName(name) != null) return 0;
        var profile = UUIDUtil.createOfflineProfile(name);
        var player = new ServerPlayer(server, server.overworld(), profile, ClientInformation.createDefault());
        server.getPlayerList().placeNewPlayer(new NoClient(name), player, CommonListenerCookie.createInitial(profile, false));
        return 1;
    }

    /** What the packets of a client would trigger: the player tick, the end of a dimension change, the respawn. */
    private void tick(ServerTickEvent.Post e) {
        List<ServerPlayer> all = new ArrayList<>(e.getServer().getPlayerList().getPlayers());
        for (ServerPlayer p : all) {
            if (!isTest(p)) continue;
            if (p.isDeadOrDying()) {
                p.connection.player = e.getServer().getPlayerList().respawn(p, false, Entity.RemovalReason.KILLED);
                continue;
            }
            if (p.isChangingDimension()) p.hasChangedDimension();
            p.serverLevel().getChunkSource().move(p);
            p.connection.resetPosition();
            p.doTick();
        }
    }
}
