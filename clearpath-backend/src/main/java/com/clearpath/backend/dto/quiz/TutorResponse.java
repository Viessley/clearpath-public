package com.clearpath.backend.dto.quiz;

import java.util.List;

/**
 * The diagnostic tutor payload.
 *
 * - {@code clusters} + {@code topicSignals} are the DETERMINISTIC detection result
 *   (pure arithmetic from the learner's answers) — this is what verifies acceptance
 *   gate A1 (detection is deterministic) and A4 (two-tier fallback).
 * - {@code narration} is the Haiku voice: a human re-telling of the SAME diagnosis,
 *   grounded entirely in the cards + the counts below. Nothing new is reasoned here.
 */
public record TutorResponse(
        boolean hasData,
        List<ClusterDiag> clusters,
        List<TopicSignal> topicSignals,
        String narration
) {

    /** Tier 1: a hit cluster that HAS a grounded contrast card. */
    public record ClusterDiag(
            String confusionKey,
            String title,
            String learnersConfuse,
            List<Fact> facts,
            String why,
            boolean newcomer,
            String newcomerNote,      // null unless newcomer == true
            List<Source> sources,
            int missed,
            int total,
            List<String> missedQuestions   // the learner's actual wrong items in this cluster
    ) {}

    /** Tier 2: a topic the learner is shaky on with NO card — topic-level signal only. */
    public record TopicSignal(
            String topicTag,
            int missed,
            int total
    ) {}

    public record Fact(String item, String rule) {}

    public record Source(String cite, String quote, String url) {}

    /**
     * A grounded contrast card with NO per-user counts — served to guests (who
     * have no backend record) and to the hypercorrection hint. Detection happens
     * client-side from localStorage; this just hands back the reviewed card text.
     * newcomerNote is null unless the card is newcomer-flagged (A7 holds for guests too).
     */
    public record Card(
            String confusionKey,
            String title,
            String learnersConfuse,
            List<Fact> facts,
            String why,
            boolean newcomer,
            String newcomerNote,
            List<Source> sources
    ) {}
}
