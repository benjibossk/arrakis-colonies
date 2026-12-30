package fr.dune.ui.client;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * What the war table shows and where. Nothing of the game in here: tools/warmap_render draws this same class into
 * images, with the same numbers. The lands have no place in the world; the map is a sketch of Arrakis from the
 * cap in the north to the southern ergs.
 */
final class WarMapView {
    interface Canvas {
        void fill(int x0, int y0, int x1, int y1, int color);

        void panel(int x0, int y0, int x1, int y1, int edge, int fill, int n, int k);

        void banner(String house, int x, int y, int w, int h);

        void text(String text, int x, int y, int color, boolean titleFace);

        int width(String text, boolean titleFace);

        String tr(String key, Object... args);

        int color(String house);

        void clip(int x0, int y0, int x1, int y1);

        void unclip();
    }

    private static final int BASALT = 0xF4181414;
    private static final int SLAB = 0xFF26201F;
    private static final int GROOVE = 0xFF0E0B0B;
    private static final int SANDSTONE = 0xFFC9A56B;
    private static final int BRONZE = 0xFF7A5838;
    private static final int BONE = 0xFFECE0C6;
    private static final int DIM = 0xFFA8967C;
    private static final int SPICE = 0xFFE6802C;
    private static final int DANGER = 0xFFD63A28;
    private static final int GAIN = 0xFF7FC46A;

    private static final double[][] T = {{0, .19}, {.30, .15}, {.35, .14}, {.62, .20}, {.68, .19}, {1, .15}};
    private static final double[][] B = {{0, .48}, {.27, .45}, {.52, .50}, {.72, .46}, {1, .49}};
    private static final double[][] C = {{0, .73}, {.44, .76}, {.62, .72}, {1, .75}};
    private static final double[] SOUTH = {.50, 1};

    /** Shape, then the place of the label: middle and room, all in parts of the map. */
    private record Shape(String id, double[][] points, double x, double y, double w, double h) {
    }

    private static final Shape[] SHAPES = {
        new Shape("polar_cap", new double[][] {{0, 0}, {1, 0}, T[5], T[3], T[2], T[0]}, .50, .09, .80, .17),
        new Shape("carthag", new double[][] {T[0], T[1], B[1], B[0]}, .145, .32, .28, .28),
        new Shape("imperial_basin", new double[][] {T[1], T[2], T[3], T[4], B[3], B[2], B[1]}, .49, .325, .38, .28),
        new Shape("arrakeen", new double[][] {T[4], T[5], B[4], B[3]}, .85, .32, .29, .28),
        new Shape("funeral_plain", new double[][] {B[0], B[1], B[2], C[1], C[0]}, .23, .605, .42, .25),
        new Shape("sietch_tabr", new double[][] {B[2], B[3], B[4], C[3], C[2], C[1]}, .745, .605, .46, .24),
        new Shape("habbanya", new double[][] {C[0], C[1], SOUTH, {0, 1}}, .23, .87, .44, .25),
        new Shape("southern_ergs", new double[][] {C[1], C[2], C[3], {1, 1}, SOUTH}, .755, .87, .47, .25),
    };

    private static final class Row {
        final String text;
        final int color;
        final boolean title;
        final String banner; // a house, or null

        Row(String text, int color, boolean title, String banner) {
            this.text = text;
            this.color = color;
            this.title = title;
            this.banner = banner;
        }
    }

    private record Button(String label, String command) {
    }

    private final JsonObject data;
    private final List<String> worlds = new ArrayList<>();
    private final List<String> worldOwners = new ArrayList<>();
    private String selected = ""; // a land, a world, or "" for the news

    private int px0;
    private int py0;
    private int px1;
    private int py1;
    private int dx0; // the detail panel
    private int mx0;
    private int my0;
    private int mx1;
    private int my1;
    private boolean legend;
    private final List<int[]> chips = new ArrayList<>();
    private final List<int[]> fills = new ArrayList<>(); // the painted lands: x0, y, x1, color
    private int[] newsBox;
    private final List<Row> rows = new ArrayList<>();
    private final List<Button> buttons = new ArrayList<>();
    private final List<int[]> buttonBoxes = new ArrayList<>();
    private int rowsBottom;
    private int content;
    private int scroll;

    WarMapView(String json) {
        data = JsonParser.parseString(json).getAsJsonObject();
        if (data.has("worlds")) {
            for (Map.Entry<String, JsonElement> world : data.getAsJsonObject("worlds").entrySet()) {
                worlds.add(world.getKey());
                worldOwners.add(world.getValue().getAsString());
            }
        }
        // what matters first: the fight, then what changed
        if (has(data, "front")) {
            selected = str(data.getAsJsonObject("front"), "land");
        } else {
            for (JsonElement land : data.getAsJsonArray("lands")) {
                if (!str(land.getAsJsonObject(), "change").isEmpty()) {
                    selected = str(land.getAsJsonObject(), "id");
                    break;
                }
            }
        }
    }

    private static boolean has(JsonObject o, String key) {
        return o.has(key) && !o.get(key).isJsonNull();
    }

    private static String str(JsonObject o, String key) {
        return has(o, key) ? o.get(key).getAsString() : "";
    }

    private static int num(JsonObject o, String key) {
        return has(o, key) ? o.get(key).getAsInt() : 0;
    }

    private JsonObject land(String id) {
        for (JsonElement land : data.getAsJsonArray("lands")) {
            if (str(land.getAsJsonObject(), "id").equals(id)) {
                return land.getAsJsonObject();
            }
        }
        return null;
    }

    private static int mix(int a, int b, float part) {
        int out = 0xFF000000;
        for (int shift = 0; shift <= 16; shift += 8) {
            int from = a >> shift & 255;
            out |= Math.round(from + ((b >> shift & 255) - from) * part) << shift;
        }
        return out;
    }

    // ---- layout

    void layout(Canvas c, int width, int height) {
        int margin = width < 400 ? 4 : 12;
        int w = Math.min(width - 2 * margin, 620), h = Math.min(height - 2 * margin, 340);
        px0 = (width - w) / 2;
        py0 = (height - h) / 2;
        px1 = px0 + w;
        py1 = py0 + h;
        dx0 = px1 - 6 - Math.max(124, Math.min(210, Math.round(w * 0.36F)));
        mx0 = px0 + 6;
        mx1 = dx0 - 4;
        my0 = py0 + 24;
        legend = h >= 300;

        chips.clear();
        int x = mx0, row = 0;
        for (int i = 0; i < worlds.size(); i++) {
            int chip = Math.min(mx1 - mx0, 6 + 3 + c.width(c.tr("dune.voyage.dest." + worlds.get(i)), false) + 7);
            if (x + chip > mx1 && x > mx0) {
                x = mx0;
                row++;
            }
            chips.add(new int[] {x, row, x + chip});
            x += chip + 3;
        }
        int chipRows = worlds.isEmpty() ? 0 : row + 1;
        my1 = py1 - 6 - chipRows * 15 - (legend ? 12 : 0);
        for (int[] chip : chips) {
            int y = my1 + 3 + chip[1] * 15;
            chip[1] = y;
        }

        String news = c.tr("dune.map.news");
        newsBox = new int[] {px1 - 8 - c.width(news, false) - 12, py0 + 5, px1 - 8, py0 + 19};

        paint(c);
        fillDetail(c);
    }

    private int sx(double u) {
        return mx0 + (int) Math.round(u * (mx1 - mx0));
    }

    private int sy(double v) {
        return my0 + (int) Math.round(v * (my1 - my0));
    }

    /** The lands as runs of one line each: their colour, and a pattern of their own for those who cannot tell. */
    private void paint(Canvas c) {
        fills.clear();
        for (Shape shape : SHAPES) {
            JsonObject land = land(shape.id);
            if (land == null) {
                continue;
            }
            String owner = str(land, "owner");
            int base = mix(c.color(owner), 0xFF181414, 0.52F), mark = mix(c.color(owner), 0xFF181414, 0.22F);
            for (int y = my0; y < my1; y++) {
                for (int[] span : spans(shape.points, y)) {
                    fills.add(new int[] {span[0], y, span[1], base});
                    pattern(owner, span[0], span[1], y, mark);
                }
            }
        }
    }

    private List<int[]> spans(double[][] points, int y) {
        double at = y + 0.5;
        List<Double> cuts = new ArrayList<>();
        for (int i = 0; i < points.length; i++) {
            double[] a = points[i], b = points[(i + 1) % points.length];
            double ay = sy(a[1]), by = sy(b[1]);
            if ((ay <= at) != (by <= at)) {
                cuts.add(sx(a[0]) + (at - ay) / (by - ay) * (sx(b[0]) - sx(a[0])));
            }
        }
        cuts.sort(null);
        List<int[]> out = new ArrayList<>();
        for (int i = 0; i + 1 < cuts.size(); i += 2) {
            int from = (int) Math.round(cuts.get(i)), to = (int) Math.round(cuts.get(i + 1));
            if (to > from) {
                out.add(new int[] {from, to});
            }
        }
        return out;
    }

    private void pattern(String owner, int x0, int x1, int y, int color) {
        switch (owner) {
            case "atreides" -> { // bars across
                if (Math.floorMod(y, 6) == 0) {
                    fills.add(new int[] {x0, y, x1, color});
                }
            }
            case "harkonnen" -> dots(x0, x1, y, 7, -y, 2, color); // slants one way
            case "fremen" -> dots(x0, x1, y, 7, y, 2, color); // slants the other way
            case "smugglers" -> dots(x0, x1, y, 6, 0, 1, color); // upright lines
            case "corrino" -> { // dots
                if (Math.floorMod(y, 6) < 2) {
                    dots(x0, x1, y, 6, 0, 2, color);
                }
            }
            case "bene_gesserit" -> dots(x0, x1, y, 8, Math.floorMod(y, 8) < 4 ? 0 : 4, 4, color); // checks
            default -> {
            }
        }
    }

    private void dots(int x0, int x1, int y, int step, int shift, int size, int color) {
        for (int x = x0 - Math.floorMod(x0 - shift, step); x < x1; x += step) {
            int from = Math.max(x, x0), to = Math.min(x + size, x1);
            if (to > from) {
                fills.add(new int[] {from, y, to, color});
            }
        }
    }

    // ---- words

    private static List<String> wrap(Canvas c, String text, boolean title, int room) {
        List<String> out = new ArrayList<>();
        String line = "";
        // French spaces its ":" ; ! ? and quotes: such a space never ends a line. It stays a plain space, our font
        // has no other
        for (String word : text.split("(?<!«) (?![:;!?»])")) {
            String longer = line.isEmpty() ? word : line + " " + word;
            if (c.width(longer, title) <= room) {
                line = longer;
                continue;
            }
            if (!line.isEmpty()) {
                out.add(line);
                line = "";
            }
            while (c.width(word, title) > room && word.length() > 1) { // Chinese, Japanese, or a very long word
                int n = word.length() - 1;
                while (n > 1 && c.width(word.substring(0, n), title) > room) {
                    n--;
                }
                out.add(word.substring(0, n));
                word = word.substring(n);
            }
            line = word;
        }
        if (!line.isEmpty()) {
            out.add(line);
        }
        return out;
    }

    private static String cut(Canvas c, String text, boolean title, int room) {
        if (c.width(text, title) <= room) {
            return text;
        }
        int n = text.length();
        while (n > 1 && c.width(text.substring(0, n) + ".", title) > room) {
            n--;
        }
        return text.substring(0, n) + ".";
    }

    private void say(Canvas c, String text, int color) {
        for (String line : wrap(c, text, false, px1 - 6 - dx0 - 12)) {
            rows.add(new Row(line, color, false, null));
        }
    }

    private void head(Canvas c, String text, int color) {
        int room = px1 - 6 - dx0 - 12;
        boolean title = true;
        for (String word : text.split(" ")) { // the title face is wide: a long word takes the face of the game
            title &= c.width(word, true) <= room;
        }
        for (String line : wrap(c, text, title, room)) {
            rows.add(new Row(line, color, title, null));
        }
    }

    private void gap() {
        rows.add(new Row("", 0, false, null));
    }

    private String house(Canvas c, String key) {
        return c.tr("dune.house." + key);
    }

    private String landName(Canvas c, String id) {
        return c.tr("dune.map.land." + id);
    }

    private void banner(Canvas c, String key) {
        List<String> lines = wrap(c, house(c, key), false, px1 - 6 - dx0 - 12 - 13);
        for (int i = 0; i < Math.max(2, lines.size()); i++) {
            rows.add(new Row(i < lines.size() ? lines.get(i) : "", c.color(key), false, i == 0 ? key : ""));
        }
    }

    private void fillDetail(Canvas c) {
        rows.clear();
        buttons.clear();
        scroll = 0;
        JsonObject land = land(selected);
        if (land != null) {
            fillLand(c, land);
        } else if (worlds.contains(selected)) {
            head(c, c.tr("dune.voyage.dest." + selected), SANDSTONE);
            banner(c, worldOwners.get(worlds.indexOf(selected)));
            say(c, c.tr("dune.map.home"), BONE);
            if (str(data, "here").equals(selected)) {
                gap();
                say(c, c.tr("dune.map.here"), SPICE);
            }
        } else {
            fillNews(c);
        }
        place(c);
    }

    private void fillLand(Canvas c, JsonObject land) {
        head(c, landName(c, selected), SANDSTONE);
        banner(c, str(land, "owner"));
        List<String> acts = new ArrayList<>();
        for (JsonElement act : land.getAsJsonArray("acts")) {
            acts.add(act.getAsString());
        }
        String news = str(land, "news"), change = str(land, "change");
        if (acts.contains("front")) {
            frontWords(c, false);
            buttons.add(new Button(c.tr("dune.map.act.front"), "/dune_front"));
            gap();
        }
        if (acts.contains("order")) {
            say(c, c.tr("dune.map.act.order", house(c, str(land, "owner"))), SPICE);
            gap();
        }
        if (!change.isEmpty()) {
            say(c, c.tr("dune.map.was." + change, house(c, str(land, "was"))),
                    change.equals("gain") ? GAIN : change.equals("loss") ? DANGER : SPICE);
        }
        if (!news.isEmpty()) {
            say(c, c.tr("dune.map." + news, house(c, str(land, "by"))), SPICE);
        }
        int since = num(land, "since");
        if (since > 0) {
            say(c, c.tr("dune.map.since", since), DIM);
        } else if (since == 0) {
            say(c, c.tr("dune.map.since_start"), DIM);
        }
        say(c, c.tr("dune.map.yield", num(land, "spice")), BONE);
        say(c, c.tr("dune.map.men", num(land, "men")), BONE);
        if (acts.contains("lands_mine") || acts.contains("lands_open")) {
            buttons.add(new Button(c.tr("dune.map.act." + (acts.contains("lands_mine") ? "lands_mine" : "lands_open")),
                    "/dune_lands"));
        }
        if (acts.isEmpty()) {
            gap();
            say(c, c.tr("dune.map.nothing"), DIM);
        }
    }

    private void frontWords(Canvas c, boolean name) {
        JsonObject front = data.getAsJsonObject("front");
        if (name) {
            say(c, landName(c, str(front, "land")), BONE);
        }
        say(c, c.tr("dune.map.front_line", house(c, str(front, "house")), house(c, str(front, "foe"))), DANGER);
        say(c, c.tr("dune.map.days_left", num(front, "left")), BONE);
        if (has(front, "battle") && front.get("battle").getAsBoolean()) {
            say(c, c.tr("dune.map.battle"), SPICE);
        }
    }

    private void fillNews(Canvas c) {
        int seen = num(data, "seen");
        // the fight first: a small window must show it without scrolling
        head(c, c.tr("dune.map.fronts"), SANDSTONE);
        if (has(data, "front")) {
            frontWords(c, true);
        } else {
            say(c, c.tr("dune.map.nofront"), DIM);
        }
        gap();
        head(c, c.tr("dune.map.news"), SANDSTONE);
        if (seen < 0) {
            say(c, c.tr("dune.map.first"), DIM);
        } else {
            say(c, c.tr("dune.map.since_visit", seen), DIM);
            boolean any = false;
            for (JsonElement element : data.getAsJsonArray("lands")) {
                JsonObject land = element.getAsJsonObject();
                String change = str(land, "change");
                if (!change.isEmpty()) {
                    any = true;
                    say(c, c.tr("dune.map.change." + change, landName(c, str(land, "id")), house(c, str(land, "was")),
                            house(c, str(land, "owner"))),
                            change.equals("gain") ? GAIN : change.equals("loss") ? DANGER : BONE);
                }
            }
            if (!any) {
                say(c, c.tr("dune.map.same"), BONE);
            }
        }
        if (has(data, "market")) {
            JsonObject market = data.getAsJsonObject("market");
            gap();
            say(c, c.tr("dune.war.market." + str(market, "state"), house(c, str(market, "house")),
                    num(market, "share"), num(market, "total")), DIM);
        }
        gap();
        say(c, c.tr("dune.map.pick"), DIM);
    }

    /** The buttons stay at the foot of the panel; the words above them scroll when they are too many. */
    private void place(Canvas c) {
        buttonBoxes.clear();
        int y = py1 - 8;
        for (int i = buttons.size() - 1; i >= 0; i--) {
            int high = 6 + 9 * Math.min(2, wrap(c, buttons.get(i).label, false, px1 - 10 - dx0 - 4 - 20).size());
            buttonBoxes.add(0, new int[] {dx0 + 4, y - high, px1 - 10, y});
            y -= high + 2;
        }
        rowsBottom = y;
        content = 0;
        for (Row row : rows) {
            content += row.text.isEmpty() && row.banner == null ? 4 : 10;
        }
    }

    // ---- drawing

    void draw(Canvas c, int mouseX, int mouseY) {
        c.panel(px0, py0, px1, py1, BRONZE, BASALT, 3, 3);
        String title = c.tr("dune.map.title");
        c.text(title, px0 + 10, py0 + 8, SANDSTONE, true);
        int after = px0 + 10 + c.width(title, true) + 8;
        String day = c.tr("dune.map.day", num(data, "day"));
        if (after + c.width(day, false) < newsBox[0] - 4) {
            c.text(day, after, py0 + 8, DIM, false);
        }
        boolean hot = inside(mouseX, mouseY, newsBox);
        c.panel(newsBox[0], newsBox[1], newsBox[2], newsBox[3], selected.isEmpty() || hot ? SANDSTONE : BRONZE, SLAB, 1, 2);
        c.text(c.tr("dune.map.news"), newsBox[0] + 6, newsBox[1] + 3, BONE, false);
        c.fill(px0 + 8, py0 + 21, px1 - 8, py0 + 22, BRONZE);

        for (int[] run : fills) {
            c.fill(run[0], run[1], run[2], run[1] + 1, run[3]);
        }
        for (Shape shape : SHAPES) {
            outline(c, shape.points, GROOVE, 1);
        }
        String under = landAt(mouseX, mouseY);
        for (Shape shape : SHAPES) {
            if (has(data, "front") && str(data.getAsJsonObject("front"), "land").equals(shape.id)) {
                outline(c, shape.points, DANGER, 2);
            }
        }
        for (Shape shape : SHAPES) {
            if (shape.id.equals(under) && !under.equals(selected)) {
                outline(c, shape.points, BONE, 1);
            }
            if (shape.id.equals(selected)) {
                outline(c, shape.points, SANDSTONE, 2);
            }
        }
        for (Shape shape : SHAPES) {
            label(c, shape);
        }
        drawWorlds(c, mouseX, mouseY);
        if (legend) {
            drawLegend(c);
        }
        drawDetail(c, mouseX, mouseY);
    }

    private void outline(Canvas c, double[][] points, int color, int size) {
        for (int i = 0; i < points.length; i++) {
            double[] a = points[i], b = points[(i + 1) % points.length];
            int x0 = sx(a[0]), y0 = sy(a[1]), x1 = sx(b[0]), y1 = sy(b[1]);
            int steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
            for (int s = 0; s <= steps; s++) {
                int x = steps == 0 ? x0 : x0 + Math.round((x1 - x0) * (float) s / steps);
                int y = steps == 0 ? y0 : y0 + Math.round((y1 - y0) * (float) s / steps);
                x = Math.min(x, mx1 - size);
                y = Math.min(y, my1 - size);
                c.fill(x, y, x + size, y + size, color);
            }
        }
    }

    /** The banner and the name of a land on a dark plate, with what happened to it on the plate's edge. */
    private void label(Canvas c, Shape shape) {
        JsonObject land = land(shape.id);
        if (land == null) {
            return;
        }
        int cx = sx(shape.x), cy = sy(shape.y);
        int roomW = (int) (shape.w * (mx1 - mx0)), roomH = (int) (shape.h * (my1 - my0));
        String owner = str(land, "owner"), name = landName(c, shape.id);
        boolean tall = roomH >= 40;
        int textRoom = tall ? roomW - 4 : roomW - 4 - 9;
        for (String word : name.split(" ")) { // a name is not broken in the middle: the plate may pass the border
            textRoom = Math.max(textRoom, Math.min(84, c.width(word, false)));
        }
        List<String> lines = wrap(c, name, false, textRoom);
        int most = tall ? 2 : Math.max(1, (roomH - 3) / 9);
        if (lines.size() > Math.min(2, most)) {
            lines = List.of(cut(c, name, false, textRoom));
        }
        int textW = 0;
        for (String line : lines) {
            textW = Math.max(textW, c.width(line, false));
        }
        int w = tall ? Math.max(textW, 9) + 4 : 9 + textW + 4;
        int h = tall ? 16 + lines.size() * 9 + 3 : Math.max(14, lines.size() * 9 + 3);
        int x = Math.max(mx0, Math.min(mx1 - w, cx - w / 2)), y = Math.max(my0, Math.min(my1 - h, cy - h / 2));
        if (tall) {
            int bx = x + (w - 9) / 2;
            c.fill(bx - 1, y, bx + 9, y + 17, 0xE0141010);
            c.banner(owner, bx, y + 1, 8, 16);
            c.fill(x, y + 17, x + w, y + h, 0xE0141010);
            for (int i = 0; i < lines.size(); i++) {
                c.text(lines.get(i), x + (w - c.width(lines.get(i), false)) / 2, y + 19 + i * 9, BONE, false);
            }
        } else {
            c.fill(x, y, x + w, y + h, 0xE0141010);
            c.banner(owner, x + 1, y + (h - 12) / 2, 6, 12);
            for (int i = 0; i < lines.size(); i++) {
                c.text(lines.get(i), x + 10, y + (h - lines.size() * 9) / 2 + i * 9 + 1, BONE, false);
            }
        }
        List<String> marks = new ArrayList<>();
        if (has(data, "front") && str(data.getAsJsonObject("front"), "land").equals(shape.id)) {
            marks.add("front");
        }
        String change = str(land, "change");
        if (!change.isEmpty()) {
            marks.add(change);
        }
        int at = Math.min(mx1 - 10 * marks.size() + 1, tall ? x + w / 2 + 7 : x + w - 4);
        for (String mark : marks) {
            mark(c, mark, at, tall ? y : Math.max(my0, y - 6));
            at += 10;
        }
    }

    /** A sign of its own shape for each thing: plus, minus, two arrows, crossed blades. */
    private void mark(Canvas c, String kind, int x, int y) {
        int color = kind.equals("gain") ? GAIN : kind.equals("loss") || kind.equals("front") ? DANGER : SPICE;
        c.fill(x, y, x + 9, y + 9, color);
        c.fill(x + 1, y + 1, x + 8, y + 8, GROOVE);
        switch (kind) {
            case "gain" -> {
                c.fill(x + 2, y + 4, x + 7, y + 5, color);
                c.fill(x + 4, y + 2, x + 5, y + 7, color);
            }
            case "loss" -> c.fill(x + 2, y + 4, x + 7, y + 5, color);
            case "other" -> {
                c.fill(x + 2, y + 3, x + 7, y + 4, color);
                c.fill(x + 2, y + 5, x + 7, y + 6, color);
                c.fill(x + 5, y + 2, x + 6, y + 3, color);
                c.fill(x + 3, y + 6, x + 4, y + 7, color);
            }
            default -> {
                for (int i = 0; i < 5; i++) {
                    c.fill(x + 2 + i, y + 2 + i, x + 3 + i, y + 3 + i, BONE);
                    c.fill(x + 6 - i, y + 2 + i, x + 7 - i, y + 3 + i, BONE);
                }
            }
        }
    }

    private void drawWorlds(Canvas c, int mouseX, int mouseY) {
        for (int i = 0; i < chips.size(); i++) {
            int[] chip = chips.get(i);
            String world = worlds.get(i);
            boolean on = world.equals(selected) || inside(mouseX, mouseY, chip[0], chip[1], chip[2], chip[1] + 14);
            c.panel(chip[0], chip[1], chip[2], chip[1] + 14, on ? SANDSTONE : BRONZE, SLAB, 1, 2);
            c.banner(worldOwners.get(i), chip[0] + 2, chip[1] + 1, 6, 12);
            c.text(cut(c, c.tr("dune.voyage.dest." + world), false, chip[2] - chip[0] - 13), chip[0] + 11, chip[1] + 3,
                    str(data, "here").equals(world) ? SPICE : BONE, false);
        }
    }

    private void drawLegend(Canvas c) {
        int x = mx0, y = py1 - 15;
        for (String kind : new String[] {"front", "gain", "loss", "other"}) {
            String word = c.tr("dune.map.mark." + kind);
            if (x + 12 + c.width(word, false) > mx1) {
                break;
            }
            mark(c, kind, x, y);
            c.text(word, x + 12, y + 1, DIM, false);
            x += 20 + c.width(word, false);
        }
    }

    private void drawDetail(Canvas c, int mouseX, int mouseY) {
        c.panel(dx0, my0, px1 - 6, py1 - 6, BRONZE, SLAB, 1, 3);
        int top = my0 + 5, bottom = Math.max(top, rowsBottom);
        c.clip(dx0 + 1, top - 1, px1 - 7, bottom);
        int y = top - scroll;
        for (Row row : rows) {
            boolean gap = row.text.isEmpty() && row.banner == null;
            if (y >= top - 1 && y + (row.banner != null && !row.banner.isEmpty() ? 18 : 9) <= bottom) { // whole lines only
                if (row.banner != null && !row.banner.isEmpty()) {
                    c.banner(row.banner, dx0 + 6, y, 9, 18);
                }
                if (!row.text.isEmpty()) {
                    c.text(row.text, dx0 + (row.banner != null ? 19 : 6), y + 1, row.color, row.title);
                }
            }
            y += gap ? 4 : 10;
        }
        c.unclip();
        int room = bottom - top;
        if (content > room && room > 12) {
            int size = Math.max(10, room * room / content);
            int at = top + (room - size) * Math.min(scroll, content - room) / (content - room);
            c.fill(px1 - 9, at, px1 - 8, at + size, SANDSTONE);
        }
        for (int i = 0; i < buttons.size(); i++) {
            int[] box = buttonBoxes.get(i);
            boolean hot = inside(mouseX, mouseY, box);
            c.panel(box[0], box[1], box[2], box[3], hot ? BONE : SANDSTONE, hot ? 0xFF6A4C2E : 0xFF483420, 2, 2);
            c.text(String.valueOf(i + 1), box[0] + 5, box[1] + 4, DIM, false);
            List<String> lines = wrap(c, buttons.get(i).label, false, box[2] - box[0] - 20);
            for (int j = 0; j < Math.min(2, lines.size()); j++) {
                c.text(lines.get(j), (box[0] + box[2] + 8 - c.width(lines.get(j), false)) / 2, box[1] + 4 + j * 9,
                        BONE, false);
            }
        }
    }

    // ---- what the player does

    private static boolean inside(double x, double y, int[] box) {
        return inside(x, y, box[0], box[1], box[2], box[3]);
    }

    private static boolean inside(double x, double y, int x0, int y0, int x1, int y1) {
        return x >= x0 && x < x1 && y >= y0 && y < y1;
    }

    private String landAt(double x, double y) {
        if (!inside(x, y, mx0, my0, mx1, my1)) {
            return "";
        }
        for (Shape shape : SHAPES) {
            for (int[] span : spans(shape.points, (int) y)) {
                if (x >= span[0] && x < span[1]) {
                    return shape.id;
                }
            }
        }
        return "";
    }

    void select(Canvas c, String what) {
        selected = what;
        fillDetail(c);
    }

    /** Null: nothing under the cursor; "": done; else the command of a button. */
    String click(Canvas c, double x, double y) {
        for (int i = 0; i < buttons.size(); i++) {
            if (inside(x, y, buttonBoxes.get(i))) {
                return buttons.get(i).command;
            }
        }
        if (inside(x, y, newsBox)) {
            select(c, "");
            return "";
        }
        for (int i = 0; i < chips.size(); i++) {
            if (inside(x, y, chips.get(i)[0], chips.get(i)[1], chips.get(i)[2], chips.get(i)[1] + 14)) {
                select(c, worlds.get(i));
                return "";
            }
        }
        String land = landAt(x, y);
        if (!land.isEmpty()) {
            select(c, land);
            return "";
        }
        return null;
    }

    String press(int button) {
        return button >= 0 && button < buttons.size() ? buttons.get(button).command : null;
    }

    /** The arrows go round the news, the lands, then the worlds. */
    void step(Canvas c, int way) {
        List<String> all = new ArrayList<>();
        all.add("");
        for (Shape shape : SHAPES) {
            all.add(shape.id);
        }
        all.addAll(worlds);
        select(c, all.get(Math.floorMod(all.indexOf(selected) + way, all.size())));
    }

    void scroll(double down) {
        int room = rowsBottom - (my0 + 5);
        scroll = Math.max(0, Math.min(Math.max(0, content - room), scroll - (int) (down * 10)));
    }
}
