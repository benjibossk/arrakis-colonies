#!/usr/bin/env python3
"""Sum up one or several play logs (docs/PLAY_LOG.md) in one page.

Usage:  python tools/read_play_log.py <file or logs/arrakis folder> [...]
        python tools/read_play_log.py --last 3 <folder>    only the newest three sessions
"""
import argparse
import collections
import pathlib
import re
import sys

PROBLEM = re.compile(r'^(\d+)x (ERROR|WARN) \[([^\]]*)\] (.*)$')
EVENT = re.compile(r'^\d\d:\d\d:\d\d  (.*)$')
# the events worth counting, in the order they are shown
COUNTED = [('joins', r'joined \('), ('deaths', r'\bdied: '), ('travels', r'\btravelled '), ('operations started', r' started (?:or found|\(replaces )'),
           ('closed without a final state', r'closed without a final state'), ('quests', r'quest completed'),
           ('lots opened', r'lot opened'), ('slow server', r'SERVER SLOW'), ('server stalls', r'did not tick'),
           ('possibly stuck', r'possibly stuck')]


def parse(path):
    log = {'name': path.name, 'status': '?', 'started': '?', 'last': 'none', 'notes': [], 'head': {},
           'problems': [], 'events': [], 'scripts': []}
    section = ''
    for line in path.read_text(encoding='utf-8', errors='replace').splitlines():
        title = re.match(r'^== (.*) ==$', line)
        if title:
            section = title.group(1)
        elif not section:
            if line.startswith('Status: '):
                log['status'] = line[8:]
            elif line.startswith('Started: '):
                log['started'] = line[9:]
            elif line.startswith('Last event: '):
                log['last'] = line[12:]
            elif line and not line.startswith('ARRAKIS'):
                log['notes'].append(line)
        elif section == 'Game':
            key, _, value = line.partition(': ')
            if value:
                log['head'][key] = value
        elif section.startswith('KubeJS scripts'):
            if re.search(r': [1-9]\d* error lines', line):
                log['scripts'].append(line)
        elif section.startswith(('Problems of the pack', 'Errors of the game')):
            found = PROBLEM.match(line)
            if found:
                count, level, source, text = found.groups()
                log['problems'].append({'count': int(count), 'level': level, 'source': source, 'text': text,
                                        'ours': section.startswith('Problems'), 'cause': ''})
            elif line.startswith('    | ') and log['problems'] and not log['problems'][-1]['cause']:
                log['problems'][-1]['cause'] = line[6:]
        elif section == 'Timeline':
            found = EVENT.match(line)
            if found:
                log['events'].append(line)
    return log


def files(paths, last):
    out = []
    for p in map(pathlib.Path, paths):
        if p.is_dir():
            out += sorted(p.glob('session-*.log'), key=lambda f: f.name)
        elif p.is_file():
            out.append(p)
        else:
            sys.exit('not found: %s' % p)
    return out[-last:] if last else out


def cut(text, width=150):
    return text if len(text) <= width else text[:width - 3] + '...'


def summary(logs):
    out = ['%d session(s)' % len(logs)]
    for log in logs[-12:]:
        head = log['head']
        out.append('%s  %s | pack %s | %s | %s' % (log['name'], log['status'].split(' (')[0], head.get('Pack', '?'),
                                                    head.get('Playing', head.get('Side', '?')),
                                                    log['started'].split('duration: ')[-1]))
    merged = collections.OrderedDict()
    for log in logs:
        for p in log['problems']:
            key = (p['ours'], p['level'], p['source'], re.sub(r'\d+', '#', p['text']))
            seen = merged.setdefault(key, dict(p, count=0, sessions=0))
            seen['count'] += p['count']
            seen['sessions'] += 1
    for ours, title, most in ((True, 'Problems of the pack', 12), (False, 'Other errors', 5)):
        found = sorted((p for p in merged.values() if p['ours'] == ours), key=lambda p: (-p['sessions'], -p['count']))
        out += ['', '%s: %d kind(s)' % (title, len(found))]
        for p in found[:most]:
            out.append(cut('  %dx in %d session(s)  %s [%s] %s' % (p['count'], p['sessions'], p['level'], p['source'], p['text'])))
            if ours and p['cause']:
                out.append(cut('      ' + p['cause']))
    scripts = sorted({line for log in logs for line in log['scripts']})
    if scripts:
        out += ['', 'Script errors at the start:'] + ['  ' + s for s in scripts[:6]]
    events = [e for log in logs for e in log['events']]
    counts = ['%s %d' % (name, n) for name, pattern in COUNTED for n in [sum(1 for e in events if re.search(pattern, e))] if n]
    out += ['', 'Events: ' + (', '.join(counts) or 'none')]
    if logs:
        end = logs[-1]
        out += ['', 'Newest session, %s: %s' % (end['name'], end['status'])] + [cut('  ' + n) for n in end['notes'][:10]]
        out += ['  last events:'] + [cut('    ' + e) for e in end['events'][-10:]]
    return '\n'.join(out)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('paths', nargs='+')
    parser.add_argument('--last', type=int, default=0)
    args = parser.parse_args()
    found = files(args.paths, args.last)
    if not found:
        sys.exit('no play log there')
    sys.stdout.reconfigure(encoding='utf-8')
    print(summary([parse(f) for f in found]))


if __name__ == '__main__':
    main()
