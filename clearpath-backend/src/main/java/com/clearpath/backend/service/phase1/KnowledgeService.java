package com.clearpath.backend.service.phase1;

import com.clearpath.backend.entity.KnowledgeBase;
import com.clearpath.backend.repository.KnowledgeBaseRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class KnowledgeService {

    @Autowired
    private KnowledgeBaseRepository knowledgeBaseRepository;

    public Map<String, Object> buildCheatsheet(Map<String, String> session) {
        String topic = mapTopic(session);
        String subtopic = mapSubtopic(session);
        Map<String, Object> response = new HashMap<>();

        if (topic == null) {
            response.put("error", "Could not determine user profile from session.");
            return response;
        }

        List<KnowledgeBase> results;
        if (EXPIRED_OR_LOST.equals(subtopic)) {
            results = knowledgeBaseRepository.findBySubtopic(subtopic);
        } else if (subtopic != null) {
            results = knowledgeBaseRepository.findByTopicAndSubtopic(topic, subtopic);
        } else {
            results = knowledgeBaseRepository.findByTopic(topic);
        }

        if (results.isEmpty()) {
            response.put("error", "No knowledge found for this profile.");
            return response;
        }

        KnowledgeBase kb = results.get(0);
        response.put("summary", kb.getSummary());
        response.put("content", kb.getContent());
        response.put("steps", kb.getSteps());
        response.put("documents", kb.getDocuments());
        response.put("tips", kb.getTips());
        response.put("fees", kb.getFees());
        response.put("officialRule", kb.getOfficialRule());
        response.put("sourceUrl", kb.getSourceUrl());
        response.put("topic", topic);
        response.put("subtopic", subtopic);

        String cheatsheet = "**Your Steps:**\n" + formatSteps(kb.getSteps()) +
                "\n**Document Checklist:**\n" + formatDocuments(kb.getDocuments()) +
                "\n**Cost:**\n" + (kb.getFees() != null ? kb.getFees() : "") +
                "\n**Tips:**\n" + formatTips(kb.getTips());

        response.put("cheatsheet", cheatsheet);
        response.put("overview",      kb.getOverview());
        response.put("cheatsheetTips", kb.getCheatsheetTips());
        response.put("whatToPrepare",  kb.getWhatToPrepare());
        response.put("sources",        kb.getSources());

        return response;

    }

    public String retrieveForAI(Map<String, String> session) {
        String topic = mapTopic(session);
        String subtopic = mapSubtopic(session);

        if (topic == null) return "";

        List<KnowledgeBase> results;
        if (EXPIRED_OR_LOST.equals(subtopic)) {
            results = knowledgeBaseRepository.findBySubtopic(subtopic);
        } else if (subtopic != null) {
            results = knowledgeBaseRepository.findByTopicAndSubtopic(topic, subtopic);
        } else {
            results = knowledgeBaseRepository.findByTopic(topic);
        }

        if (results.isEmpty()) return "";

        KnowledgeBase kb = results.get(0);
        return """
                Summary: %s
                Official Rule: %s
                Steps: %s
                Documents: %s
                Tips: %s
                Fees: %s
                Source: %s
                """.formatted(
                kb.getSummary() != null ? kb.getSummary() : "",
                kb.getOfficialRule() != null ? kb.getOfficialRule() : "",
                kb.getSteps() != null ? kb.getSteps() : "",
                kb.getDocuments() != null ? kb.getDocuments() : "",
                kb.getTips() != null ? kb.getTips() : "",
                kb.getFees() != null ? kb.getFees() : "",
                kb.getSourceUrl() != null ? kb.getSourceUrl() : ""
        );
    }

    private String mapTopic(Map<String, String> session) {
        String status = session.get("P1Q2");
        if (status == null) return null;
        return switch (status) {
            case "international_student" -> "international_student";
            case "canadian_citizen" -> "canadian_citizen";
            case "permanent_resident" -> {
                String prType = session.get("P1Q2.1PR");
                yield "NewPR".equals(prType) ? "permanent_resident_copr" : "permanent_resident_pr_card";
            }
            case "work_permit" -> "work_permit";
            case "visitor" -> {
                String visType = session.get("P1Q2.1VIS");
                yield "HasVisitorRecord".equals(visType) ? "visitor_record" : "visitor_tourist";
            }
            case "protected_person_refugee" -> {
                String pprType = session.get("P1Q2.1PPR");
                yield "Approved".equals(pprType) ? "protected_person" : "refugee_claimant";
            }
            default -> null;
        };
    }

    // Status-independent subtopic: an out-of-Ontario licence expired over a year, or lost.
    static final String EXPIRED_OR_LOST = "expired_or_lost_licence";

    private String mapSubtopic(Map<String, String> session) {
        String hasLicence = session.get("P1Q3");
        // Expired/lost out-of-Ontario licence. A licence expired under a year is still
        // exchange-eligible (O.Reg 341/94 s.3(1) / rule LIC-DOC-24), so treat it exactly like a
        // valid ("Yes") licence and fall through to the country logic. Over a year or lost ->
        // graduated licensing with record-based experience credit, served by one shared cheatsheet.
        if ("Expired".equals(hasLicence)) {
            String exp = session.get("P1Q3Expired");
            if ("Under1".equals(exp)) {
                hasLicence = "Yes";
            } else if ("Over1".equals(exp) || "Lost".equals(exp)) {
                return EXPIRED_OR_LOST;
            } else {
                return null;
            }
        }
        if ("No".equals(hasLicence)) return "no_foreign_licence";
        if ("from_province".equals(hasLicence)) return "interprovincial_exchange";
        if ("Yes".equals(hasLicence)) {
            String country = session.get("P1Q3.1");
            // NOTE: this list is duplicated in DecisionTreeService.P1Q3.1 — keep both in sync.
            // "HR" (Croatia) added 2026-06-14 to match that list (was missing here).
            List<String> agreementCountries = List.of(
                    "US", "GB", "DE", "FR", "AU", "NZ", "KR", "JP", "AT", "BE", "CH",
                    "HU", "DK", "IM", "IE", "TW", "HR"
            );
            if (country != null && agreementCountries.contains(country)) {
                return "exchange_agreement_licence";
            }
            String experience = session.get("P1Q3.2NotAgreement");
            String hasRecord = session.get("P1Q3.3NotAgreement");
            if ("No".equals(hasRecord)) return "non_agreement_no_record";
            if ("Less1Year".equals(experience)) return "non_agreement_record_under_1_year";
            if ("1To2".equals(experience)) return "non_agreement_record_1_to_2_years";
            if ("MoreThen2".equals(experience)) return "non_agreement_record_over_2_years";
        }
        return null;
    }

    public Integer resolveKbId(Map<String, String> session) {
        // Age edge cases first
        if ("under16".equals(session.get("P1Q1"))) {
            String sub = session.get("P1Q1.1Under16");
            if ("soon".equals(sub))   return 46;
            if ("medium".equals(sub)) return 47;
            if ("far".equals(sub))    return 48;
        }

        String topic    = mapTopic(session);
        String subtopic = mapSubtopic(session);
        if (topic == null || subtopic == null) return null;

        // Expired/lost out-of-Ontario licence — one shared, status-independent row.
        if (EXPIRED_OR_LOST.equals(subtopic)) return 137;

        // Interprovincial exchange rows sit outside the base+offset blocks (offset 6 would
        // collide with the next topic's base), so map them explicitly.
        if ("interprovincial_exchange".equals(subtopic)) {
            return switch (topic) {
                case "international_student"      -> 13;
                case "canadian_citizen"           -> 14;
                case "permanent_resident_copr"    -> 15;
                case "work_permit"                -> 16;
                case "refugee_claimant"           -> 17;
                case "permanent_resident_pr_card" -> 18;
                case "protected_person"           -> 37;
                case "visitor_record"             -> 38;
                default -> null;
            };
        }

        int base = switch (topic) {
            case "international_student"      ->  1;
            case "canadian_citizen"           ->  7;
            case "permanent_resident_copr"    -> 19;
            case "work_permit"                -> 25;
            case "refugee_claimant"           -> 31;
            case "permanent_resident_pr_card" -> 50;
            case "protected_person"           -> 56;
            default -> -1;
        };
        if (base == -1) return null;

        int offset = switch (subtopic) {
            case "no_foreign_licence"                -> 0;
            case "exchange_agreement_licence"        -> 1;
            case "non_agreement_record_under_1_year" -> 2;
            case "non_agreement_record_1_to_2_years" -> 3;
            case "non_agreement_record_over_2_years" -> 4;
            case "non_agreement_no_record"           -> 5;
            default -> -1;
        };
        if (offset == -1) return null;

        return base + offset;
    }

    private String formatSteps(String stepsJson) {
        if (stepsJson == null) return "";
        try {
            ObjectMapper mapper = new ObjectMapper();
            List<Map<String, Object>> steps = mapper.readValue(stepsJson, List.class);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < steps.size(); i++) {
                Map<String, Object> step = steps.get(i);
                sb.append(i + 1).append(". ").append(step.get("title")).append("\n");
                sb.append("   - ").append(step.get("description")).append("\n");
            }
            return sb.toString();
        } catch (Exception e) {
            return stepsJson;
        }
    }

    private String formatDocuments(String docsJson) {
        if (docsJson == null) return "";
        try {
            ObjectMapper mapper = new ObjectMapper();
            List<Map<String, Object>> docs = mapper.readValue(docsJson, List.class);
            StringBuilder sb = new StringBuilder();
            sb.append("| Document | Requirement |\n");
            for (Map<String, Object> doc : docs) {
                sb.append("| ").append(doc.get("name")).append(" | ").append(doc.get("requirement")).append(" |\n");
            }
            return sb.toString();
        } catch (Exception e) {
            return docsJson;
        }
    }

    private String formatTips(String tipsJson) {
        if (tipsJson == null) return "";
        try {
            ObjectMapper mapper = new ObjectMapper();
            List<Map<String, Object>> tips = mapper.readValue(tipsJson, List.class);
            StringBuilder sb = new StringBuilder();
            for (Map<String, Object> tip : tips) {
                sb.append("- ").append(tip.get("tip")).append("\n");
            }
            return sb.toString();
        } catch (Exception e) {
            return tipsJson;
        }
    }
}