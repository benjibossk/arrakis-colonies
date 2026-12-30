package fr.dune.ui.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.jar.JarFile;
import javax.imageio.ImageIO;

/**
 * The war table drawn outside the game, by the same WarMapView: same coordinates, same banners, same fonts.
 * Not a view of the game: what is behind the screen is a plain colour, and Japanese, Chinese and Korean are
 * drawn with a font of Java. Run by tools/warmap_render.py.
 */
public final class Render implements WarMapView.Canvas {
    private static final class Face {
        final Map<Integer, BufferedImage> glyphs = new HashMap<>();
        final Map<Integer, Integer> advance = new HashMap<>();
        final Map<Integer, Integer> drop = new HashMap<>(); // pixels above the line of the text
    }

    private static final String TITLE = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'’-.,:!?¿¡+/()%ÁÉÍÓÚĆŃŚŹÀÈÌÒÙÂÊÎÔÛÄËÏÖÜÃÕÑŻÇĄĘŁ";
    private static final Map<String, Integer> COLORS = Map.of("atreides", 0x5CAA80, "harkonnen", 0xD6322C,
            "corrino", 0xE2B040, "bene_gesserit", 0xB09CE8, "fremen", 0x5CB8EC, "smugglers", 0xDEBE82);

    private final Face plain = new Face();
    private final Face title = new Face();
    private final JsonObject lang;
    private final File banners;
    private final BufferedImage image;
    private final Graphics2D g;

    private Render(JarFile client, File repo, String locale, int width, int height, int scale) throws Exception {
        load(client, repo, "minecraft:default", plain);
        load(client, repo, "dune_ui:title", title);
        lang = new JsonObject();
        for (File space : new File(repo, "server/kubejs/assets").listFiles()) {
            File file = new File(space, "lang/" + locale + ".json");
            if (file.exists()) {
                JsonParser.parseString(Files.readString(file.toPath())).getAsJsonObject().entrySet()
                        .forEach(e -> lang.add(e.getKey(), e.getValue()));
            }
        }
        banners = new File(repo, "server/kubejs/assets/dune/textures/entity/banner");
        image = new BufferedImage(width * scale, height * scale, BufferedImage.TYPE_INT_ARGB);
        g = image.createGraphics();
        g.scale(scale, scale);
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR);
        g.setColor(new Color(0x5B4A36));
        g.fillRect(0, 0, width, height);
    }

    private static BufferedImage picture(JarFile client, File repo, String id) throws Exception {
        String[] at = id.split(":");
        if (at[0].equals("dune_ui")) {
            return ImageIO.read(new File(repo, "mods-src/dune-ui/src/main/resources/assets/dune_ui/textures/" + at[1]));
        }
        return ImageIO.read(client.getInputStream(client.getEntry("assets/minecraft/textures/" + at[1])));
    }

    private static void load(JarFile client, File repo, String id, Face face) throws Exception {
        String[] at = id.split(":");
        JsonObject font;
        try (Reader reader = at[0].equals("dune_ui")
                ? Files.newBufferedReader(new File(repo,
                        "mods-src/dune-ui/src/main/resources/assets/dune_ui/font/" + at[1] + ".json").toPath())
                : new InputStreamReader(client.getInputStream(
                        client.getEntry("assets/minecraft/font/" + at[1] + ".json")), StandardCharsets.UTF_8)) {
            font = JsonParser.parseReader(reader).getAsJsonObject();
        }
        for (JsonElement element : font.getAsJsonArray("providers")) {
            JsonObject provider = element.getAsJsonObject();
            String type = provider.get("type").getAsString();
            if (type.equals("reference")) {
                String to = provider.get("id").getAsString();
                if (!to.endsWith("unifont")) {
                    load(client, repo, to, face);
                }
            } else if (type.equals("space")) {
                provider.getAsJsonObject("advances").entrySet().forEach(e -> face.advance.putIfAbsent(
                        e.getKey().codePointAt(0), e.getValue().getAsInt()));
            } else if (type.equals("bitmap")) {
                BufferedImage sheet = picture(client, repo, provider.get("file").getAsString());
                JsonArray chars = provider.getAsJsonArray("chars");
                int height = provider.has("height") ? provider.get("height").getAsInt() : 8;
                int ascent = provider.get("ascent").getAsInt();
                int cellH = sheet.getHeight() / chars.size();
                for (int row = 0; row < chars.size(); row++) {
                    int[] codes = chars.get(row).getAsString().codePoints().toArray();
                    int cellW = sheet.getWidth() / codes.length;
                    for (int col = 0; col < codes.length; col++) {
                        if (codes[col] == 0 || face.advance.containsKey(codes[col])) {
                            continue;
                        }
                        BufferedImage cell = sheet.getSubimage(col * cellW, row * cellH, cellW, cellH);
                        int wide = cellW;
                        while (wide > 0 && empty(cell, wide - 1)) {
                            wide--;
                        }
                        int w = Math.round(wide * (float) height / cellH);
                        if (wide > 0) {
                            BufferedImage glyph = new BufferedImage(w, height, BufferedImage.TYPE_INT_ARGB);
                            Graphics2D into = glyph.createGraphics();
                            into.drawImage(cell.getSubimage(0, 0, wide, cellH), 0, 0, w, height, null);
                            into.dispose();
                            face.glyphs.put(codes[col], glyph);
                        }
                        face.advance.put(codes[col], w + 1);
                        face.drop.put(codes[col], ascent - 7);
                    }
                }
            }
        }
    }

    private static boolean empty(BufferedImage cell, int x) {
        for (int y = 0; y < cell.getHeight(); y++) {
            if (cell.getRGB(x, y) >>> 24 != 0) {
                return false;
            }
        }
        return true;
    }

    @Override
    public void fill(int x0, int y0, int x1, int y1, int color) {
        g.setColor(new Color(color, true));
        g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    }

    /** The stepped corners of Theme.panel. */
    @Override
    public void panel(int x0, int y0, int x1, int y1, int edge, int fill, int n, int k) {
        for (int i = 0; i < n; i++) {
            int in = (n - i) * k;
            fill(x0 + in, y0 + i * k, x1 - in, y0 + (i + 1) * k, fill);
            fill(x0 + in, y1 - (i + 1) * k, x1 - in, y1 - i * k, fill);
        }
        fill(x0, y0 + n * k, x1, y1 - n * k, fill);
        int cut = n * k;
        fill(x0 + cut, y0, x1 - cut, y0 + 1, edge);
        fill(x0 + cut, y1 - 1, x1 - cut, y1, edge);
        fill(x0, y0 + cut, x0 + 1, y1 - cut, edge);
        fill(x1 - 1, y0 + cut, x1, y1 - cut, edge);
        for (int i = 0; i < n; i++) {
            int in = (n - i) * k, top = y0 + i * k, bottom = y1 - i * k;
            fill(x0 + in, top + (i == 0 ? 1 : 0), x0 + in + 1, top + k, edge);
            fill(x1 - in - 1, top + (i == 0 ? 1 : 0), x1 - in, top + k, edge);
            fill(x0 + in, bottom - k, x0 + in + 1, bottom - (i == 0 ? 1 : 0), edge);
            fill(x1 - in - 1, bottom - k, x1 - in, bottom - (i == 0 ? 1 : 0), edge);
            fill(x0 + in - k, top + k, x0 + in + 1, top + k + 1, edge);
            fill(x1 - in - 1, top + k, x1 - in + k, top + k + 1, edge);
            fill(x0 + in - k, bottom - k - 1, x0 + in + 1, bottom - k, edge);
            fill(x1 - in - 1, bottom - k - 1, x1 - in + k, bottom - k, edge);
        }
    }

    @Override
    public void banner(String house, int x, int y, int w, int h) {
        String cloth = house.equals("smugglers") ? "contrebande" : house;
        try {
            BufferedImage sheet = ImageIO.read(new File(banners, "maison_" + cloth + "_toile.png"));
            int k = sheet.getWidth() / 64 == 4 ? 1 : sheet.getWidth() / 256;
            g.drawImage(sheet, x, y, x + w, y + h, 3 * k, 3 * k, 80 * k, 161 * k, null);
        } catch (Exception e) {
            throw new IllegalStateException(cloth, e);
        }
    }

    private static boolean titled(String text) {
        return text.toUpperCase(Locale.ROOT).chars().allMatch(c -> TITLE.indexOf(c) >= 0);
    }

    @Override
    public void text(String text, int x, int y, int color, boolean titleFace) {
        int dark = (color & 0xFCFCFC) >> 2 | color & 0xFF000000;
        run(text, x + 1, y + 1, dark, titleFace);
        run(text, x, y, color, titleFace);
    }

    private void run(String text, int x, int y, int color, boolean titleFace) {
        boolean carved = titleFace && titled(text);
        Face face = carved ? title : plain;
        for (int code : (carved ? text.toUpperCase(Locale.ROOT) : text).codePoints().toArray()) {
            BufferedImage glyph = face.glyphs.get(code);
            if (glyph != null) {
                BufferedImage tinted = new BufferedImage(glyph.getWidth(), glyph.getHeight(), BufferedImage.TYPE_INT_ARGB);
                for (int i = 0; i < glyph.getWidth(); i++) {
                    for (int j = 0; j < glyph.getHeight(); j++) {
                        int p = glyph.getRGB(i, j), a = p >>> 24;
                        int r = (p >> 16 & 255) * (color >> 16 & 255) / 255, gr = (p >> 8 & 255) * (color >> 8 & 255) / 255;
                        int b = (p & 255) * (color & 255) / 255;
                        tinted.setRGB(i, j, a << 24 | r << 16 | gr << 8 | b);
                    }
                }
                g.drawImage(tinted, x, y - face.drop.get(code), null);
            } else if (!face.advance.containsKey(code)) {
                g.setColor(new Color(color, true));
                g.setFont(new Font(Font.DIALOG, Font.PLAIN, 8));
                g.drawString(Character.toString(code), x, y + 7);
            }
            x += face.advance.getOrDefault(code, 9);
        }
    }

    @Override
    public int width(String text, boolean titleFace) {
        boolean carved = titleFace && titled(text);
        Face face = carved ? title : plain;
        return (carved ? text.toUpperCase(Locale.ROOT) : text).codePoints()
                .map(code -> face.advance.getOrDefault(code, 9)).sum();
    }

    @Override
    public String tr(String key, Object... args) {
        if (!lang.has(key)) {
            throw new IllegalStateException("no text " + key);
        }
        return String.format(lang.get(key).getAsString(), args);
    }

    @Override
    public int color(String house) {
        return 0xFF000000 | COLORS.getOrDefault(house, 0xA8967C);
    }

    @Override
    public void clip(int x0, int y0, int x1, int y1) {
        g.setClip(x0, y0, x1 - x0, y1 - y0);
    }

    @Override
    public void unclip() {
        g.setClip(null);
    }

    public static void main(String[] args) throws Exception {
        File repo = new File(args[1]), out = new File(args[3]);
        out.mkdirs();
        try (JarFile client = new JarFile(args[2])) {
            for (JsonElement element : JsonParser.parseString(Files.readString(new File(args[0]).toPath())).getAsJsonArray()) {
                JsonObject job = element.getAsJsonObject();
                int w = job.get("w").getAsInt(), h = job.get("h").getAsInt();
                Render canvas = new Render(client, repo, job.get("lang").getAsString(), w, h, job.get("scale").getAsInt());
                WarMapView view = new WarMapView(job.get("data").toString());
                view.layout(canvas, w, h);
                if (job.has("select")) {
                    view.select(canvas, job.get("select").getAsString());
                }
                view.draw(canvas, -1, -1);
                ImageIO.write(canvas.image, "png", new File(out, job.get("name").getAsString() + ".png"));
            }
        }
        System.out.println(List.of(out.list()).size() + " images in " + out);
    }
}
