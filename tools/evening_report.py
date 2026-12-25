#!/usr/bin/env python3
"""Time of each quest, read from the FTB Quests progress of a world (issues #147 and #148).

Usage: python tools/evening_report.py <world folder> [--csv]

FTB Quests writes one file per team in <world>/ftbquests, with the moment each quest was opened and finished.
The report lists the finished quests in order, with the clock time since the team opened its first quest,
the time since the quest was opened and the pause since the previous one. It only reads.
Times are real time: a night between two sessions counts, so run it the same evening or read the pauses.
"""
import glob, os, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import snbt

BOOK = os.path.join(ROOT, 'server', 'config', 'ftbquests', 'quests')


def book():
    """quest id -> (chapter file, place in the chapter), title by id."""
    where = {}
    for path in glob.glob(os.path.join(BOOK, 'chapters', '*.snbt')):
        chapter = snbt.load(path)
        for n, quest in enumerate(chapter['quests'], 1):
            where[quest['id']] = (chapter['filename'], n)
    lang = snbt.load(os.path.join(BOOK, 'lang', 'en_us.snbt'))
    titles = {key.split('.')[1]: value for key, value in lang.items() if key.endswith('.title')}
    return where, titles


def clock(ms):
    minutes, seconds = divmod(int(ms // 1000), 60)
    hours, minutes = divmod(minutes, 60)
    return '%d:%02d:%02d' % (hours, minutes, seconds)


def rows(team, where, titles):
    """Finished quests of one team: (code, title, since the beginning, since opened, pause), oldest first."""
    started, done = team.get('started', {}), team.get('completed', {})
    quests = sorted((done[q], q) for q in done if q in where)
    if not quests:
        return []
    first = min([started[q] for q in started if q in where] or [quests[0][0]])
    out, last = [], first
    for end, q in quests:
        chapter, n = where[q]
        out.append(('%s.%d' % (chapter, n), titles.get(q, ''), end - first,
                    max(0, end - started.get(q, end)), max(0, end - last)))
        last = end
    return out


def main(argv):
    csv = '--csv' in argv
    args = [a for a in argv if not a.startswith('--')]
    if len(args) != 1 or not os.path.isdir(os.path.join(args[0], 'ftbquests')):
        sys.exit(__doc__)
    where, titles = book()
    if csv:
        print('team;quest;title;since_start;since_opened;pause')
    for path in sorted(glob.glob(os.path.join(args[0], 'ftbquests', '*.snbt'))):
        team = snbt.load(path)
        found = rows(team, where, titles)
        if not found:
            continue
        name = team.get('name', os.path.basename(path)).split('#')[0]
        if not csv:
            day = time.strftime('%Y-%m-%d', time.localtime(min(team['completed'].values()) / 1000))
            print('\n== %s: %d quests finished, first on %s' % (name, len(found), day))
            print('%-18s %-42s %9s %9s %9s' % ('quest', 'title', 'at', 'open for', 'pause'))
        for code, title, at, lasted, pause in found:
            if csv:
                print(';'.join([name, code, title.replace(';', ','), clock(at), clock(lasted), clock(pause)]))
            else:
                print('%-18s %-42.42s %9s %9s %9s' % (code, title, clock(at), clock(lasted), clock(pause)))


if __name__ == '__main__':
    main(sys.argv[1:])
