// Several thumpers, several worms (mods-src/dune-worms/.../block/thumper/ThumperChorus.java): node tools/test_thumper_chorus.js
const fs = require('fs'), path = require('path'), os = require('os')
const assert = require('assert'), { execFileSync } = require('child_process')
const root = path.join(__dirname, '..')
const src = 'mods-src/dune-worms/src/main/java/fr/dune/worms/'

const CHECK = `
import fr.dune.worms.block.thumper.ThumperChorus;
import java.util.*;
public class ChorusCheck {
    static void is(boolean ok, String what) { if (!ok) throw new AssertionError(what); }
    static List<double[]> at(double... v) {
        List<double[]> l = new ArrayList<>();
        for (int i = 0; i < v.length; i += 2) l.add(new double[]{v[i], v[i + 1]});
        return l;
    }
    public static void main(String[] args) {
        is(ThumperChorus.SPACING <= 120, "two thumpers can both tick at 8 chunks of simulation");
        is(ThumperChorus.sites(0, 0, at()) == 1, "alone");
        is(ThumperChorus.sites(0, 0, at(0, 0, 3, 4, 50, 0)) == 1, "a cluster is one place");
        is(ThumperChorus.sites(0, 0, at(0, 0, 100, 0)) == 2, "two places");
        is(ThumperChorus.sites(0, 0, at(100, 0, 102, 0, 0, 120)) == 3, "three places, a pair counted once");
        is(ThumperChorus.sites(0, 0, at(500, 0)) == 1, "too far to be the same call");
        is(ThumperChorus.served(0, 0, at(10, 10)), "a worm comes here");
        is(!ThumperChorus.served(0, 0, at(100, 0)) && !ThumperChorus.served(0, 0, at()), "none comes here");
        is(ThumperChorus.mayCall(0, 1, 9, true, 3, 5), "no worm around: as before");
        is(!ThumperChorus.mayCall(1, 1, 1, false, 3, 5), "one place, one worm");
        is(ThumperChorus.mayCall(1, 2, 1, false, 3, 5), "a second place brings a second worm");
        is(!ThumperChorus.mayCall(2, 2, 2, false, 3, 5), "no more worms than places");
        is(ThumperChorus.mayCall(2, 3, 2, false, 3, 5), "a third");
        is(!ThumperChorus.mayCall(3, 6, 3, false, 3, 5), "the cap around");
        is(!ThumperChorus.mayCall(1, 3, 5, false, 3, 5), "the cap of the dimension");
        is(!ThumperChorus.mayCall(1, 2, 1, true, 3, 5), "a worm already comes here");
        is(!ThumperChorus.mayCall(1, 4, 1, false, 1, 5), "cap 1: a single worm");
        is(ThumperChorus.sizeFloor(0) == 0 && ThumperChorus.sizeFloor(1) == 1 && ThumperChorus.sizeFloor(2) == 2
                && ThumperChorus.sizeFloor(4) == 2, "bigger, never past large");
    }
}`
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chorus-'))
const jdk = process.env.JAVA_HOME || 'D:/Dev/jdk/jdk-21.0.13.1+2'
fs.writeFileSync(path.join(tmp, 'ChorusCheck.java'), CHECK)
execFileSync(path.join(jdk, 'bin/javac'), ['-d', tmp, path.join(root, src, 'block/thumper/ThumperChorus.java'), path.join(tmp, 'ChorusCheck.java')])
execFileSync(path.join(jdk, 'bin/java'), ['-cp', tmp, 'ChorusCheck'], { stdio: 'pipe' })
fs.rmSync(tmp, { recursive: true, force: true })

// ---------- the thumper uses them ----------
const thumper = fs.readFileSync(path.join(root, src, 'block/ThumperBlockEntity.java'), 'utf8').replace(/\r/g, '')
assert.ok(/if \(around > 0 && !chorus\(\(ServerLevel\)level, blockPos, around\)\) \{\n\s*e\.wormSign = 0;/.test(thumper), 'a worm around silences a thumper that may not call')
assert.ok(/ThumperChorus\.mayCall\(around, ThumperChorus\.sites\(x, z, beating\), worms\.size\(\),\s*ThumperChorus\.served\(x, z, targets\), ServerConfigs\.THUMPER_WORMS\.get\(\), ServerConfigs\.THUMPER_WORMS_LEVEL\.get\(\)\)/.test(thumper))
assert.ok(/if \(worm != null && around > 0\) answer\(/.test(thumper), 'the further worm is bigger and announced')
assert.ok(/worm\.setWormSize\(floor\)/.test(thumper), 'the further worm is made bigger')
const config = fs.readFileSync(path.join(root, src, 'config/ServerConfigs.java'), 'utf8')
assert.ok(config.includes('defineInRange("thumper_worms", 3, 1, 5)') && config.includes('defineInRange("thumper_worms_dimension", 5, 1, 12)'), 'the two caps')
console.log('thumper chorus: ok')
