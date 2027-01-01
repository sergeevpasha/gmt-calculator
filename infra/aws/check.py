"""Check the public calculator, or pass a CloudFront domain to test before switching DNS."""
import concurrent.futures
import json
import pathlib
import re
import subprocess
import sys
import urllib.parse as url
import xml.etree.ElementTree as xml

target = sys.argv[1] if len(sys.argv) > 1 else ''
if target:
    assert re.fullmatch(r'd[a-z0-9]+\.cloudfront\.net', target)
base = 'https://gmt.guru'
root = pathlib.Path('public')
baseline = pathlib.Path('baseline')


def get(path, code=200, www=False):
    host = 'www.gmt.guru' if www else 'gmt.guru'
    args = ['curl', '-sS', '--connect-timeout', '8', '--max-time', '40',
            '--retry', '1', '-w', '\\n%{http_code} %{redirect_url}']
    if target:
        args.extend(['--connect-to', host + ':443:' + target + ':443'])
    args.append('https://' + host + path)
    data, status = subprocess.check_output(args).rsplit(b'\n', 1)
    status, redirect = status.decode().split(' ', 1)
    assert int(status) == code, (path, status, data[:65])
    return redirect if www else data


def links(data):
    return [v.text for v in xml.fromstring(data).findall('{*}url/{*}loc')]


def page(address):
    assert address.startswith(base + '/')
    path = address[len(base):]
    data = get(path).decode()
    assert '<h1' in data and '<title>' in data and 'id="__nuxt"' in data, path
    assert 'rel="canonical" href="' + address + '"' in data, path
    assert '/_vercel/' not in data, path
    return path


def asset(file):
    path = '/' + file.relative_to(root).as_posix()
    assert get(path) == file.read_bytes(), path
    return path


def check():
    series = json.loads(get('/api/market/history'))['points']
    prices = json.loads(get('/api/market/prices'))
    live = json.loads(get('/api/market'))
    sales = json.loads(get('/api/marketplace/sales'))
    assert live['source'] == 'live' and live['miners'] and live['aiMiners']
    assert prices['source'] == 'daily' and prices['history'] and series
    assert sales['readAt'] and sales['latest']
    urls = links(get('/sitemap.xml'))
    assert len(urls) >= 92 and len(set(urls)) == len(urls)
    if baseline.is_dir():
        assert urls == links((baseline / 'sitemap.xml').read_bytes())
        assert series == json.loads((baseline / 'history.json').read_bytes())['points']
        assert prices == json.loads((baseline / 'prices.json').read_bytes())
    print(f'Live data, {len(series)} payouts, {len(prices["history"])} price dates, {len(sales["latest"])} sales', flush=True)
    params = {'power': '48', 'efficiency': '15', 'discount': '10'}
    path = '/?' + url.urlencode(params)
    redirect = url.urlsplit(get(path, 308, True))
    assert redirect.scheme == 'https' and redirect.netloc == 'gmt.guru' and redirect.path == '/'
    assert dict(url.parse_qsl(redirect.query)) == params
    html = get(path).decode()
    for key, value in params.items():
        assert f'value="{value}" id="nft-{key}"' in html, key
    get('/api/cron/refresh-market', 404)
    get('/unknown-calculator-test', 404)
    print('Shared calculator inputs, redirect, missing page and private refresh verified', flush=True)
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        print('Rendered canonical pages', len(list(pool.map(page, urls))), flush=True)
        if root.is_dir():
            files = [file for file in root.rglob('*') if file.is_file() and file.name != '.DS_Store']
            print('Identical public assets', len(list(pool.map(asset, files))), flush=True)


if __name__ == '__main__':
    check()
