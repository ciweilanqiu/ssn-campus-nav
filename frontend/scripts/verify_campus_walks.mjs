// The campus walk, done at a desk: a simulated person walks to every place in
// the real app with drifting GPS and voice on, then does what people really do.
// It proves the app follows the map. Only a visit can prove the map is right.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { every, LAT, LNG, metres, noise, runWalks } from './fixtures/phoneWalk.mjs'
import { displayLocationName } from '../src/constants.js'

const places = JSON.parse(readFileSync(new URL('../public/data/locations.json', import.meta.url)))
const graph = JSON.parse(readFileSync(new URL('../public/data/graph.json', import.meta.url)))
const spot = place => [place.lat, place.lng]
const byId = id => places.find(place => place.id === id)
const jobs = []

const lengthOf = path => path.slice(1).reduce((sum, point, i) => sum + metres(spot(path[i]), spot(point)), 0)
/** The point this many metres along a path. */
const along = (path, wanted) => {
  let left = Math.max(0, wanted)
  for (let i = 1; i < path.length; i++) {
    const a = spot(path[i - 1]), b = spot(path[i]), size = metres(a, b)
    if (left <= size && size > 0) return a.map((value, axis) => value + (b[axis] - value) * left / size)
    left -= size
  }
  return spot(path.at(-1))
}
/** How far the walker turns at a distance along the path; right is positive. */
const turnAt = (path, distance, reach) => {
  const [a, b, c] = [-reach, 0, reach].map(offset => along(path, distance + offset))
  const heading = (p, q) => Math.atan2((q[1] - p[1]) * LNG, (q[0] - p[0]) * LAT) * 180 / Math.PI
  return ((heading(b, c) - heading(a, b)) % 360 + 540) % 360 - 180
}
const spoken = page => page.evaluate(() => window.__spoken.splice(0))
const remaining = async page => {
  const text = await page.locator('div:has(> .nav-dist-label:text-is("remaining")) > .nav-dist-big').first().innerText()
  return parseFloat(text) * (/km/.test(text) ? 1000 : 1)
}

// 1. Walk to every place, listening to each spoken direction.
const STEP = 7
for (const [i, place] of places.entries()) {
  // Start from a different place each time, at least 150 m away.
  let start = i
  do start = (start + 7) % places.length; while (metres(spot(places[start]), spot(place)) < 150)
  const from = places[start], name = displayLocationName(place)
  jobs.push([`Walk ${from.id} to ${place.id}`, { from: spot(from), to: name, voice: true }, async ({ page, at, arrived, offRoute, view }) => {
    assert.ok((await page.locator('.nav-dest-badge').innerText()).includes(name), 'Navigating to a different place')
    const { path } = await view(), points = every(path, STEP), shake = noise(1000 + i * 97, 7), total = lengthOf(path)
    const heard = []
    let least = Infinity
    const listen = async walked => { for (const text of await spoken(page)) heard.push({ text, walked }) }
    let done = false, walked = 0
    for (const [n, point] of points.entries()) {
      await at(shake(point), 10, 4000)
      walked += metres(n ? points[n - 1] : spot(path[0]), point)
      await listen(walked)
      assert.equal(await offRoute(), 0, `Called off route after ${Math.round(walked)} m`)
      if (await arrived()) { done = true; break }
      const left = await remaining(page)
      assert.ok(left <= least + 25, `Distance left jumped from ${least} to ${left} m`)
      least = Math.min(least, left)
    }
    assert.ok(done, 'Reached the place but never said so')
    assert.ok(total - walked < 60, `Arrived ${Math.round(total - walked)} m early`)
    assert.equal(heard.filter(({ text }) => /You have arrived/.test(text)).length, 1, 'Arrival must be spoken once')
    // "Turn left" must be followed by a left bend, within the distance it gave.
    for (const { text, walked: here } of heard) {
      const side = /\b(left|right)\b/i.exec(text)?.[1].toLowerCase()
      if (!side) continue
      const ahead = Number(/(\d+) meters/.exec(text)?.[1] || 0), bends = []
      for (let d = here + ahead - 25; d <= here + ahead + 25; d += 2) for (const reach of [4, 10]) bends.push(turnAt(path, d, reach))
      const best = side === 'right' ? Math.max(...bends) : -Math.min(...bends)
      assert.ok(best > 15, `Said "${text}" after ${Math.round(here)} m of ${Math.round(total)}, but the path does not bend ${side} there`)
    }
  }])
}

// 2. What people and phones really do on the way.
const toLibrary = { from: spot(byId('main-gate')), to: displayLocationName(byId('central-library')) }
const finish = async ({ at, arrived, view }, message) => {
  for (const point of every((await view()).path, 5)) { await at(point); if (await arrived()) return }
  assert.fail(message)
}
const beside = ([lat, lng], north, east = 0) => [lat + north / LAT, lng + east / LNG]

jobs.push(['GPS jumps 90 m near a tall building, twice', toLibrary, async kit => {
  const { at, offRoute, arrived, view } = kit, first = (await view()).path, points = every(first, 5)
  for (const [i, point] of points.entries()) {
    const wild = [20, 21, 45].includes(i)
    await at(wild ? beside(point, 90) : point)
    assert.equal(await offRoute(), 0, 'A short jump was taken for a wrong turn')
    if (await arrived()) return assert.ok(metres(point, points.at(-1)) < 60, 'Arrived early')
  }
  assert.fail('No arrival')
}])
jobs.push(['Standing still for five minutes', toLibrary, async kit => {
  const { page, at, offRoute, view } = kit, points = every((await view()).path, 5), shake = noise(77, 10)
  for (const point of points.slice(0, 20)) await at(point)
  const before = await remaining(page)
  for (let i = 0; i < 60; i++) {
    await at(shake(points[19]), 15, 5000)
    assert.equal(await offRoute(), 0, 'Standing still was called off route')
  }
  assert.ok(Math.abs(await remaining(page) - before) < 45, `Distance left drifted from ${before} to ${await remaining(page)} m`)
  for (const point of points.slice(20)) { await at(point); if (await kit.arrived()) return }
  assert.fail('No arrival after the stop')
}])
jobs.push(['Phone locked in a pocket for 100 m', toLibrary, async kit => {
  const { page, at, arrived, offRoute, view } = kit, points = every((await view()).path, 5)
  const visible = state => page.evaluate(value => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value })
    Object.defineProperty(document, 'hidden', { configurable: true, value: value === 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)
  for (const point of points.slice(0, 15)) await at(point)
  await visible('hidden')
  await page.clock.runFor(75000)
  await visible('visible')
  for (const point of points.slice(35)) {
    await at(point)
    assert.equal(await offRoute(), 0, 'Unlocking further along the route was called off route')
    if (await arrived()) return
  }
  assert.fail('No arrival after unlocking')
}])
jobs.push(['Weak GPS (70 m) the whole way', toLibrary, async kit => {
  const { at, arrived, offRoute, view } = kit, points = every((await view()).path, 5), shake = noise(5, 22)
  for (const point of points) {
    await at(shake(point), 70)
    assert.equal(await offRoute(), 0, 'Weak GPS was called off route')
    if (await arrived()) return assert.ok(metres(point, points.at(-1)) < 90, `Arrived ${Math.round(metres(point, points.at(-1)))} m early`)
  }
  await at(points.at(-1), 70); await at(points.at(-1), 70)
  assert.ok(await arrived(), 'No arrival with weak GPS')
}])
jobs.push(['Cutting across a lawn and coming back', toLibrary, async kit => {
  const { at, view } = kit, points = every((await view()).path, 5)
  for (const point of points.slice(0, 20)) await at(point)
  for (const side of [15, 30, 45, 60, 60, 45, 30, 15]) await at(beside(points[20], side))
  await finish(kit, 'No arrival after leaving the path and returning')
}])

// 3. A real wrong turn at a junction on the way, then follow the new route.
const nodes = new Map(graph.nodes.map(node => [node.id, node]))
for (const id of ['cse-block', 'main-canteen', 'medical-center', 'boys-hostel-office', 'ssn-cricket-ground', 'snu-academic']) {
  jobs.push([`Wrong turn on the way to ${id}`, { from: spot(byId('main-gate')), to: displayLocationName(byId(id)), voice: true }, async kit => {
    const { page, at, offRoute, view } = kit, { path } = await view()
    const clear = point => Math.min(...every(path, 3).map(step => metres(step, point)))
    // The first side path that really leaves the route, 60 m or more from both ends.
    let wrong, junction
    for (const [i, point] of path.entries()) {
      if (metres(spot(point), spot(path[0])) < 60 || metres(spot(point), spot(path.at(-1))) < 60) continue
      for (const edge of graph.edges) {
        const line = [edge.path, [...edge.path].reverse()].find(side => metres(spot(side[0]), spot(point)) < 2)
        if (line && nodes.has(edge.from) && clear(spot(line.at(-1))) > 40) { wrong = line; junction = i; break }
      }
      if (wrong) break
    }
    assert.ok(wrong, 'Found no side path to try')
    for (const point of every(path.slice(0, junction + 1), 5)) await at(point)
    const astray = every(wrong, 5)
    assert.equal(await offRoute(), 0, 'Rerouted before the wrong turn')
    await spoken(page)
    let banner = 0
    for (const point of [...astray, ...Array(3).fill(astray.at(-1))]) {
      await at(point)
      banner += await page.getByText('Route updated. Follow the new path.').count()
    }
    assert.ok(banner, 'The walker was never shown that the route changed')
    assert.ok((await spoken(page)).some(text => /Route updated/.test(text)), 'The walker was never told that the route changed')
    const next = (await view()).path
    assert.notDeepEqual(next, path, 'The route never changed')
    assert.ok(metres(spot(next[0]), astray.at(-1)) < 60, 'The new route does not start near the walker')
    await finish(kit, 'The new route never reached the place')
  }])
}

await runWalks(jobs, 6)
console.log(`PASS: simulated walks to all ${places.length} places with checked voice directions, plus GPS jumps, a long stop, a locked phone, weak GPS, a shortcut and six wrong turns.`)
