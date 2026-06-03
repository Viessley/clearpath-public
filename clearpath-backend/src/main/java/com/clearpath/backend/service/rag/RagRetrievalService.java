package com.clearpath.backend.service.rag;

import com.clearpath.backend.entity.KnowledgeBase;
import com.clearpath.backend.repository.KnowledgeBaseRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.sql.DataSource;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;

/**
 * Vector-search retrieval over knowledge_chunks (pgvector).
 *
 * Confidence tiers (cosine distance, smaller = closer):
 *   < 0.35  HIGH    — strong match; answer confidently
 *   < 0.50  MEDIUM  — relevant but not perfect; answer with caveats
 *   ≥ 0.50  LOW     — no usable match; caller should bail out and tell the user
 *                     "ask a professional" instead of letting the LLM hallucinate
 *
 * Thresholds calibrated against 20-query real test (May 2026):
 *   17/20 top-1 hits fell into < 0.50 band; the 3 misses or noisy results
 *   clustered around 0.50–0.55.
 */
@Service
public class RagRetrievalService {

    @Autowired
    @Qualifier("primaryDataSource")
    private DataSource dataSource;

    @Autowired
    private EmbeddingService embeddingService;

    @Autowired
    private KnowledgeBaseRepository knowledgeBaseRepository;

    public static final double THRESHOLD_HIGH = 0.35;
    public static final double THRESHOLD_MEDIUM = 0.50;

    public enum Confidence {
        HIGH, MEDIUM, LOW;

        public static Confidence fromDistance(double d) {
            if (d < THRESHOLD_HIGH) return HIGH;
            if (d < THRESHOLD_MEDIUM) return MEDIUM;
            return LOW;
        }
    }

    public static class RetrievedCase {
        public final long kbId;
        public final String caseTag;     // e.g. "case_3"
        public final String title;       // subtopic
        public final String fullContent; // official_rule + tips + steps concatenated
        public final String sourceUrl;
        public final double bestDistance;

        public RetrievedCase(long kbId, String caseTag, String title,
                             String fullContent, String sourceUrl, double bestDistance) {
            this.kbId = kbId;
            this.caseTag = caseTag;
            this.title = title;
            this.fullContent = fullContent;
            this.sourceUrl = sourceUrl;
            this.bestDistance = bestDistance;
        }
    }

    public static class RagResult {
        public final List<RetrievedCase> cases;
        public final Confidence confidence;
        public final double topDistance;

        public RagResult(List<RetrievedCase> cases, Confidence confidence, double topDistance) {
            this.cases = cases;
            this.confidence = confidence;
            this.topDistance = topDistance;
        }

        public boolean isLowConfidence() { return confidence == Confidence.LOW; }
        public boolean isHighConfidence() { return confidence == Confidence.HIGH; }
        public boolean isEmpty() { return cases == null || cases.isEmpty(); }
        public RetrievedCase top() { return isEmpty() ? null : cases.get(0); }
    }

    /**
     * Search by the user's free-text query.
     * Returns up to {distinctCases} unique cases ranked by relevance.
     * Each case's fullContent contains the entire case body (official/practical/recs).
     */
    public RagResult searchByQuery(String query, int distinctCases) throws Exception {
        if (query == null || query.isBlank()) {
            return new RagResult(new ArrayList<>(), Confidence.LOW, Double.MAX_VALUE);
        }

        List<Double> qvec = embeddingService.embedQuery(query);
        String vstr = embeddingService.toVectorString(qvec);

        // Fetch more chunks than we need (3 chunks per case) so we have headroom for dedupe.
        int fetchK = Math.max(distinctCases * 5, 15);

        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        String sql = """
            SELECT c.knowledge_base_id AS kb_id,
                   kb.tags             AS case_tag,
                   kb.subtopic         AS title,
                   kb.source_url       AS source_url,
                   (c.embedding <=> CAST(? AS vector(1024))) AS distance
            FROM knowledge_chunks c
            JOIN knowledge_base kb ON kb.id = c.knowledge_base_id
            ORDER BY c.embedding <=> CAST(? AS vector(1024))
            LIMIT ?
            """;

        List<Object[]> rows = jdbc.query(sql, (rs, n) -> new Object[]{
                rs.getLong("kb_id"),
                rs.getString("case_tag"),
                rs.getString("title"),
                rs.getString("source_url"),
                rs.getDouble("distance"),
        }, vstr, vstr, fetchK);

        // Dedupe by kb_id, keeping the best (lowest) distance per case.
        LinkedHashMap<Long, Object[]> byCase = new LinkedHashMap<>();
        for (Object[] r : rows) {
            Long kbId = (Long) r[0];
            byCase.putIfAbsent(kbId, r);
            if (byCase.size() >= distinctCases) break;
        }

        // For each distinct case, hydrate full content from knowledge_base.
        List<RetrievedCase> result = new ArrayList<>();
        for (Object[] r : byCase.values()) {
            Long kbId = (Long) r[0];
            String caseTag = (String) r[1];
            String title = (String) r[2];
            String sourceUrl = (String) r[3];
            Double dist = (Double) r[4];

            KnowledgeBase kb = knowledgeBaseRepository.findById(kbId).orElse(null);
            if (kb == null) continue;
            String full = buildFullContent(kb);
            result.add(new RetrievedCase(kbId, caseTag, title, full, sourceUrl, dist));
        }

        double topDist = result.isEmpty() ? Double.MAX_VALUE : result.get(0).bestDistance;
        Confidence conf = Confidence.fromDistance(topDist);
        return new RagResult(result, conf, topDist);
    }

    private String buildFullContent(KnowledgeBase kb) {
        StringBuilder sb = new StringBuilder();
        if (notBlank(kb.getOfficialRule())) {
            sb.append("Official Rules:\n").append(kb.getOfficialRule().trim()).append("\n\n");
        }
        if (notBlank(kb.getTips())) {
            sb.append("Practical Reality:\n").append(kb.getTips().trim()).append("\n\n");
        }
        if (notBlank(kb.getSteps())) {
            sb.append("Recommendations:\n").append(kb.getSteps().trim()).append("\n\n");
        }
        return sb.toString().trim();
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
