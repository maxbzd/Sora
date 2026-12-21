"""Real-time foreground playback probe. Run separately from the short UI tests."""
import argparse
import csv
import sys
import time
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--minutes', type=float, default=180)
parser.add_argument('--interval', type=float, default=30, help='Seconds between samples')
parser.add_argument('--url', default='http://localhost:3000/design/?mode=0')
args = parser.parse_args()
if args.minutes <= 0 or args.interval <= 0:
    parser.error('Duration and sampling interval must be positive')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--mute-audio'])
    page = browser.new_page(viewport={'width': 1366, 'height': 768})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(args.url)
    page.click('#play')
    page.wait_for_function('playing && !!unit && !loading')
    app = browser.new_browser_cdp_session()
    tab = page.context.new_cdp_session(page)
    tab.send('Performance.enable')

    def cpu_times():
        processes = app.send('SystemInfo.getProcessInfo')['processInfo']
        return {p['id']: (p['type'], p['cpuTime']) for p in processes}

    # CDP reports process CPU seconds. GPU process CPU is not hardware GPU load.
    writer = csv.writer(sys.stdout)
    writer.writerow(['wall_s', 'audio_s', 'cpu_cores', 'gpu_process_cpu_cores',
                     'js_heap_mib', 'dom_nodes', 'sources', 'cached_clips'])
    prev = cpu_times()
    start = last = time.monotonic()
    audio = page.evaluate('ctx.currentTime')
    while last < start + args.minutes * 60:
        page.wait_for_timeout(min(args.interval, start + args.minutes * 60 - last) * 1000)
        data = page.evaluate('''() => [ctx.currentTime, ctx.state, playing,
            unit?.sources.length, cache.size]''')
        now = time.monotonic()
        current = cpu_times()
        delta = [(kind, (t - prev[pid][1]) / (now - last))
                 for pid, (kind, t) in current.items() if pid in prev]
        metrics = {m['name']: m['value'] for m in tab.send('Performance.getMetrics')['metrics']}
        writer.writerow([round(now-start, 2), round(data[0], 2),
                         round(sum(c for _, c in delta), 3),
                         round(sum(c for kind, c in delta if kind == 'GPU'), 3),
                         round(metrics['JSHeapUsedSize']/2**20, 2), metrics['Nodes'], *data[3:]])
        sys.stdout.flush()
        assert not errors, errors
        assert data[1] == 'running' and data[2] and data[3], data
        assert now - last < 1 or data[0] > audio, 'Audio clock stopped'
        last, audio, prev = now, data[0], current
    browser.close()
