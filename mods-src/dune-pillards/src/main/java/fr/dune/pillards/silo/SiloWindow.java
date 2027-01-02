package fr.dune.pillards.silo;

import com.ldtteam.blockui.controls.Button;
import com.ldtteam.blockui.controls.Gradient;
import com.ldtteam.blockui.controls.Text;
import com.minecolonies.core.client.gui.AbstractBuildingMainWindow;
import java.text.NumberFormat;
import java.util.Locale;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.world.entity.player.Inventory;

/**
 * The page of the silo, opened by a right click on the hut: what it holds, buttons to bring and take spice, and the
 * usual buttons of a hut (build, inventory, name). Client only.
 */
public class SiloWindow extends AbstractBuildingMainWindow<SiloBuilding.View> {
    private static final int GAUGE = 156;
    private static final int ALL = Integer.MAX_VALUE;
    private static final String[] IDS = {"1", "64", "all"};
    private static final int[] AMOUNTS = {1, 64, ALL};

    public SiloWindow(SiloBuilding.View view) {
        super(view, SiloSetup.id("gui/silo.xml"));
        for (int i = 0; i < IDS.length; i++) {
            int asked = AMOUNTS[i];
            registerButton("in_" + IDS[i], () -> send(true, asked));
            registerButton("out_" + IDS[i], () -> send(false, asked));
        }
    }

    /** One page: the strip of tabs of the worker huts has nothing to show here. */
    @Override
    protected boolean shouldRenderDefaultSidebar() {
        return false;
    }

    private void send(boolean in, int asked) {
        new SiloMessage(buildingView, in, asked).sendToServer();
    }

    private static String number(int n) {
        return NumberFormat.getIntegerInstance(Locale.ROOT).format(n).replace(',', ' ');
    }

    private static MutableComponent word(String key, Object... args) {
        return Component.translatable("dune_pillards.silo." + key, args);
    }

    private void text(String id, MutableComponent value) {
        Text pane = findPaneOfTypeByID(id, Text.class);
        if (pane != null) pane.setText(value);
    }

    @Override
    public void onUpdate() {
        super.onUpdate();
        LocalPlayer player = Minecraft.getInstance().player;
        SiloModuleView spice = buildingView.getModuleView(SiloSetup.SPICE);
        if (player == null || spice == null) return;

        Inventory bag = player.getInventory();
        int loose = SiloModule.carried(bag, SiloModule.spice()), blocks = SiloModule.carried(bag, SiloModule.spiceBlock());
        int room = SiloRules.room(spice.stock, spice.capacity);
        boolean mayGive = allowed(player, true), mayTake = allowed(player, false);
        int level = buildingView.getBuildingLevel();

        text("stock", Component.literal(number(spice.stock) + " / " + number(spice.capacity)));
        text("carried", word("carried", number(loose + blocks * SiloRules.BLOCK)));
        text("next", level < SiloRules.MAX_LEVEL ? word("next", level + 1, number(SiloRules.capacity(level + 1))) : word("top"));
        Gradient gauge = findPaneOfTypeByID("gauge", Gradient.class);
        if (gauge != null) {
            int width = spice.capacity <= 0 ? 0 : (int) Math.min(GAUGE, (long) GAUGE * spice.stock / spice.capacity);
            if (spice.stock > 0) width = Math.max(1, width);
            gauge.setVisible(width > 0);
            if (width > 0) gauge.setSize(width, gauge.getHeight());
        }

        boolean fits = SiloRules.depositLoose(ALL, loose, room) > 0 || SiloRules.depositBlocks(ALL, blocks, room) > 0;
        boolean pockets = SiloModule.pockets(bag, SiloModule.spice()) > 0;
        String status = !spice.open ? "closed" : spice.capacity <= 0 ? "unbuilt" : room <= 0 ? "full" : !mayGive ? "no_right"
            : !mayTake ? "no_taking" : spice.stock > 0 && !pockets ? "no_pockets" : loose + blocks <= 0 ? "no_spice" : "ready";
        text("status", word(status));
        for (String id : IDS) {
            enable("in_" + id, spice.open && mayGive && fits);
            enable("out_" + id, mayTake && spice.stock > 0 && pockets);
        }
    }

    private boolean allowed(LocalPlayer player, boolean in) {
        return buildingView.getColony().getPermissions().hasPermission(player, SiloMessage.right(in));
    }

    private void enable(String id, boolean on) {
        Button button = findPaneOfTypeByID(id, Button.class);
        if (button != null) button.setEnabled(on);
    }
}
