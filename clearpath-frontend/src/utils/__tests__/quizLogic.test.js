/**
 * Regression suite for the quiz state logic.
 *
 * Everything here runs the REAL utils against a stubbed localStorage —
 * no browser, no network (fetch is stubbed where needed). If a future
 * change breaks a rule the product depends on (drill graduation, daily
 * medals, badge settling, rolling readiness windows, day resets), one of
 * these tests goes red within seconds instead of a user finding it.
 *
 * Run: npm test
 */

import { describe, test, expect, beforeEach, vi, afterEach } from 'vitest'
import { recordAttempt, getQStats } from '../quizStats'
import { getDrillSet, getDrillCount, DRILL_CAP } from '../drillSet'
import { appendAttempt, getAttemptLog } from '../attemptLog'
import { getReadiness, readinessLine, getTopicCoverage, getWeakSpots, READINESS_WINDOW } from '../readiness'
import {
  getDailySession, markDailyDone, getDailyBadge, dailyTagline,
  totalAnswered, composeDailyQueue, getDailyQueue, DAILY_GROUP_SIZE,
} from '../dailySession'

// Question factory — shape matches what the API serves / snapQ stores
let nextId = 1
function q(over = {}) {
  const id = over.id ?? nextId++
  return {
    id,
    question: `Question ${id}?`,
    type: 'road_rule',
    imageUrl: null,
    correctOption: 'a',
    optionA: 'right', optionB: 'wrong1', optionC: 'wrong2', optionD: 'wrong3',
    handbookChapter: 'Test Chapter',
    plainExplanation: 'because',
    topicTag: 'speed_limits',
    officialRule: null, mtoQuote: 'quote', mtoPage: 1,
    ...over,
  }
}

beforeEach(() => {
  localStorage.clear()
  nextId = 1
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// ── quizStats: the silent tracker everything else reads ──────────────────

describe('quizStats.recordAttempt', () => {
  test('counts attempts and wrongs', () => {
    const a = q()
    recordAttempt(a, true)
    recordAttempt(a, false)
    recordAttempt(a, false)
    const s = getQStats()[a.id]
    expect(s.attempts).toBe(3)
    expect(s.wrong).toBe(1)
  })

  test('correctStreak builds on correct and resets on wrong', () => {
    const a = q()
    recordAttempt(a, false)
    recordAttempt(a, false)
    expect(getQStats()[a.id].correctStreak).toBe(2)
    recordAttempt(a, true)
    expect(getQStats()[a.id].correctStreak).toBe(0)
  })
})

// ── drillSet: "Worth a second look" membership rules ──────────────────────

describe('drillSet graduation', () => {
  test('a wrong answer enters the set; 2 correct in a row graduates it out', () => {
    const a = q()
    recordAttempt(a, true)                       // wrong once → in
    expect(getDrillSet().map(x => x.id)).toContain(a.id)
    recordAttempt(a, false)                      // 1 correct → still in
    expect(getDrillSet().map(x => x.id)).toContain(a.id)
    recordAttempt(a, false)                      // 2nd consecutive correct → out
    expect(getDrillSet().map(x => x.id)).not.toContain(a.id)
  })

  test('a new wrong answer re-enters a graduated question', () => {
    const a = q()
    recordAttempt(a, true)
    recordAttempt(a, false)
    recordAttempt(a, false)
    recordAttempt(a, true)
    expect(getDrillSet().map(x => x.id)).toContain(a.id)
  })

  test('never exceeds the cap of 13 even with 20 wrong questions', () => {
    for (let i = 0; i < 20; i++) recordAttempt(q(), true)
    expect(getDrillCount()).toBe(DRILL_CAP)
  })

  test('easiest wins lead: one-correct-away first, then fewest wrongs, signs before scenarios', () => {
    const hard = q({ id: 101 })                  // wrong 3×
    recordAttempt(hard, true); recordAttempt(hard, true); recordAttempt(hard, true)
    const almost = q({ id: 102 })                // wrong once, then 1 correct (needs 1 more)
    recordAttempt(almost, true); recordAttempt(almost, false)
    const signOnce = q({ id: 103, type: 'road_sign' })   // wrong once
    recordAttempt(signOnce, true)
    const scenarioOnce = q({ id: 104, type: 'scenario' }) // wrong once
    recordAttempt(scenarioOnce, true)

    const order = getDrillSet().map(x => x.id)
    expect(order[0]).toBe(102)                   // closest to clearing
    expect(order.indexOf(103)).toBeLessThan(order.indexOf(104)) // sign before scenario
    expect(order[order.length - 1]).toBe(101)    // hard knot sinks to the bottom
  })
})

// ── attemptLog: the rolling record feeding readiness ──────────────────────

describe('attemptLog', () => {
  test('caps at 500 entries FIFO', () => {
    for (let i = 0; i < 510; i++) appendAttempt(q(), true)
    const log = getAttemptLog()
    expect(log.length).toBe(500)
    expect(log[0].qid).toBe(11)                  // first 10 evicted
  })

  test('maps every non-sign type to other', () => {
    appendAttempt(q({ type: 'road_sign' }), true)
    appendAttempt(q({ type: 'scenario' }), true)
    appendAttempt(q({ type: 'road_rule' }), true)
    expect(getAttemptLog().map(a => a.type)).toEqual(['road_sign', 'other', 'other'])
  })
})

// ── readiness: rolling 40-attempt windows per section ──────────────────────

describe('readiness', () => {
  test('warming below 40 attempts, estimate at 40', () => {
    for (let i = 0; i < 39; i++) appendAttempt(q({ type: 'road_sign' }), true)
    expect(getReadiness().signs.status).toBe('warming')
    appendAttempt(q({ type: 'road_sign' }), true)
    expect(getReadiness().signs.status).toBe('estimate')
  })

  test('only the LAST 40 attempts of a section count', () => {
    // 10 wrong first, then 40 correct — old failures must roll out of the window
    for (let i = 0; i < 10; i++) appendAttempt(q({ type: 'road_sign' }), false)
    for (let i = 0; i < 40; i++) appendAttempt(q({ type: 'road_sign' }), true)
    expect(getReadiness().signs.accuracy).toBe(100)
  })

  test('sections are independent', () => {
    for (let i = 0; i < READINESS_WINDOW; i++) appendAttempt(q({ type: 'road_sign' }), true)
    const r = getReadiness()
    expect(r.signs.status).toBe('estimate')
    expect(r.rules.status).toBe('warming')
    expect(r.rules.answered).toBe(0)
  })

  test('encouragement tiers switch at 40 / 55 / 70 / 80', () => {
    expect(readinessLine('Rules', 39)).toContain('everyone starts somewhere')
    expect(readinessLine('Rules', 40)).toContain('right road')
    expect(readinessLine('Rules', 55)).toContain('points from the pass line')
    expect(readinessLine('Rules', 70)).toContain('hear you breathing')
    expect(readinessLine('Rules', 80)).toContain('examiner should be nervous')
  })

  test('topic coverage counts a topic once 3 of its questions were met', () => {
    recordAttempt(q({ topicTag: 'speed_limits' }), false)
    recordAttempt(q({ topicTag: 'speed_limits' }), false)
    expect(getTopicCoverage().covered).toBe(0)
    recordAttempt(q({ topicTag: 'speed_limits' }), false)
    expect(getTopicCoverage().covered).toBe(1)
  })

  test('weak spots need at least 2 total wrongs in a chapter', () => {
    recordAttempt(q({ handbookChapter: 'A' }), true)        // 1 wrong — not enough
    recordAttempt(q({ handbookChapter: 'B' }), true)
    recordAttempt(q({ handbookChapter: 'B' }), true)         // 2 wrongs — qualifies
    const spots = getWeakSpots()
    expect(spots.map(s => s.chapter)).toEqual(['B'])
  })
})

// ── dailySession: day resets, best-of-day, badge settling ─────────────────

describe('dailySession', () => {
  test('session resets when the local date changes', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-11T20:00:00'))
    markDailyDone('signs', 6, 7)
    expect(getDailySession().signs.done).toBe(true)
    vi.setSystemTime(new Date('2026-06-12T08:00:00'))
    expect(getDailySession().signs.done).toBe(false)
  })

  test('best score of the day sticks on redo', () => {
    markDailyDone('signs', 4, 7)
    markDailyDone('signs', 6, 7)
    markDailyDone('signs', 5, 7)
    expect(getDailySession().signs.score).toBe(6)
  })

  test('no badge on the first completed day, medal when the next day beats it, flame when it does not', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-11T20:00:00'))
    markDailyDone('signs', 4, 7)
    expect(getDailyBadge()).toBeNull()           // only one group done — no settle
    markDailyDone('rules', 4, 7)                 // day 1 complete: 8/14, no baseline
    expect(getDailyBadge()).toBeNull()

    vi.setSystemTime(new Date('2026-06-12T09:00:00'))
    markDailyDone('signs', 7, 7)
    markDailyDone('rules', 6, 7)                 // 13/14 beats 8/14
    expect(getDailyBadge().kind).toBe('medal')

    vi.setSystemTime(new Date('2026-06-13T09:00:00'))
    markDailyDone('signs', 3, 7)
    markDailyDone('rules', 3, 7)                 // 6/14 loses to 13/14
    expect(getDailyBadge().kind).toBe('flame')
  })

  test('same-day redo settles against the PREVIOUS day, not against this morning', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-11T20:00:00'))
    markDailyDone('signs', 7, 7); markDailyDone('rules', 7, 7)   // day 1: 14/14
    vi.setSystemTime(new Date('2026-06-12T09:00:00'))
    markDailyDone('signs', 3, 7); markDailyDone('rules', 3, 7)   // day 2 morning: flame
    expect(getDailyBadge().kind).toBe('flame')
    markDailyDone('signs', 7, 7)                                  // day 2 redo: 10/14 — still < 14/14
    expect(getDailyBadge().kind).toBe('flame')
  })

  test('tagline flips to personalized at 60 answered', () => {
    for (let i = 0; i < 59; i++) recordAttempt(q(), false)
    expect(totalAnswered()).toBe(59)
    expect(dailyTagline()).toContain('90% of drivers')
    recordAttempt(q(), false)
    expect(dailyTagline()).toContain('usual suspects')
  })
})

// ── composeDailyQueue: the 7-question contract ─────────────────────────────

describe('composeDailyQueue (fetch stubbed)', () => {
  function stubFetch(makeQuestions) {
    vi.stubGlobal('fetch', vi.fn(async (url) => ({
      json: async () => makeQuestions(String(url)),
    })))
  }

  test('cold start: signs group returns exactly 7 unique road_sign questions', async () => {
    let call = 0
    stubFetch(() => {
      const base = 1000 + (call++ * 100)   // each pool fetch returns different questions
      return Array.from({ length: 10 }, (_, i) =>
        q({ id: base + i, type: i % 2 === 0 ? 'road_sign' : 'road_rule' })
      )
    })
    const queue = await composeDailyQueue('signs')
    expect(queue.length).toBe(DAILY_GROUP_SIZE)
    expect(queue.every(x => x.type === 'road_sign')).toBe(true)
    expect(new Set(queue.map(x => x.id)).size).toBe(DAILY_GROUP_SIZE)
    expect(getDailyQueue('signs').length).toBe(DAILY_GROUP_SIZE)   // persisted for the runner
    expect(getDailySession().signs.ids.length).toBe(DAILY_GROUP_SIZE)
  })

  test('personalized: leads with up to 3 mistake-bank questions of the right type', async () => {
    // 60+ answered → personalized; 3 wrong signs land in the mistake bank
    const wrongSigns = [201, 202, 203].map(id => q({ id, type: 'road_sign' }))
    wrongSigns.forEach(w => { recordAttempt(w, true); recordAttempt(w, true) })
    for (let i = 0; i < 60; i++) recordAttempt(q({ id: 300 + i }), false)

    stubFetch(() => Array.from({ length: 30 }, (_, i) => q({ id: 2000 + i, type: 'road_sign' })))
    const queue = await composeDailyQueue('signs')
    expect(queue.length).toBe(DAILY_GROUP_SIZE)
    const ids = queue.map(x => x.id)
    expect(ids.filter(id => [201, 202, 203].includes(id)).length).toBe(3)
    expect(queue.every(x => x.type === 'road_sign')).toBe(true)
  })

  test('network failure degrades to an empty queue, never throws', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const queue = await composeDailyQueue('rules')
    expect(queue).toEqual([])
  })
})
