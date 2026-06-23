package com.clearpath.backend.service.quiz;

import com.clearpath.backend.dto.quiz.TutorResponse;
import com.clearpath.backend.dto.quiz.TutorResponse.ClusterDiag;
import com.clearpath.backend.dto.quiz.TutorResponse.Fact;
import com.clearpath.backend.dto.quiz.TutorResponse.Source;
import com.clearpath.backend.dto.quiz.TutorResponse.TopicSignal;
import com.clearpath.backend.entity.quiz.QuizQuestion;
import com.clearpath.backend.entity.quiz.UserQuizRecord;
import com.clearpath.backend.repository.quiz.ConfusionCardRepository;
import com.clearpath.backend.repository.quiz.ConfusionCardRepository.ConfusionCardView;
import com.clearpath.backend.repository.quiz.QuizQuestionRepository;
import com.clearpath.backend.repository.quiz.UserQuizRecordRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * AI diagnostic tutor — the spine of study mode (study-mode-upgrade-plan §3.5).
 *
 * THREE STAGES, by design, so a cheap model (Haiku 4.5) is both safe and grounded:
 *   1. DETERMINISTIC DETECTION (this class, plain arithmetic — no model).
 *      Reads the learner's answer records; flags confusion clusters they keep
 *      missing. Any model, or zero model, gets the same answer. (gates A1/A5/A6)
 *   2. GROUNDED FETCH (DB read). Each hit cluster -> its reviewed contrast card.
 *      Nothing generated at runtime. (gates A2/A4)
 *   3. HAIKU NARRATION (the model only "says it"). It restates the already-computed,
 *      already-grounded diagnosis in this learner's plain words. It does NOT diagnose
 *      and it does NOT reason about driving law. (gates A2/A3/A7)
 *
 * RED LINE (A3/A4): the tutor may reason about the USER (arithmetic on their record)
 * but NEVER about the LAW. Weak spots with no card are reported at TOPIC level only
 * ("practise skids") — never as a fabricated "you confused X with Y".
 */
@Service
public class TutorService {

    @Value("${anthropic.api.key}")
    private String apiKey;

    @Autowired private UserQuizRecordRepository recordRepository;
    @Autowired private QuizQuestionRepository questionRepository;
    @Autowired private ConfusionCardRepository cardRepository;

    private static final String ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
    private static final String MODEL = "claude-haiku-4-5-20251001";

    // A topic with no card needs at least this many misses to surface as a soft
    // "practise this more" signal — one careless slip is not a weak spot.
    private static final int TOPIC_SIGNAL_MIN = 2;

    private final ObjectMapper mapper = new ObjectMapper();

    // ── Stage 1+2+3 entry point ───────────────────────────────────────────────
    public TutorResponse buildTutor(Long userId) {
        if (userId == null) {
            return new TutorResponse(false, List.of(), List.of(),
                    "Answer a few topics and I'll point you to what's worth focusing on next.");
        }

        List<UserQuizRecord> records = recordRepository.findByUserId(userId);
        if (records.isEmpty()) {
            return new TutorResponse(false, List.of(), List.of(),
                    "Once you've answered some questions I'll show you where to focus.");
        }

        // Load the question metadata (topic_tag + confusion_key) for every answered question.
        List<Long> qids = records.stream().map(UserQuizRecord::getQuestionId).toList();
        Map<Long, QuizQuestion> qmap = new HashMap<>();
        for (QuizQuestion q : questionRepository.findAllById(qids)) {
            qmap.put(q.getId(), q);
        }

        // ── STAGE 1: deterministic detection (pure arithmetic) ────────────────
        // Cluster tallies (questions carrying a confusion_key).
        Map<String, Integer> clusterSeen = new LinkedHashMap<>();
        Map<String, Integer> clusterMissed = new LinkedHashMap<>();
        Map<String, List<String>> clusterMissedStems = new LinkedHashMap<>();
        // Topic tallies — only for UNtagged questions (no confusion_key) -> tier-2 fallback.
        Map<String, Integer> topicSeen = new LinkedHashMap<>();
        Map<String, Integer> topicMissed = new LinkedHashMap<>();

        for (UserQuizRecord r : records) {
            QuizQuestion q = qmap.get(r.getQuestionId());
            if (q == null) continue;

            int wrong = nz(r.getWrongCount());
            int correct = nz(r.getCorrectCount());
            boolean missed = wrong > correct;   // still shaky: wrong more often than right

            String key = q.getConfusionKey();
            if (key != null && !key.isBlank()) {
                clusterSeen.merge(key, 1, Integer::sum);
                if (missed) {
                    clusterMissed.merge(key, 1, Integer::sum);
                    clusterMissedStems.computeIfAbsent(key, k -> new ArrayList<>()).add(q.getQuestion());
                }
            } else {
                String topic = q.getTopicTag();
                if (topic != null && !topic.isBlank()) {
                    topicSeen.merge(topic, 1, Integer::sum);
                    if (missed) topicMissed.merge(topic, 1, Integer::sum);
                }
            }
        }

        // Flagged clusters = exactly the confusion_keys the learner is missing (gate A1).
        List<String> flaggedKeys = clusterMissed.entrySet().stream()
                .filter(e -> e.getValue() > 0)
                .map(Map.Entry::getKey)
                .toList();

        // ── STAGE 2: grounded fetch ───────────────────────────────────────────
        Map<String, ConfusionCardView> cards = new HashMap<>();
        if (!flaggedKeys.isEmpty()) {
            for (ConfusionCardView c : cardRepository.findViewsByKeys(flaggedKeys)) {
                cards.put(c.getConfusionKey(), c);
            }
        }

        List<ClusterDiag> clusters = new ArrayList<>();
        for (String key : flaggedKeys) {
            ConfusionCardView card = cards.get(key);
            if (card == null) continue;   // defensive: no card -> can't make a grounded claim, drop to silence
            boolean newcomer = Boolean.TRUE.equals(card.getNewcomer());
            clusters.add(new ClusterDiag(
                    key,
                    card.getTitle(),
                    card.getLearnersConfuse(),
                    parseFacts(card.getTheFacts()),
                    card.getWhy(),
                    newcomer,
                    newcomer ? card.getNewcomerNote() : null,   // gate A7: no newcomer push unless the card is newcomer-flagged
                    parseSources(card.getSources()),
                    clusterMissed.getOrDefault(key, 0),
                    clusterSeen.getOrDefault(key, 0),
                    clusterMissedStems.getOrDefault(key, List.of())
            ));
        }

        // Tier-2: topic-level weak spots with NO card (gate A4).
        List<TopicSignal> topicSignals = new ArrayList<>();
        for (Map.Entry<String, Integer> e : topicMissed.entrySet()) {
            if (e.getValue() >= TOPIC_SIGNAL_MIN) {
                topicSignals.add(new TopicSignal(e.getKey(), e.getValue(), topicSeen.getOrDefault(e.getKey(), 0)));
            }
        }

        // ── STAGE 3: narration ────────────────────────────────────────────────
        // No weak spots at all -> do NOT call the model (gate A6: invent no problems).
        if (clusters.isEmpty() && topicSignals.isEmpty()) {
            return new TutorResponse(true, clusters, topicSignals,
                    "Nothing's tripping you up right now — your answers are landing. "
                  + "Keep mixing topics and I'll flag anything that starts to slip.");
        }

        String narration;
        try {
            narration = callHaiku(systemPrompt(), buildDiagnosis(clusters, topicSignals));
        } catch (Exception ex) {
            System.out.println("TutorService narration failed: " + ex.getMessage());
            narration = fallbackNarration(clusters, topicSignals);
        }

        return new TutorResponse(true, clusters, topicSignals, narration);
    }

    // Soft spacing entry: "today there are N worth a quick look" (study-mode-upgrade §2B/3A).
    public int reviewDueCount(Long userId) {
        if (userId == null) return 0;
        return recordRepository.findDueForReview(userId, LocalDateTime.now()).size();
    }

    // Grounded contrast cards by key — no per-user counts, no Haiku.
    // Powers the GUEST tutor mirror (detection runs client-side from localStorage)
    // and the hypercorrection hint. Same cards, same A7 newcomer gating.
    public List<TutorResponse.Card> cards(List<String> keys) {
        List<TutorResponse.Card> out = new ArrayList<>();
        if (keys == null || keys.isEmpty()) return out;
        for (ConfusionCardView card : cardRepository.findViewsByKeys(keys)) {
            boolean newcomer = Boolean.TRUE.equals(card.getNewcomer());
            out.add(new TutorResponse.Card(
                    card.getConfusionKey(),
                    card.getTitle(),
                    card.getLearnersConfuse(),
                    parseFacts(card.getTheFacts()),
                    card.getWhy(),
                    newcomer,
                    newcomer ? card.getNewcomerNote() : null,
                    parseSources(card.getSources())
            ));
        }
        return out;
    }

    // ── Stage-3 prompt building ───────────────────────────────────────────────

    private String systemPrompt() {
        return """
            You are ClearPath's study tutor: a calm, encouraging Ontario G1 coach.
            You are handed a DIAGNOSIS that was ALREADY computed from the learner's own
            quiz answers, plus official contrast cards. Your only job is to say it back
            in warm, plain language. You do not diagnose and you do not explain driving law.

            HARD RULES (do not break):
            - Use ONLY the facts, numbers, rules and wording in the DIAGNOSIS below.
              Never add a driving rule, number, distance, or law that is not written there.
            - You may state what the learner missed using ONLY the counts given
              (e.g. "you missed 3 of 5 roundabout questions"). Never invent performance.
            - For a TOPIC-LEVEL weak spot (marked "no card"), say ONLY that it's worth
              practising more. NEVER claim they "confused X with Y" for those — there is
              no grounded card, so naming a specific confusion would be fabrication.
            - Gentle invitation, never a command. No "you must". No percentages-as-pressure,
              no dashboards, no charts.
            - ASCII only. No emojis, no special symbols.
            - Plain sentences only. NO Markdown: no ** for bold, no #/## headings, no
              bullet lists or leading dashes. Name a weak spot in a sentence, not a header.

            Speak directly to the learner ("you"). Open with one warm line, then walk
            through each weak spot: name what they mixed up, give the plain contrast from
            the card, and one short "why". Keep it tight — a few short paragraphs, not an essay.
            End with one light, optional nudge to try those again. Do not greet by name.
            """;
    }

    private String buildDiagnosis(List<ClusterDiag> clusters, List<TopicSignal> topics) {
        StringBuilder sb = new StringBuilder();
        sb.append("=== DIAGNOSIS (restate ONLY this) ===\n\n");

        sb.append("WHAT THE LEARNER KEEPS MISSING (from their own answers):\n");
        for (ClusterDiag c : clusters) {
            sb.append("- ").append(c.title())
              .append(": missed ").append(c.missed()).append(" of ").append(c.total()).append("\n");
        }
        for (TopicSignal t : topics) {
            sb.append("- topic \"").append(t.topicTag()).append("\": missed ")
              .append(t.missed()).append(" of ").append(t.total())
              .append("  [NO CARD — say only: practise this more]\n");
        }

        sb.append("\nCONTRAST CARDS (the ONLY rules you may state):\n");
        for (ClusterDiag c : clusters) {
            sb.append("\n=== ").append(c.title()).append(" ===\n");
            sb.append("What learners mix up: ").append(c.learnersConfuse()).append("\n");
            sb.append("The facts:\n");
            for (Fact f : c.facts()) {
                sb.append("  - ").append(f.item()).append(": ").append(f.rule()).append("\n");
            }
            if (c.why() != null && !c.why().isBlank()) {
                sb.append("Why it's confusing: ").append(c.why()).append("\n");
            }
            if (c.newcomerNote() != null && !c.newcomerNote().isBlank()) {
                sb.append("Common newcomer note (optional flavour, do not assume where the learner is from): ")
                  .append(c.newcomerNote()).append("\n");
            }
        }
        return sb.toString();
    }

    // Deterministic, fully-grounded fallback if the model call fails — still no fabrication.
    private String fallbackNarration(List<ClusterDiag> clusters, List<TopicSignal> topics) {
        StringBuilder sb = new StringBuilder("Here's what's worth another look:\n");
        for (ClusterDiag c : clusters) {
            sb.append("\n").append(c.title()).append(" - ").append(c.learnersConfuse());
        }
        for (TopicSignal t : topics) {
            sb.append("\nPractise more: ").append(t.topicTag().replace('_', ' '));
        }
        return sb.toString();
    }

    // ── jsonb parsing ─────────────────────────────────────────────────────────

    private List<Fact> parseFacts(String json) {
        List<Fact> out = new ArrayList<>();
        if (json == null || json.isBlank()) return out;
        try {
            for (JsonNode n : mapper.readTree(json)) {
                out.add(new Fact(n.path("item").asText(""), n.path("rule").asText("")));
            }
        } catch (Exception e) {
            System.out.println("parseFacts failed: " + e.getMessage());
        }
        return out;
    }

    private List<Source> parseSources(String json) {
        List<Source> out = new ArrayList<>();
        if (json == null || json.isBlank()) return out;
        try {
            for (JsonNode n : mapper.readTree(json)) {
                out.add(new Source(n.path("cite").asText(""), n.path("quote").asText(""), n.path("url").asText("")));
            }
        } catch (Exception e) {
            System.out.println("parseSources failed: " + e.getMessage());
        }
        return out;
    }

    private static int nz(Integer v) { return v == null ? 0 : v; }

    // ── Haiku call (same raw-HTTP pattern as AIService) ───────────────────────

    private String callHaiku(String system, String userMessage) throws Exception {
        Map<String, Object> message = new HashMap<>();
        message.put("role", "user");
        message.put("content", userMessage);

        Map<String, Object> body = new HashMap<>();
        body.put("model", MODEL);
        body.put("max_tokens", 700);
        body.put("system", system);
        body.put("messages", List.of(message));

        String requestBody = mapper.writeValueAsString(body);

        HttpClient client = HttpClient.newHttpClient();
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(ANTHROPIC_URL))
                .header("Content-Type", "application/json")
                .header("x-api-key", apiKey)
                .header("anthropic-version", "2023-06-01")
                .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                .build();

        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        return extractText(response.body());
    }

    private String extractText(String responseBody) throws Exception {
        JsonNode root = mapper.readTree(responseBody);
        if (root.has("error")) {
            throw new RuntimeException("Haiku API error: " + root.path("error").path("message").asText("unknown"));
        }
        String text = root.path("content").path(0).path("text").asText("");
        if (text.isBlank()) throw new RuntimeException("Haiku returned empty text");
        return text;
    }
}
