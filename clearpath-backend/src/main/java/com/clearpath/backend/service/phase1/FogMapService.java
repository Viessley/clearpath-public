package com.clearpath.backend.service.phase1;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Serves "fog map" content — a step-by-step navigator for users whose immigration
 * status is in flux (expired permit, waiting on a decision, expired PR card). Instead
 * of dumping these users to free-form AI, we hand them a grounded roadmap: who to ask,
 * how, the exact questions, and a get-it-in-writing reminder. Content lives in the
 * fog-maps.json resource; every claim is cited to IRPR / IRPA / HTA.
 */
@Service
public class FogMapService {

    private Map<String, Object> fogMaps = new HashMap<>();

    // (questionId|answerValue) -> fog case id. Only the genuine "status in flux" AI-dump
    // points are routed here; everything else stays on AI_SUPPORT.
    private static final Map<String, String> ROUTE = Map.ofEntries(
            Map.entry("P1Q2.1ISExpired|ExpiredNeedRenew", "study_permit_expired"),
            Map.entry("P1Q2.1ISExpired|ApplyPGWPInstead", "study_permit_expired"),
            Map.entry("P1Q2.1ISExpired|WaitingApproval", "maintained_status_waiting"),
            Map.entry("P1Q2.2WP|Expired", "work_permit_expired"),
            Map.entry("P1Q2.2PRCard|Expired", "pr_card_expired"),
            Map.entry("P1Q2.1VIS|WaitingPRWP", "maintained_status_waiting")
    );

    @PostConstruct
    @SuppressWarnings("unchecked")
    void load() {
        try (InputStream is = new ClassPathResource("fog-maps.json").getInputStream()) {
            fogMaps = new ObjectMapper().readValue(is, Map.class);
        } catch (Exception e) {
            fogMaps = new HashMap<>();
        }
    }

    /** Returns the fog case id for this answer, or null if it should stay on AI. */
    public String resolveFogCase(String questionId, String answerValue) {
        return ROUTE.get(questionId + "|" + answerValue);
    }

    /** Returns the fog map content object for a case id, or null if unknown. */
    public Object getFogMap(String caseId) {
        return caseId == null ? null : fogMaps.get(caseId);
    }
}
