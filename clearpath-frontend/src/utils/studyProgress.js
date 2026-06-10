const KEY = 'cp_study_progress'

// Topic total questions (matches DB core counts)
export const TOPIC_TOTALS = {
  top20_must_know:        20,
  exam_traps:             14,
  top10_tickets:          14,
  newcomer_traps:         10,
  police_favorites:        9,
  highway_rules:           7,
  sharing_road:            6,
  bad_weather:             5,
  intersection_rules:      4,
  parking_rules:           4,
  speed_limits:           10,
  vehicle_safety:         11,
  aggressive_driving:     10,
  distracted_driving:     10,
  school_bus:             10,
  alcohol_zero_tolerance: 10,
  seatbelts_passengers:    8,
  g1_driver_rules:         8,
  right_of_way:           14,
  roundabout:              6,
  blind_spot:              8,
  hand_signal:             5,
  move_over:               7,
  skid:                    7,
  // Road Signs (type=road_sign) — counts are DB-driven via /topic-counts; these are offline fallbacks
  sign_regulatory:        35,
  sign_warning:           34,
  sign_information:       10,
  sign_temporary:          9,
  sign_school_pedestrian:  4,
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {}
}

// Called when a topic quiz session ends
export function saveSession(topicTag, questionsSeen, questionsTotal, correctCount) {
  const data = load()
  if (!data[topicTag]) data[topicTag] = { sessions: [] }
  data[topicTag].sessions.push({
    seen: questionsSeen,
    total: questionsTotal,
    correct: correctCount,
    date: new Date().toISOString(),
  })
  save(data)
}

// Compute progress for one topic from localStorage
// Returns: { pct, completedRuns, bestAccuracy, maxSeen, totalQuestions }
export function getTopicProgress(topicTag) {
  const totalQuestions = TOPIC_TOTALS[topicTag] || 0
  const data = load()
  const topicData = data[topicTag]
  if (!topicData || !topicData.sessions || topicData.sessions.length === 0) {
    return { pct: 0, completedRuns: 0, bestAccuracy: -1, maxSeen: 0, totalQuestions }
  }

  const sessions = topicData.sessions
  const maxSeen = Math.max(...sessions.map(s => s.seen))
  const pct = totalQuestions > 0 ? Math.round((maxSeen / totalQuestions) * 100) : 0

  const completedSessions = sessions.filter(s => s.seen >= s.total && s.total > 0)
  const completedRuns = completedSessions.length

  // Best accuracy across completed runs only
  const bestAccuracy = completedSessions.length > 0
    ? Math.round(Math.max(...completedSessions.map(s => (s.correct / s.seen) * 100)))
    : -1

  return { pct, completedRuns, bestAccuracy, maxSeen, totalQuestions }
}

// Returns map of topicTag → progress for all topics
export function getAllProgress() {
  const result = {}
  for (const tag of Object.keys(TOPIC_TOTALS)) {
    result[tag] = getTopicProgress(tag)
  }
  return result
}

// Merge backend progress (for logged-in users) into the same shape
// backend returns: [{ topicTag, totalQuestions, maxSeen, completedRuns, bestAccuracy }]
export function normalizeBackendProgress(list) {
  const result = {}
  for (const item of list) {
    const total = item.totalQuestions || TOPIC_TOTALS[item.topicTag] || 0
    const pct = total > 0 ? Math.round((item.maxSeen / total) * 100) : 0
    result[item.topicTag] = {
      pct: Math.min(pct, 100),
      completedRuns: item.completedRuns || 0,
      bestAccuracy: item.bestAccuracy ?? -1,
      maxSeen: item.maxSeen || 0,
      totalQuestions: total,
    }
  }
  return result
}
