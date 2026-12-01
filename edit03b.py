def sub(s, a, b):
    assert s.count(a) == 1, a[:60]
    return s.replace(a, b)
p='src/app.ts'; s=open(p,encoding='utf8').read()
i=s.index("/**\n * JPEG or PNG, by their first and last bytes"); j=s.index("/**\n * How a game is scored")
old="""/** JPEG or PNG, by their first bytes (never trust a declared type). */
function imageType(buf: Buffer): 'image/jpeg' | 'image/png' | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  return null;
}

"""
s=s[:i]+old+s[j:]
open(p,'w',encoding='utf8',newline='\n').write(s)
p='test/api.test.ts'; s=open(p,encoding='utf8').read()
s=sub(s,"""    const home = await call('POST', '/me/home', up.body.token, { courtId: COURT.id, district: 'maxvorstadt' });""",
"""    // The app registers the court first; an id the server has never seen is refused.
    assert.equal((await call('POST', '/me/home', up.body.token, { courtId: 'no-such-court', district: 'maxvorstadt' })).status, 404);
    await call('POST', '/courts', up.body.token, COURT);
    const home = await call('POST', '/me/home', up.body.token, { courtId: COURT.id, district: 'maxvorstadt' });""")
s=sub(s,"""    assert.equal(res.headers.get('content-type'), 'image/jpeg');
""","""    assert.equal(res.headers.get('content-type'), 'image/jpeg');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
""")
open(p,'w',encoding='utf8',newline='\n').write(s)
