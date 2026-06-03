package com.clearpath.backend.service.phase1;

import com.clearpath.backend.entity.DtOption;
import com.clearpath.backend.repository.DtOptionRepository;
import com.clearpath.backend.service.rag.RagRetrievalService;
import com.clearpath.backend.service.rag.RagRetrievalService.RagResult;
import com.clearpath.backend.service.rag.RagRetrievalService.RetrievedCase;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.URI;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;

@Service
public class AIService {

    @Value("${anthropic.api.key}")
    private String apiKey;

    @Autowired
    private DtOptionRepository dtOptionRepository;

    @Autowired
    private KnowledgeService knowledgeService;

    @Autowired
    private RagRetrievalService ragRetrievalService;

    private static final String ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
    private static final String MODEL = "claude-haiku-4-5-20251001";

    // ── Public API ──────────────────────────────────────────────────────────────

    public String chat(Map<String, String> session, String userMessage, String stuckAt, String systemHint) {
        try {
            // === C: Confidence routing via vector RAG ===
            RagResult ragResult = null;
            try {
                ragResult = ragRetrievalService.searchByQuery(userMessage, 3);
                System.out.println("RAG top-1 dist=" + ragResult.topDistance
                        + " confidence=" + ragResult.confidence
                        + " cases=" + ragResult.cases.size());
            } catch (Exception e) {
                System.out.println("RAG retrieval failed: " + e.getMessage());
            }

            // LOW confidence → skip Haiku entirely; save tokens AND avoid hallucination
            if (ragResult != null && ragResult.isLowConfidence()) {
                return buildLowConfidenceFallback();
            }

            String prompt = buildPrompt(session, userMessage, stuckAt, systemHint, ragResult);
            return callHaiku(prompt);
        } catch (Exception e) {
            System.out.println("AIService.chat error: " + e.getMessage());
            return "Our AI is taking a break right now. Please try again in a few minutes, " +
                    "or email clearpathwesley@gmail.com if this keeps happening.";
        }
    }

    public String chat(Map<String, String> session, String userMessage) {
        return chat(session, userMessage, null, null);
    }

    // ── LOW confidence fallback (no LLM call — saves money + prevents hallucination) ──

    private String buildLowConfidenceFallback() {
        return "I do not have specific guidance on that exact question in my knowledge base. " +
                "For accurate advice please consult: an RCIC for immigration status questions, " +
                "an Ontario insurance broker for insurance questions, or a paralegal for ticket " +
                "or court matters. Try asking me about driver licence basics, insurance, or " +
                "vehicle purchase in Ontario where I have more content.";
    }

    // ── Prompt Builder ───────────────────────────────────────────────────────────

    private String buildPrompt(Map<String, String> session,
                               String userMessage,
                               String stuckAt,
                               String systemHint,
                               RagResult ragResult) {
        try {
            ObjectMapper mapper = new ObjectMapper();
            String sessionJson = mapper.writeValueAsString(session);

            String stuckContext = (stuckAt != null && !stuckAt.isBlank())
                    ? "User is stuck at question: " + stuckAt
                    : "User is asking a follow-up question.";

            String hintBlock = (systemHint != null && !systemHint.isBlank())
                    ? "\nSCOPE RULES:\n" + systemHint + "\n"
                    : "";

            String optionsBlock = "";
            if (stuckAt != null && !stuckAt.isBlank()) {
                List<DtOption> options = dtOptionRepository.findByQuestionId(stuckAt);
                if (!options.isEmpty()) {
                    optionsBlock = "\nOptions for " + stuckAt + ":\n" +
                            options.stream()
                                    .map(o -> o.getValue() + " (" + o.getLabel() + ")")
                                    .collect(Collectors.joining(" | ")) + "\n";
                }
            }

            // === B: PRIMARY / BACKGROUND labeling ===
            String knowledgeBlock = buildKnowledgeBlock(ragResult, session);

            String confidenceNote = "";
            if (ragResult != null && !ragResult.isEmpty()) {
                if (ragResult.isHighConfidence()) {
                    confidenceNote = "\nCONFIDENCE: HIGH — answer confidently based on the PRIMARY source.\n";
                } else {
                    confidenceNote = "\nCONFIDENCE: MEDIUM — answer but add a brief caveat that the user's exact situation may differ. Recommend they verify with the cited source URL or a professional.\n";
                }
            }

            return """
                    You are ClearPath, an Ontario driver's license guide for newcomers to Canada.
                    %s
                    %s%s
                    Session: %s
                    Context: %s
                    %s
                    User: %s

                    Rules:
                    - Max 3 short sentences per reply.
                    - Use simple words. One idea per sentence.
                    - Ask only one question at a time.
                    - ASCII only. No emojis, no special symbols. No greetings.
                    - Base your main answer on the PRIMARY source only. Use BACKGROUND only if the user explicitly asks about something it covers.
                    - Do not invent facts not present in the knowledge base above.
                    - If the PRIMARY source does not actually answer the user's specific question, say "I am not sure" and recommend a professional.

                    When you know the answer with confidence:
                      Write one sentence explaining why, then append exactly:
                      [DECISION: {"questionId":"...","answer":"..."}]

                    When the user's situation is out of scope:
                      Briefly explain why, then append exactly: [SCOPE_OUT]

                    When you need more information: reply normally with no tag.
                    """.formatted(hintBlock, knowledgeBlock, confidenceNote, sessionJson, stuckContext, optionsBlock, userMessage);

        } catch (Exception e) {
            System.out.println("AIService.buildPrompt error: " + e.getMessage());
            return userMessage;
        }
    }

    /** Build PRIMARY + BACKGROUND knowledge block from RAG result, falling back to session-based KB if RAG empty. */
    private String buildKnowledgeBlock(RagResult ragResult, Map<String, String> session) {
        StringBuilder sb = new StringBuilder();

        if (ragResult != null && !ragResult.isEmpty()) {
            RetrievedCase primary = ragResult.cases.get(0);
            sb.append("\n=== PRIMARY SOURCE (").append(primary.caseTag)
              .append(" — ").append(primary.title).append(") — your main answer comes from here ===\n");
            sb.append(primary.fullContent).append("\n");
            if (primary.sourceUrl != null && !primary.sourceUrl.isBlank()) {
                sb.append("Source URL: ").append(primary.sourceUrl).append("\n");
            }

            if (ragResult.cases.size() > 1) {
                sb.append("\n=== BACKGROUND (related but secondary — use only if directly relevant) ===\n");
                for (int i = 1; i < ragResult.cases.size(); i++) {
                    RetrievedCase c = ragResult.cases.get(i);
                    sb.append("\n[").append(c.caseTag).append(" — ").append(c.title).append("]\n");
                    sb.append(c.fullContent).append("\n");
                }
            }
            sb.append("\n=== END KNOWLEDGE BASE ===\n");
        } else {
            // Fallback: session-based topic lookup (legacy decision-tree path)
            try {
                String retrieved = knowledgeService.retrieveForAI(session);
                if (retrieved != null && !retrieved.isBlank()) {
                    sb.append("\nOFFICIAL KNOWLEDGE BASE (answer based on this, do not contradict it):\n");
                    sb.append(retrieved).append("\n");
                }
            } catch (Exception e) {
                System.out.println("Legacy KB retrieval failed: " + e.getMessage());
            }
        }
        return sb.toString();
    }

    // ── Haiku API Call ───────────────────────────────────────────────────────────

    private String callHaiku(String prompt) throws Exception {
        ObjectMapper mapper = new ObjectMapper();

        Map<String, Object> message = new HashMap<>();
        message.put("role", "user");
        message.put("content", prompt);

        Map<String, Object> body = new HashMap<>();
        body.put("model", MODEL);
        body.put("max_tokens", 1024);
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

        HttpResponse<String> response = client.send(request,
                HttpResponse.BodyHandlers.ofString());

        System.out.println("Haiku HTTP status: " + response.statusCode());
        return extractText(response.body());
    }

    // ── Response Parser ──────────────────────────────────────────────────────────

    private String extractText(String responseBody) throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        JsonNode root = mapper.readTree(responseBody);

        if (root.has("error")) {
            String errorMsg = root.path("error").path("message").asText("unknown error");
            System.out.println("Haiku API error: " + errorMsg);
            throw new RuntimeException("Haiku API error: " + errorMsg);
        }

        String text = root.path("content")
                .path(0)
                .path("text")
                .asText("");

        if (text.isBlank()) {
            System.out.println("Haiku returned empty text. Full response: " + responseBody);
            return "I couldn't generate a response. Please try again.";
        }

        return text;
    }
}
